package com.evaitec.wellness.wear

import android.animation.ValueAnimator
import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.PorterDuff
import android.graphics.PorterDuffColorFilter
import android.view.MotionEvent
import android.view.VelocityTracker
import android.view.View
import android.view.ViewConfiguration
import android.view.animation.DecelerateInterpolator
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.withContext
import kotlin.math.abs
import kotlin.math.min

/**
 * Tam ekran kas figuru, telefondaki 3B modelden uretilmis goruntulerle (assets/figure, ureten
 * ~/.ai/work/muscle-figure/app-test/watch_layers.*). Onden ve arkadan dururken keskin katmanlar
 * (govde + kas basina beyaz katman, renk burada carpilir), donerken [Turntable] kareleri.
 */
class MuscleView(context: Context) : View(context) {

    val map: FigureMap by lazy { FigureMap(asset("figure.json") { it.readBytes().decodeToString() }) }

    /** Bize bakan yuz. */
    val side: String get() = FigureMap.facing(angle)

    /** Dokunulan boyali kas; gri kas ya da bos yer null. */
    var onTap: (String?) -> Unit = {}

    /** Gri kas da secilir (plansiz bakis). */
    var pickAny = false

    /** Parmak figuru cevirir. */
    var spinnable = false

    private class Camera(val x: Float, val y: Float, val zoom: Float, val anchor: Float)

    private var camera: Camera? = null
    private var box: FigureMap.Box? = null
    private var tints: Map<String, Int> = emptyMap()

    // Duran yuzun keskin goruntusu.
    private var picture: Bitmap? = null
    private var pictureSide = FigureMap.FRONT

    // Kameranin figurun cevresindeki yeri (derece): 0 on, 180 arka.
    private var angle = 0f
    private val table by lazy { asset("turn.bin") { Turntable(map, it) } }
    private var canTurn = false
    private val paint = Paint(Paint.FILTER_BITMAP_FLAG)
    private val move = ValueAnimator.ofFloat(0f, 1f).apply { interpolator = DecelerateInterpolator(1.6f) }
    private val slop = ViewConfiguration.get(context).scaledTouchSlop
    private var down = 0f to 0f
    private var lastX = 0f
    private var dragging = false
    private var speed: VelocityTracker? = null

    /** Figuru boyar, [newSide] yuzune cevirir ve [focus] kaslarina yaklasir; focus bos ya da gorunmuyorsa tam boy. */
    suspend fun show(newSide: String, newTints: Map<String, Int>, focus: List<String>) {
        picture = withContext(Dispatchers.Default) { compose(newSide, newTints) }
        pictureSide = newSide
        tints = newTints
        box = map.boxOf(newSide, focus)
        val to = FigureMap.angleOf(newSide, angle)
        if (!canTurn) angle = to
        moveTo(target(box), to)
        if (!canTurn) {
            withContext(Dispatchers.IO) { table }
            canTurn = true
        }
    }

    /** Bezel ve parmagin birakilisi: figur [degrees] daha doner. */
    fun spin(degrees: Float, ms: Long = SPIN_MS) {
        if (!canTurn) return
        val from = if (move.isRunning) goal else angle
        moveTo(target(box), from + degrees, ms)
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

    /** Ekran acilirken: tam boydan, yandan donerek secili kasa yaklasir. */
    fun approach() {
        camera = target(null)
        val to = FigureMap.angleOf(pictureSide, angle)
        if (canTurn) angle = to - 120f
        moveTo(target(box), to)
    }

    // Gizli sayfada boy 0 gelir; hedef ancak yerlesince hesaplanir.
    override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) = approach()

    // Suren donusun varacagi yer; arka arkaya bezel tiklari buna eklenir.
    private var goal = 0f

