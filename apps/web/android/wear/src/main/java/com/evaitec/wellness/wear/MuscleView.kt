package com.evaitec.wellness.wear

import android.animation.ValueAnimator
import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.PorterDuff
import android.graphics.PorterDuffColorFilter
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.animation.DecelerateInterpolator
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.withContext
import kotlin.math.abs
import kotlin.math.min

/**
 * Tam ekran kas figuru. 3B degil: telefondaki modelden uretilmis govde + kas basina beyaz katman
 * (assets/figure, ureten ~/.ai/work/muscle-figure/app-test/watch_layers.*); renk burada carpilir.
 */
class MuscleView(context: Context) : View(context) {

    val map: FigureMap by lazy { FigureMap(asset("figure.json") { it.readBytes().decodeToString() }) }
    var side = FigureMap.FRONT
        private set

    /** Dokunulan boyali kas; gri kas ya da bos yer null. */
    var onTap: (String?) -> Unit = {}

    private class Camera(val x: Float, val y: Float, val zoom: Float, val anchor: Float)

    private var camera: Camera? = null
    private var box: FigureMap.Box? = null
    private var painted: Set<String> = emptySet()
    private var picture: Bitmap? = null
    private val paint = Paint(Paint.FILTER_BITMAP_FLAG)
    private val move = ValueAnimator.ofFloat(0f, 1f).apply { interpolator = DecelerateInterpolator(1.6f) }
    private val slop = ViewConfiguration.get(context).scaledTouchSlop
    private var down = 0f to 0f

    /** Figuru boyar ve [focus] kaslarina yaklasir; focus bos ya da gorunmuyorsa tam boy. */
    suspend fun show(newSide: String, tints: Map<String, Int>, focus: List<String>) {
        val next = withContext(Dispatchers.Default) { compose(newSide, tints) }
        val swap = {
            picture = next
            side = newSide
            painted = tints.keys
            box = map.boxOf(newSide, focus)
            moveTo(target(box))
        }
        if (newSide == side || picture == null) {
            animate().scaleX(1f).setDuration(TURN_MS).start()
            swap()
        } else {
            // Yarim donus: incelip arka yuzle acilir.
            animate().scaleX(0f).setDuration(TURN_MS).withEndAction {
                swap()
                animate().scaleX(1f).setDuration(TURN_MS).start()
            }.start()
        }
    }

    private suspend fun compose(side: String, tints: Map<String, Int>): Bitmap = withContext(Dispatchers.IO) {
        val out = Bitmap.createBitmap(map.width, map.height, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(out)
        canvas.drawBitmap(layer(side), 0f, 0f, null)
        val tint = Paint()
        for ((muscle, color) in tints) {
            if (!map.has(side, muscle)) continue
            ensureActive()
            tint.colorFilter = PorterDuffColorFilter(color, PorterDuff.Mode.MULTIPLY)
            canvas.drawBitmap(layer("${side}_${muscle.replace(' ', '_')}"), 0f, 0f, tint)
        }
        out
    }

    private fun layer(name: String): Bitmap = asset("$name.webp") { BitmapFactory.decodeStream(it) }

    private fun <T> asset(name: String, read: (java.io.InputStream) -> T): T = context.assets.open("figure/$name").use(read)

    private fun target(box: FigureMap.Box?): Camera {
        val full = height * 0.97f / map.height
        if (box == null) return Camera(map.width / 2f, map.height / 2f, full, 0.5f)
        val fit = min(width * 0.72f / (box.right - box.left), height * 0.6f / (box.bottom - box.top))
        return Camera((box.left + box.right) / 2, (box.top + box.bottom) / 2, fit.coerceIn(full * 1.4f, full * 4f), 0.44f)
    }

    /** Ekran acilirken: tam boydan baslayip secili kasa yaklasir. */
    fun approach() {
        camera = target(null)
        moveTo(target(box))
    }

    // Gizli sayfada boy 0 gelir; hedef ancak yerlesince hesaplanir.
    override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) = approach()

    private fun moveTo(to: Camera) {
        move.cancel()
        move.removeAllUpdateListeners()
        val from = camera ?: target(null)
        move.duration = MOVE_MS
        move.addUpdateListener {
            val t = it.animatedValue as Float
            fun mix(a: Float, b: Float) = a + (b - a) * t
            camera = Camera(mix(from.x, to.x), mix(from.y, to.y), mix(from.zoom, to.zoom), mix(from.anchor, to.anchor))
            invalidate()
        }
        move.start()
    }

    override fun onDraw(canvas: Canvas) {
        val pic = picture ?: return
        val c = camera ?: return
        canvas.translate(width / 2f, height * c.anchor)
        canvas.scale(c.zoom, c.zoom)
        canvas.drawBitmap(pic, -c.x, -c.y, paint)
    }

    override fun onDetachedFromWindow() {
        move.cancel()
        super.onDetachedFromWindow()
    }

    @SuppressLint("ClickableViewAccessibility") // performClick asagida cagriliyor
    override fun onTouchEvent(event: MotionEvent): Boolean {
        when (event.action) {
            MotionEvent.ACTION_DOWN -> down = event.x to event.y
            MotionEvent.ACTION_UP -> if (event.eventTime - event.downTime < ViewConfiguration.getLongPressTimeout() && abs(event.x - down.first) < slop && abs(event.y - down.second) < slop) {
                performClick()
                onTap(muscleAt(event.x, event.y))
            }
        }
        return true
    }

    private val ids = HashMap<String, Bitmap>()

    /** Dokunulan noktadaki, yoksa parmak kalinligi icindeki en yakin boyali kas. */
    private fun muscleAt(x: Float, y: Float): String? {
        val c = camera ?: return null
        val grid = ids.getOrPut(side) { asset("${side}_ids.png") { BitmapFactory.decodeStream(it) } }
        val cell = map.width / grid.width.toFloat()
        val gx = (((x - width / 2f) / c.zoom + c.x) / cell).toInt()
        val gy = (((y - height * c.anchor) / c.zoom + c.y) / cell).toInt()
        val reach = (12 * resources.displayMetrics.density / c.zoom / cell).toInt()
        return (-reach..reach).flatMap { dy -> (-reach..reach).map { dx -> dx to dy } }
            .filter { (dx, dy) -> gx + dx in 0 until grid.width && gy + dy in 0 until grid.height }
            .sortedBy { (dx, dy) -> dx * dx + dy * dy }
            .firstNotNullOfOrNull { (dx, dy) ->
                map.muscles.getOrNull(Color.red(grid.getPixel(gx + dx, gy + dy)) - 1)?.takeIf { it in painted }
            }
    }

    private companion object {
        const val TURN_MS = 140L
        const val MOVE_MS = 650L
    }
}
