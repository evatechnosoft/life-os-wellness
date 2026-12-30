package com.evaitec.wellness.wear

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import java.io.DataInputStream
import java.io.InputStream
import java.util.zip.InflaterInputStream

/**
 * Figurun her yandan hali (assets/figure/turn.bin, ureten watch_layers.*). Karede sol yari govde, sag yari
 * ayni govdenin beyaz isikli hali; ardindan piksel basina kas numarasi. Secilen kas sag yaridan boyanir.
 * Kareler sikisik durur, gosterilen kare o an acilir: 72 acik kare saatin bellegine agir.
 */
class Turntable(private val map: FigureMap, input: InputStream) {
    private val w = map.turnWidth
    private val h = map.turnHeight
    private val frames: List<ByteArray>
    private val ids = ByteArray(map.steps * w * h)

    init {
        val data = DataInputStream(input.buffered())
        frames = List(map.steps) { ByteArray(data.readInt()).also(data::readFully) }
        DataInputStream(InflaterInputStream(data)).readFully(ids)
    }

    private val sheet = Bitmap.createBitmap(2 * w, h, Bitmap.Config.ARGB_8888)
    private val decode = BitmapFactory.Options().apply { inBitmap = sheet; inMutable = true }
    private val source = IntArray(2 * w * h)
    private val pixels = IntArray(w * h)
    private val out = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
    private var shown: Pair<Int, Map<String, Int>>? = null

    /** [step] acisindaki figur, [tints] kaslari boyali. Donen bitmap sonraki cagrida degisir. */
    fun picture(step: Int, tints: Map<String, Int>): Bitmap {
        if (shown == step to tints) return out
        shown = step to tints
        BitmapFactory.decodeByteArray(frames[step], 0, frames[step].size, decode).getPixels(source, 0, 2 * w, 0, 0, 2 * w, h)
        val colors = IntArray(map.muscles.size + 1) { i -> map.muscles.getOrNull(i - 1)?.let(tints::get) ?: 0 }
        val first = step * w * h
        for (y in 0 until h) for (x in 0 until w) {
            val at = y * w + x
            val color = colors[ids[first + at].toInt()]
            pixels[at] = if (color == 0) source[2 * y * w + x] else {
                val light = Color.red(source[2 * y * w + w + x])
                Color.rgb(Color.red(color) * light / 255, Color.green(color) * light / 255, Color.blue(color) * light / 255)
            }
        }
        out.setPixels(pixels, 0, w, 0, 0, w, h)
        return out
    }

    fun muscleAt(step: Int, x: Int, y: Int): String? =
        if (x !in 0 until w || y !in 0 until h) null else map.muscles.getOrNull(ids[(step * h + y) * w + x] - 1)
}
