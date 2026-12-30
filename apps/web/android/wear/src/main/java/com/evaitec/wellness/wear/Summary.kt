package com.evaitec.wellness.wear

import org.json.JSONArray
import org.json.JSONObject
import java.time.LocalDate

/**
 * Telefonun /wellness/summary yoluna yazdigi ozet. Uretici: apps/web/src/lib/watchSummary.ts.
 * Her alan eksik olabilir (telefon o veriyi henuz cekmemis olabilir) - eksik = null, satir gizlenir.
 */
data class Summary(
    val date: String?,
    val proteinG: Int?,
    val proteinGoal: Int?,
    val kcalAvg7: Int?,
    val kcalMax: Int?,
    val weightDelta7: Double?,
    val steps: Int?,
    val plan: List<PlanItem>,
    /** JS haftagunu (0 = pazar) -> hareketler. */
    val week: Map<Int, List<PlanItem>> = emptyMap(),
) {
    /** Bugunun ozeti geldiyse onun plani (gunluk hareket degisimi icinde), gelmediyse haftalik plandan. */
    fun planFor(today: LocalDate): List<PlanItem>? =
        (plan.takeIf { date == today.toString() && it.isNotEmpty() } ?: week[today.dayOfWeek.value % 7])
            ?.takeIf { it.isNotEmpty() }

    /** Bugun ya da siradaki salon gunu: dinlenme gununde de kaslar gorunsun, istenirse o seans yapilsin. */
    fun nextPlan(today: LocalDate): Pair<LocalDate, List<PlanItem>>? =
        (0L..6L).firstNotNullOfOrNull { d -> today.plusDays(d).let { day -> planFor(day)?.let { day to it } } }

    companion object {
        /** Bozuk JSON -> null; eksik alan -> o alan null. */
        fun parse(json: String): Summary? {
            val o = runCatching { JSONObject(json) }.getOrNull() ?: return null
            val week = o.optJSONObject("week")
            return Summary(
                date = o.str("date"),
                proteinG = o.int("protein_g"),
                proteinGoal = o.int("protein_goal"),
                kcalAvg7 = o.int("kcal_avg7"),
                kcalMax = o.int("kcal_max"),
                weightDelta7 = o.dbl("weight_delta7"),
                steps = o.int("steps"),
                plan = items(o.optJSONArray("plan")),
                week = week?.keys()?.asSequence()?.mapNotNull { k ->
                    k.toIntOrNull()?.let { it to items(week.optJSONArray(k)) }
                }?.toMap().orEmpty(),
            )
        }

        private fun items(arr: JSONArray?): List<PlanItem> = (0 until (arr?.length() ?: 0)).mapNotNull { i ->
            val p = arr?.optJSONObject(i) ?: return@mapNotNull null
            val id = p.optString("id", "")
            if (id.isEmpty()) return@mapNotNull null
            val kgArr = p.optJSONArray("last_kgs") ?: JSONArray()
            PlanItem(
                id = id,
                name = p.optString("name", id),
                sets = p.optInt("sets", 2).coerceAtLeast(1),
                lastKg = p.dbl("last_kg"),
                kgs = (0 until kgArr.length()).mapNotNull { k -> kgArr.optDouble(k).takeUnless { it.isNaN() } },
                reps = p.int("last_reps")?.takeIf { it > 0 } ?: Session.REPS,
                primary = p.strings("primary"),
                secondary = p.strings("secondary"),
            )
        }

        private fun JSONObject.strings(k: String): List<String> =
            optJSONArray(k)?.let { a -> List(a.length()) { a.optString(it) } }.orEmpty()

        private fun JSONObject.str(k: String): String? = if (isNull(k)) null else optString(k)
        private fun JSONObject.int(k: String): Int? = if (isNull(k)) null else runCatching { getInt(k) }.getOrNull()
        private fun JSONObject.dbl(k: String): Double? = if (isNull(k)) null else runCatching { getDouble(k) }.getOrNull()
    }
}
