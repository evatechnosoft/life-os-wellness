package com.evaitec.wellness.wear

import org.json.JSONObject
import kotlin.math.cos
import kotlin.math.roundToInt

/** assets/figure/figure.json: kaslarin hazir figur gorselindeki yeri ve donusun acilari. Saf, JUnit ile sinanir. */
class FigureMap(json: String) {
    data class Box(val left: Float, val top: Float, val right: Float, val bottom: Float)

    private val root = JSONObject(json)
    val width = root.getInt("width")
    val height = root.getInt("height")

    /** turn.bin'deki kas numarasi n -> muscles[n - 1]; 0 = kas yok. */
    val muscles: List<String> = strings("muscles")
    private val names = strings("names")

    private val turn = root.getJSONObject("turn")
    val turnWidth = turn.getInt("width")
    val turnHeight = turn.getInt("height")
    val steps = turn.getInt("steps")

    private fun strings(key: String) = root.getJSONArray(key).let { a -> List(a.length()) { a.getString(it) } }

    /** Kasin Turkce adi. */
    fun nameOf(muscle: String): String = names.getOrNull(muscles.indexOf(muscle)) ?: muscle

    /** Derecenin en yakin karesi: 0 on, 180 arka; eksi ve 360 ustu de olur. */
    fun stepAt(angle: Float): Int = (angle * steps / 360f).roundToInt().mod(steps)

    private fun entry(side: String, muscle: String) = root.getJSONObject("sides").getJSONObject(side).optJSONArray(muscle)

    fun has(side: String, muscle: String): Boolean = entry(side, muscle) != null

    /** Kaslarin daha cok gorundugu yuz. Omuz iki yuzde de var, presler onden okunur. */
    fun sideOf(muscles: List<String>): String {
        fun area(side: String) = muscles.sumOf { m ->
            (entry(side, m)?.getInt(4) ?: 0) * if (side == FRONT && m == "shoulders") 2 else 1
        }
        return if (area(BACK) > area(FRONT)) BACK else FRONT
    }

    /** Hepsini iceren kutu; o yuzde hicbiri yoksa null (figur tam boy kalir). */
    fun boxOf(side: String, muscles: List<String>): Box? {
        val e = muscles.mapNotNull { entry(side, it) }
        if (e.isEmpty()) return null
        fun at(i: Int) = e.map { it.getDouble(i).toFloat() }
        return Box(at(0).min(), at(1).min(), at(2).max(), at(3).max())
    }

    companion object {
        const val FRONT = "front"
        const val BACK = "back"

        /** [from]dan [side] yuzune en kisa donusun vardigi derece (tur sayisi korunur). */
        fun angleOf(side: String, from: Float): Float {
            val base = if (side == BACK) 180f else 0f
            return base + 360f * ((from - base) / 360f).roundToInt()
        }

        /** Bu derecede bize bakan yuz. */
        fun facing(angle: Float): String = if (cos(Math.toRadians(angle.toDouble())) < 0) BACK else FRONT
    }
}