    private fun moveTo(to: Camera, toAngle: Float, ms: Long = if (toAngle == angle) MOVE_MS else TURN_MS) {
        move.cancel()
        move.removeAllUpdateListeners()
        val from = camera ?: target(null)
        val fromAngle = angle
        goal = toAngle
        move.duration = ms
        move.addUpdateListener {
            val t = it.animatedValue as Float
            fun mix(a: Float, b: Float) = a + (b - a) * t
            camera = Camera(mix(from.x, to.x), mix(from.y, to.y), mix(from.zoom, to.zoom), mix(from.anchor, to.anchor))
            angle = mix(fromAngle, toAngle)
            invalidate()
        }
        move.start()
    }

    override fun onDraw(canvas: Canvas) {
        val pic = picture ?: return
        val c = camera ?: return
        canvas.translate(width / 2f, height * c.anchor)
        canvas.scale(c.zoom, c.zoom)
        canvas.translate(-c.x, -c.y)
        if (!canTurn || map.stepAt(angle) == map.stepAt(FigureMap.angleOf(pictureSide, angle))) {
            canvas.drawBitmap(pic, 0f, 0f, paint)
        } else {
            canvas.scale(map.width / map.turnWidth.toFloat(), map.height / map.turnHeight.toFloat())
            canvas.drawBitmap(table.picture(map.stepAt(angle), tints), 0f, 0f, paint)
        }
    }

    override fun onDetachedFromWindow() {
        move.cancel()
        super.onDetachedFromWindow()
    }

    @SuppressLint("ClickableViewAccessibility") // performClick asagida cagriliyor
    override fun onTouchEvent(event: MotionEvent): Boolean {
        when (event.action) {
            MotionEvent.ACTION_DOWN -> {
                down = event.x to event.y
                dragging = false
                speed = VelocityTracker.obtain()
            }
            MotionEvent.ACTION_MOVE -> if (spinnable && canTurn) {
                if (!dragging && abs(event.x - down.first) > slop) {
                    dragging = true
                    lastX = event.x
                    move.cancel()
                }
                if (dragging) {
                    speed?.addMovement(event)
                    angle -= (event.x - lastX) * degreesPerPx
                    lastX = event.x
                    invalidate()
                }
            }
            MotionEvent.ACTION_CANCEL -> endDrag()
            MotionEvent.ACTION_UP -> if (dragging) {
                speed?.computeCurrentVelocity(1000)
                spin((-(speed?.xVelocity ?: 0f) * degreesPerPx * COAST_SEC).coerceIn(-270f, 270f), COAST_MS)
                endDrag()
            } else if (abs(event.x - down.first) < slop && abs(event.y - down.second) < slop) {
                performClick()
                onTap(muscleAt(event.x, event.y))
            }
        }
        return true
    }

    /** Ekrani bir kez boydan boya gecen parmak figuru yarim turdan biraz fazla cevirir. */
    private val degreesPerPx: Float get() = 220f / width

    private fun endDrag() {
        dragging = false
        speed?.recycle()
        speed = null
    }

    /** Dokunulan noktadaki, yoksa parmak kalinligi icindeki en yakin boyali kas. */
    private fun muscleAt(x: Float, y: Float): String? {
        val c = camera?.takeIf { canTurn } ?: return null
        val step = map.stepAt(angle)
        val cell = map.width / map.turnWidth.toFloat()
        val gx = (((x - width / 2f) / c.zoom + c.x) / cell).toInt()
        val gy = (((y - height * c.anchor) / c.zoom + c.y) / cell).toInt()
        val reach = (12 * resources.displayMetrics.density / c.zoom / cell).toInt()
        return (-reach..reach).flatMap { dy -> (-reach..reach).map { dx -> dx to dy } }
            .sortedBy { (dx, dy) -> dx * dx + dy * dy }
            .firstNotNullOfOrNull { (dx, dy) ->
                table.muscleAt(step, gx + dx, gy + dy)?.takeIf { pickAny || it in tints }
            }
    }

    private companion object {
        const val MOVE_MS = 650L
        const val TURN_MS = 900L
        const val SPIN_MS = 180L
        const val COAST_MS = 700L
        const val COAST_SEC = 0.25f
    }
}
