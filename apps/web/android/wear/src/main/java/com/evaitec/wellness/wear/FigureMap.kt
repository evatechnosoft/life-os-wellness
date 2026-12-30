package com.evaitec.wellness.wear

import org.json.JSONObject

/** assets/figure/figure.json: kaslarin hazir figur gorselindeki yeri. Saf, JUnit ile sinanir. */
class FigureMap(json: String) {
    data class Box(val left: Float, val top: Float, val right: Float, val bottom: Float)

    private val root = JSONObject(json)
    val width = root.getInt("width")
    val height = root.getInt("height")

    /** *_ids.png pikseli n -> muscles[n - 1]; 0 = kas yok. */
    val muscles: List<String> = root.getJSONArray("muscles").let { a -> List(a.length()) { a.getString(it) } }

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
    }
}
