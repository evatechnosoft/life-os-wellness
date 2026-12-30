package com.evaitec.wellness.wear

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.view.View

/** Yazisiz durum: ustte set noktalari (dolu = yapildi), kenarda dinlenme bitene kadar kisalan halka. */
class SetRing(context: Context) : View(context) {
    private var done = 0
    private var total = 0

    /** Kalan dinlenme, 1..0. */
    var rest = 0f
        set(value) { field = value; invalidate() }

    private val unit = resources.displayMetrics.density
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG)

    fun sets(done: Int, total: Int) {
        this.done = done
        this.total = total
        contentDescription = if (total > 0) "$total setin $done tanesi yapıldı" else null
        invalidate()
    }

    override fun onDraw(canvas: Canvas) {
        val gap = 13 * unit
        for (i in 0 until total) {
            val x = width / 2f + (i - (total - 1) / 2f) * gap
            paint.style = Paint.Style.FILL
            paint.color = Color.BLACK
            canvas.drawCircle(x, 13 * unit, 5.5f * unit, paint)
            paint.color = Color.WHITE
            if (i >= done) { paint.style = Paint.Style.STROKE; paint.strokeWidth = 1.5f * unit }
            canvas.drawCircle(x, 13 * unit, 3.5f * unit, paint)
        }
        if (rest <= 0f) return
        paint.style = Paint.Style.STROKE
        paint.strokeWidth = 4 * unit
        paint.color = REST
        val edge = 3 * unit
        canvas.drawArc(edge, edge, width - edge, height - edge, -90f, 360f * rest, false, paint)
    }

    private companion object {
        const val REST = 0xFFFFD54F.toInt()
    }
}
