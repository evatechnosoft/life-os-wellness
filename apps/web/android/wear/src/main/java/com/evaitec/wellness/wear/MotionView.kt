package com.evaitec.wellness.wear

import android.animation.ValueAnimator
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.media.MediaMetadataRetriever
import android.view.View
import android.view.animation.LinearInterpolator
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.withContext
import org.json.JSONObject
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.roundToInt

/** Bir tekrarin temposu; telefondaki lib/figure/rep.ts ile ayni sureler. Saf, JUnit ile sinanir. */
object Rep {
    private const val LIFT = 1.5f
    private const val TOP = 0.45f
    private const val LOWER = 2.1f
    private const val LOOP = 2.6f
    const val SECONDS = LIFT + TOP + LOWER + TOP

    private fun ease(k: Float) = 0.5f - 0.5f * cos(PI.toFloat() * k)

    /** Saniyeden videodaki yer: 0 baslangic, 1 bitis. */
    fun at(seconds: Float, loop: Boolean): Float {
        if (loop) return seconds / LOOP % 1f
        val s = seconds % SECONDS
        return when {
            s < LIFT -> ease(s / LIFT)
            s < LIFT + TOP -> 1f
            s < LIFT + TOP + LOWER -> ease(1 - (s - LIFT - TOP) / LOWER)
            else -> 0f
        }
    }
}

/**
 * Hareketi yapan figur: assets/moves/<id>.mp4 kareleri bellege acilir, boylece bezel ile
 * ileri geri sarmak aninda olur (ureten: ~/.ai/work/muscle-figure/app-test/watch_moves.*).
 */
class MotionView(context: Context) : View(context) {

    private var frames: List<Bitmap> = emptyList()
    private var loop = false
    private var at = 0f
    private val paint = Paint(Paint.FILTER_BITMAP_FLAG)
    private val clock = ValueAnimator.ofFloat(0f, 1f).apply {
        interpolator = LinearInterpolator()
        repeatCount = ValueAnimator.INFINITE
    }

    val ready: Boolean get() = frames.isNotEmpty()
    val playing: Boolean get() = clock.isRunning

    fun clear() {
        pause()
        frames = emptyList()
        at = 0f
    }

    /** Hareketin karelerini hazirlar; videosu olmayan hareket icin [ready] false kalir. */
    suspend fun load(id: String) {
        clear()
        frames = withContext(Dispatchers.IO) {
            val moves = context.assets.list(DIR).orEmpty()
            if ("$id.mp4" !in moves) return@withContext emptyList()
            val loops = JSONObject(context.assets.open("$DIR/moves.json").use { it.readBytes().decodeToString() }).getJSONArray("loop")
            loop = (0 until loops.length()).any { loops.getString(it) == id }
            val video = MediaMetadataRetriever()
            try {
                context.assets.openFd("$DIR/$id.mp4").use { video.setDataSource(it.fileDescriptor, it.startOffset, it.length) }
                val count = video.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_FRAME_COUNT)?.toIntOrNull() ?: 0
                (0 until count step CHUNK).flatMap { from ->
                    ensureActive()
                    video.getFramesAtIndex(from, minOf(CHUNK, count - from)).map { frame ->
                        // Yari bellek: 25 kare ~10 MB.
                        frame.copy(Bitmap.Config.RGB_565, false).also { frame.recycle() }
                    }
                }
            } finally {
                video.release()
            }
        }
        invalidate()
    }

    fun play() {
        if (!ready || playing) return
        // Iki yani sirayla calistiran hareketin videosu iki kat uzun; temposu ayni kalsin.
        val slower = if (frames.size > LONG) 2f else 1f
        clock.duration = CYCLE_MS
        clock.removeAllUpdateListeners()
        clock.addUpdateListener {
            at = Rep.at(it.currentPlayTime / 1000f / slower, loop)
            invalidate()
        }
        clock.start()
    }

    fun pause() = clock.cancel()

    /** Bezel: [amount] hareketin tamamina oranla; donen harekette basa sarar. */
    fun scrub(amount: Float) {
        pause()
        at = if (loop) (at + amount + 1f) % 1f else (at + amount).coerceIn(0f, 1f)
        invalidate()
    }

    override fun onDraw(canvas: Canvas) {
        canvas.drawColor(Color.BLACK)
        if (!ready) return
        val frame = frames[(at * (frames.size - 1)).roundToInt()]
        canvas.drawBitmap(frame, null, RectF(0f, 0f, width.toFloat(), height.toFloat()), paint)
    }

    override fun onDetachedFromWindow() {
        pause()
        super.onDetachedFromWindow()
    }

    private companion object {
        const val DIR = "moves"
        const val CHUNK = 8
        const val LONG = 30
        const val CYCLE_MS = 60_000L
    }
}
