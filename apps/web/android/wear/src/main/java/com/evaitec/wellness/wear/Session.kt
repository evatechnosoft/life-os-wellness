package com.evaitec.wellness.wear

/**
 * Gunun planindaki tek hareket; telefon ozetinden (Summary) gelir.
 * kgs: son seansta set sirasiyla kg (25, 30, 35 = rampa); bossa her set lastKg.
 * primary/secondary: figurde boyanan kaslar (figure.json adlari).
 */
data class PlanItem(
    val id: String,
    val name: String,
    val sets: Int,
    val lastKg: Double?,
    val kgs: List<Double> = emptyList(),
    val reps: Int = Session.REPS,
    val primary: List<String> = emptyList(),
    val secondary: List<String> = emptyList(),
) {
    /** Rampa gecen sefer 3 set surduyse plan 2 dese de 3 set. */
    val totalSets: Int get() = maxOf(sets, kgs.size)
    fun targetKg(setNo: Int): Double? = kgs.getOrNull(setNo - 1) ?: kgs.lastOrNull() ?: lastKg
}

/** Dinlenmenin turu; suresi seans listesinin ustunden ayarlanir, buradaki yalniz varsayilan (sn). */
enum class Rest(val label: String, val seconds: Int) {
    SET("set", 90), MOVE("hareket", 90), REGION("bölge", 120);

    companion object {
        const val STEP = 10
        val RANGE = 10..600

        /** Telefondaki kas gruplari (lib/sessionLog.ts GROUP). */
        private val REGIONS = listOf(
            setOf("quadriceps", "hamstrings", "glutes", "calves", "abductors", "adductors", "hip flexors"),
            setOf("lats", "middle back", "lower back", "traps", "neck"),
            setOf("biceps", "triceps", "forearms"),
        )

        private fun region(item: PlanItem): Any? =
            item.primary.firstOrNull()?.let { m -> REGIONS.firstOrNull { m in it } ?: m }

        /** Biten setin hareketinden siradakine gecis. Kasi bilinmeyen hareket bolge degisimi sayilmaz. */
        fun between(from: PlanItem, to: PlanItem): Rest {
            val (a, b) = region(from) to region(to)
            return when {
                from.id == to.id -> SET
                a == null || b == null || a == b -> MOVE
                else -> REGION
            }
        }
    }
}

/**
 * Seans sayaci: hangi hareket, kacinci set, bu setin kilosu ve tekrari. Saf - ekran/sensor/ag
 * yok, JUnit ile sinanir. Biten set sayisi hareket basina tutulur: harekete geri donunce
 * kaldigi setten surer, onceki setin uzerine yazmaz.
 * @param saved ayni gun kapanip acilan uygulamanin [progress] metni.
 */
class Session(val plan: List<PlanItem>, saved: String = "") {
    private val doneOf = saved.split(',').mapNotNull { e ->
        e.split('=').takeIf { it.size == 2 }?.let { (id, n) -> n.toIntOrNull()?.let { id to it } }
    }.toMap().let { old -> IntArray(plan.size) { old[plan[it].id] ?: 0 } }
    private val skipped = BooleanArray(plan.size)

    // Dean'in + / - ile verdigi fark hareketin kalan setlerine de tasinir (rampa da kayar).
    private val kgShift = DoubleArray(plan.size)
    private val repShift = IntArray(plan.size)

    var index = nextOpen(-1)
        private set

    val current: PlanItem? get() = plan.getOrNull(index)
    val done: Boolean get() = index >= plan.size
    val setNo: Int get() = if (done) 1 else doneOf[index] + 1

    /** Biten set sayisi (gecilen setler sayilmaz). */
    val doneSets: Int get() = doneOf.sum()
    val totalSets: Int get() = plan.sumOf { it.totalSets }

    val kg: Double?
        get() {
            val target = current?.targetKg(setNo)
            return if (target == null && (done || kgShift[index] == 0.0)) null else (target ?: 0.0) + kgShift[index]
        }
    val reps: Int get() = current?.let { it.reps + repShift[index] } ?: 0

    fun addKg(steps: Int) {
        if (done) return
        val target = current?.targetKg(setNo) ?: 0.0
        kgShift[index] = ((kg ?: 0.0) + steps * KG_STEP).coerceAtLeast(0.0) - target
    }

    fun addReps(steps: Int) {
        val cur = current ?: return
        repShift[index] = (reps + steps).coerceAtLeast(1) - cur.reps
    }

    fun doneSetsOf(i: Int): Int = doneOf[i]

    /** Seti kapatir; sonraki sete ya da siradaki acik harekete gecer. Kalan var mi doner. */
    fun next(): Boolean {
        val cur = current ?: return false
        doneOf[index]++
        if (doneOf[index] >= cur.totalSets) index = nextOpen(index)
        return !done
    }

    /** Hareketi set saymadan gecer (alet dolu, yapilmayacak). */
    fun skip() {
        if (done) return
        skipped[index] = true
        index = nextOpen(index)
    }

    /** Onceki harekete doner, kaldigi setten. */
    fun previous() {
        if (index > 0) select(index - 1)
    }

    /** Figurde secilen kasin hareketi: once acik ve ana kas, sonra acik ve yardimci, sonra bitmis. */
    fun selectMuscle(muscle: String): Boolean {
        val open = plan.indices.filter { doneOf[it] < plan[it].totalSets }
        val i = open.firstOrNull { muscle in plan[it].primary }
            ?: open.firstOrNull { muscle in plan[it].secondary }
            ?: plan.indices.firstOrNull { muscle in plan[it].primary }
            ?: return false
        select(i)
        return true
    }

    /** Seansi bitirir; biten setler kalir. */
    fun stop() {
        index = plan.size
    }

    /** "Leg_Press=2,Butterfly=1": gun icinde yeniden acilista [saved] olarak geri verilir. */
    fun progress(): String = plan.indices.filter { doneOf[it] > 0 }.joinToString(",") { "${plan[it].id}=${doneOf[it]}" }

    fun select(i: Int) {
        skipped[i] = false
        index = i
    }

    /** Siradaki bitmemis, gecilmemis hareket; sona gelince basa sarar (figurden atlanan kalmasin). */
    private fun nextOpen(from: Int): Int =
        (1..plan.size).map { (from + it) % plan.size }
            .firstOrNull { !skipped[it] && doneOf[it] < plan[it].totalSets } ?: plan.size

    companion object {
        const val REPS = 12
        const val KG_STEP = 2.5

        fun restRemainingSec(startMs: Long, nowMs: Long, restSec: Int): Int =
            (restSec - (nowMs - startMs) / 1000).toInt().coerceAtLeast(0)
    }
}
