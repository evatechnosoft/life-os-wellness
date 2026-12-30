package com.evaitec.wellness.wear

import android.Manifest
import android.annotation.SuppressLint
import android.animation.ValueAnimator
import android.app.Activity
import android.content.pm.PackageManager
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Matrix
import android.graphics.Shader
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.InsetDrawable
import android.graphics.drawable.RippleDrawable
import android.os.Build
import android.os.Bundle
import android.os.VibrationEffect
import android.os.Vibrator
import android.text.TextUtils
import android.util.TypedValue
import android.view.GestureDetector
import android.view.InputDevice
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.view.ViewGroup.LayoutParams.WRAP_CONTENT
import android.view.animation.AlphaAnimation
import android.view.animation.DecelerateInterpolator
import android.view.animation.LinearInterpolator
import android.view.animation.OvershootInterpolator
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.ViewFlipper
import androidx.core.content.ContextCompat
import com.evaitec.ota.OtaManifest
import com.evaitec.wellness.ota.WellnessOta
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import android.window.OnBackInvokedCallback
import android.window.OnBackInvokedDispatcher
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.math.abs

/**
 * Giris ekrani + uc sayfa (docs/PLAN-WEAR.md S-next, Dean 14 Eki):
 *  0 Giris   - yuvarlak dugmeler: Seans · Gun · Yuruyus · ayarlar (alttan cekmece). Acilis hep burasi.
 *  1 Seans   - yalniz figur, siradaki kasa yaklasir (Dean 30 Ara: yazi ve - / + yok). Geri tusu = set bitti.
 *             Gunun ilk geri tusu once sorar (yalniz bakarken set yazilmasin); plansiz gunde siradaki salon gunu.
 *             Dokun = bilgi (set, kg x tekrar, nabiz; bezel sari degeri degistirir); basili tut = tam boy, orada
 *             kaydir ya da bezel = figuru cevir, kasa dokun = o kasin hareketi; sola/saga kaydir = sonraki/onceki; yukari/asagi kaydir = gunun
 *             listesi; bezel ve oynat dugmesi = hareketi yapan figur
 *             Hareketler: butun kutuphane, ustte Bolge | Alet secici, altinda adetli kutular; secilen hareket yalniz izlenir, set yazmaz
 *  2 Gun     - protein / hedef, 7-gun kcal ort., 7-gun kilo farki, adim (telefonun yazdigi /wellness/summary)
 *  3 Yuruyus - sure + nabiz bolgesi; kayit Samsung'dan gelir, burada yalniz takip (cift kayit olmasin)
 *  Cekmece   - eski teknik satirlar: ham bpm, durum, ornek araligi, gonder, guncelle
 * Compose yok: saat APK'si Bluetooth vekilinden iniyor, her megabayt kurulum suresi.
 */
class MainActivity : Activity() {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private val measure by lazy { HeartRateMeasure(this) }
    private val sender by lazy { WearSender(this) }
    private val updater by lazy { WellnessOta.updater(this, WellnessOta.WEAR_ID) }

    private lateinit var pages: ViewFlipper
    private lateinit var gestures: GestureDetector

    // Seans
    private lateinit var figure: MuscleView
    private lateinit var motion: MotionView
    private lateinit var setView: TextView
    private lateinit var exerciseView: TextView
    private lateinit var noteView: TextView
    private lateinit var captionView: TextView
    private lateinit var startCard: View
    private lateinit var info: View
    private lateinit var ring: SetRing
    private lateinit var sessionBpmView: TextView
    private lateinit var kgView: TextView
    private lateinit var repsView: TextView
    private lateinit var playButton: TextView
    private lateinit var list: ScrollView
    private var session: Session? = null
    private var sessionDate: LocalDate? = null

    // Plan bugunun degilse gunu: "Pazartesi".
    private var planName = "Bugün"

    // Plan hic gelmediyse figurde secilen kas.
    private var picked: String? = null

    // Kutuphaneden bakilan hareket; seansa dokunmaz. null = seans.
    private var browse: PlanItem? = null

    /** Ekrandaki hareket. */
    private val item: PlanItem? get() = browse ?: session?.current
    private var mode = Mode.MUSCLE
    private var editReps = false
    private var figureJob: Job? = null
    private var motionJob: Job? = null
    private var infoJob: Job? = null
    private var lastTouchAt = 0L
    private var longPressed = false
    private var lastSetAt = 0L
    private var restJob: Job? = null

    // Gun
    private lateinit var summaryViews: List<TextView>

    // Yuruyus
    private lateinit var walkZoneView: TextView
    private lateinit var walkTimeView: TextView
    private lateinit var walkBpmView: TextView
    private lateinit var walkButton: TextView
    private lateinit var walkNoteView: TextView
    private var walkStartMs: Long? = null
    private var walkJob: Job? = null

    // Cekmece
    private lateinit var scrim: View
    private lateinit var drawer: ScrollView
    private var drawerOpen = false
    private val animators = mutableListOf<ValueAnimator>()

    // Teknik
    private lateinit var bpmView: TextView
    private lateinit var statusView: TextView
    private lateinit var intervalView: TextView
    private lateinit var sendView: TextView
    private lateinit var otaView: TextView

    private var updating = false
    private var lastBpm: Double? = null
    private var sampleTimes: List<Long> = emptyList()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(buildUi())
        gestures = GestureDetector(this, object : GestureDetector.SimpleOnGestureListener() {
            override fun onLongPress(e: MotionEvent) {
                if (pages.displayedChild == PAGE_SEANS && !listOpen && !drawerOpen && item != null && mode != Mode.BODY) {
                    vibrate(40)
                    longPressed = true
                    setMode(Mode.BODY)
                }
            }

            override fun onFling(e1: MotionEvent?, e2: MotionEvent, vx: Float, vy: Float): Boolean {
                val dx = e2.x - (e1?.x ?: return false)
                val dy = e2.y - e1.y
                // Cekmece: asagi kaydir kapatir; giriste yukari kaydir acar.
                if (abs(dy) > abs(dx) && abs(dy) > FLING_PX) {
                    if (pages.displayedChild == PAGE_SEANS && !drawerOpen) {
                        when {
                            !listOpen && browse != null -> openGroup()
                            !listOpen && session == null -> openLibrary()
                            !listOpen -> openList()
                            dy > 0 && listWasAtTop -> listBack()
                        }
                        return true
                    }
                    if (drawerOpen && dy > 0) { closeDrawer(); return true }
                    if (!drawerOpen && dy < 0 && pages.displayedChild == PAGE_HOME) { openDrawer(); return true }
                    return false
                }
                if (drawerOpen || abs(dx) < FLING_PX || pages.displayedChild == PAGE_HOME) return false
                if (listOpen) {
                    if (libraryOpen && group == null) { byGear = !byGear; openLibrary() } else listBack()
                    return true
                }
                // Tam boy figurde kaydirmak onu cevirir (MuscleView).
                if (pages.displayedChild == PAGE_SEANS && mode == Mode.BODY) return true
                // Seansta sola = sonraki hareket, saga = onceki; diger sayfalarda giris ekranina doner.
                if (pages.displayedChild == PAGE_SEANS && item != null) {
                    moveExercise(forward = dx < 0)
                    return true
                }
                show(PAGE_HOME)
                return true
            }
        })
        requestHeartRatePermission()
        popIn()
    }

    /** Kaydirma tum sayfalarda; ScrollView dikeyi yutar, fling buradan gecer. */
    override fun dispatchTouchEvent(ev: MotionEvent): Boolean {
        lastTouchAt = System.currentTimeMillis()
        if (ev.action == MotionEvent.ACTION_DOWN) listWasAtTop = !list.canScrollVertically(-1)
        if (ev.action == MotionEvent.ACTION_DOWN) longPressed = false
        gestures.onTouchEvent(ev)
        // Basili tutmanin parmak kaldirisi altindaki dugmeye de basmasin.
        if (ev.action == MotionEvent.ACTION_UP && longPressed) ev.action = MotionEvent.ACTION_CANCEL
        return super.dispatchTouchEvent(ev)
    }

    /** Bezel: listede kaydirir, bilgi acikken kg/tekrar, degilse hareketi ileri geri oynatir. Saat yonu = ileri. */
    override fun dispatchGenericMotionEvent(ev: MotionEvent): Boolean {
        if (ev.action != MotionEvent.ACTION_SCROLL || !ev.isFromSource(InputDevice.SOURCE_ROTARY_ENCODER) ||
            pages.displayedChild != PAGE_SEANS || drawerOpen
        ) return super.dispatchGenericMotionEvent(ev)
        val turn = -ev.getAxisValue(MotionEvent.AXIS_SCROLL)
        val rest = editRest
        if (listOpen && rest != null) {
            setRestSec(rest, restSec(rest) + if (turn > 0) Rest.STEP else -Rest.STEP)
        } else if (listOpen) {
            list.smoothScrollBy(0, (turn * dp(48)).toInt())
        } else if (info.visibility == View.VISIBLE && browse == null) {
            change(if (turn > 0) 1 else -1)
        } else if (mode == Mode.BODY) {
            figure.spin(turn * SPIN_DEGREES)
        } else if (motion.ready && item != null) {
            if (mode != Mode.MOTION) setMode(Mode.MOTION)
            motion.scrub(turn / DETENTS_PER_REP)
            playButton.text = PLAY
        }
        return true
    }

    override fun onResume() {
        super.onResume()
        ApkReceiverService.lastStatus(this)?.let { otaView.text = it }
        scope.launch { loadSummary() }
        if (!hasHeartRatePermission()) {
            statusView.text = "Nabiz izni yok"
            return
        }
        measure.start(
            onSample = { bpm, bootMs -> runOnUiThread { onSample(bpm, bootMs) } },
            onAvailability = { state -> runOnUiThread { statusView.text = state } },
            onError = { message -> runOnUiThread { statusView.text = "Hata: $message" } },
        )
    }

    override fun onPause() {
        measure.stop()
        motion.pause()
        playButton.text = PLAY
        super.onPause()
    }

    override fun onDestroy() {
        scope.cancel()
        animators.forEach { it.cancel() }
        super.onDestroy()
    }

    // ---- Ozet + plan -------------------------------------------------------------------

    /** Plan telefonun yazdigi ozetten. Acilis hep giris ekrani; gun icinde kapanan seans kaldigi setten surer. */
    private suspend fun loadSummary() {
        val summary = sender.readSummary()
        val today = LocalDate.now()
        val next = summary?.nextPlan(today)
        val plan = next?.second
        val same = sessionDate == today && session?.plan?.map { it.id } == plan?.map { it.id }
        if (!same && (plan != null || sessionDate != today)) {
            session = plan?.let { Session(it, prefs.getString(today.toString(), "").orEmpty()) }
            sessionDate = today
            planName = next?.first?.takeIf { it != today }?.format(DateTimeFormatter.ofPattern("EEEE", TR))
                ?.replaceFirstChar { it.titlecase(TR) } ?: "Bugün"
            openExercise()
        }
        renderSummary(summary)
    }

    private fun renderSummary(s: Summary?) {
        val lines = if (s == null) listOf("Telefondan özet gelmedi", "", "", "") else listOf(
            s.proteinG?.let { "Protein ${it} / ${s.proteinGoal ?: "—"} g" } ?: "Protein —",
            s.kcalAvg7?.let { "7 gün ${it} kcal" + (s.kcalMax?.let { m -> " / $m" } ?: "") } ?: "7 gün kcal —",
            s.weightDelta7?.let { "Kilo %+.1f kg".format(it) } ?: "Kilo —",
            s.steps?.let { "Adım $it" } ?: "Adım —",
        )
        summaryViews.forEachIndexed { i, v -> v.text = lines[i] }
        val over = s?.kcalAvg7 != null && s.kcalMax != null && s.kcalAvg7 > s.kcalMax
        val down = (s?.weightDelta7 ?: 0.0) <= 0.0
        summaryViews[0].setTextColor(CYAN)
        summaryViews[1].setTextColor(if (over) Color.RED else Color.WHITE)
        summaryViews[2].setTextColor(if (down) 0xFF66BB6A.toInt() else ORANGE)
        summaryViews[3].setTextColor(YELLOW)
    }

    // ---- Seans ------------------------------------------------------------------------

    /** MUSCLE: calisan kasa yakin · BODY: tam boy, gunun durumu · MOTION: hareketi yapan figur. */
    private enum class Mode { MUSCLE, BODY, MOTION }

    private val prefs by lazy { getSharedPreferences("session", MODE_PRIVATE) }

    /** Yeni hareket: figur kasina yaklasir, hareket kareleri arkada hazirlanir. */
    private fun openExercise() {
        editReps = false
        motion.clear()
        motionJob?.cancel()
        setMode(if (item != null) Mode.MUSCLE else Mode.BODY)
        if (item == null && session != null) showInfo()
        val id = item?.id ?: return
        motionJob = scope.launch {
            motion.load(id)
            renderSession()
            // Kutuphaneden secilen hareket kendisi baslar; dokununca kaslari.
            if (browse != null && mode == Mode.MUSCLE && pages.displayedChild == PAGE_SEANS) togglePlay()
        }
    }

    private fun setMode(next: Mode) {
        mode = next
        startCard.visibility = View.GONE
        if (next != Mode.MOTION) motion.pause()
        hideInfo()
        renderSession()
        if (next != Mode.MOTION) drawFigure()
    }

    private fun renderSession() {
        val ses = session
        val cur = item
        setView.text = when {
            browse != null -> cur?.primary.orEmpty().joinToString(" · ", transform = figure.map::nameOf)
            cur == null || ses == null -> "Seans bitti"
            else -> "set ${ses.setNo}/${maxOf(cur.totalSets, ses.setNo)}"
        }
        exerciseView.text = cur?.name.orEmpty()
        noteView.text = if (browse != null) cur?.secondary.orEmpty().joinToString(" · ", transform = figure.map::nameOf) else ses?.let { "$planName · ${it.doneSets}/${it.totalSets} set" }.orEmpty()
        captionView.text = picked?.let(figure.map::nameOf) ?: "Kasa dokun · Plan için\ntelefonda Wellness'i aç"
        captionView.setTextSize(TypedValue.COMPLEX_UNIT_SP, if (picked == null) 9f else 13f)
        captionView.visibility = if (ses == null && cur == null && !listOpen) View.VISIBLE else View.GONE
        kgView.text = ses?.kg?.let { "${kg(it)} kg" } ?: "— kg"
        repsView.text = "× ${ses?.reps ?: 0}"
        kgView.setTextColor(if (editReps) Color.WHITE else YELLOW)
        repsView.setTextColor(if (editReps) YELLOW else Color.WHITE)
        listOf(kgView, repsView).forEach { it.visibility = if (cur == null || browse != null) View.GONE else View.VISIBLE }
        val dots = if (ses == null || cur == null || browse != null || mode == Mode.BODY) 0 else maxOf(cur.totalSets, ses.setNo)
        ring.sets(ses?.setNo?.minus(1) ?: 0, dots)
        playButton.text = if (motion.playing) PAUSE else PLAY
        playButton.visibility = if (motion.ready && mode != Mode.BODY && cur != null) View.VISIBLE else View.GONE
        motion.visibility = if (mode == Mode.MOTION) View.VISIBLE else View.GONE
    }

    /** Figurun ustune bilgi; [forMs] sonra kendi kapanir. */
    private fun showInfo(forMs: Long = INFO_MS) {
        infoJob?.cancel()
        info.visibility = View.VISIBLE
        infoJob = scope.launch { delay(forMs); hideInfo() }
    }

    private fun hideInfo() {
        infoJob?.cancel()
        info.visibility = View.GONE
        editReps = false
    }

    /** Yakinda: calisan kirmizi, yardimci turuncu. Tam boyda: yapilan kirmizi, kalan yesil, siradaki mavi. */
    private fun drawFigure() {
        val ses = session
        val cur = item
        val tints = LinkedHashMap<String, Int>()
        if (cur != null && (mode == Mode.MUSCLE || browse != null)) {
            cur.secondary.forEach { tints[it] = NEON_ORANGE }
            cur.primary.forEach { tints[it] = NEON_RED }
        } else if (ses != null) {
            ses.plan.forEach { p -> p.primary.forEach { tints[it] = NEON_GREEN } }
            ses.plan.forEachIndexed { i, p -> if (ses.doneSetsOf(i) > 0) p.primary.forEach { tints[it] = NEON_RED } }
            cur?.primary?.forEach { tints[it] = NEON_BLUE }
        } else {
            picked?.let { tints[it] = NEON_RED }
        }
        val focus = if (mode == Mode.MUSCLE) cur?.primary.orEmpty() else listOfNotNull(picked)
        // Plansiz bakista figur dokunulan yuzde kalir.
        val seen = picked?.let { figure.map.has(figure.side, it) } ?: true
        val side = if (ses == null && cur == null && seen) figure.side else figure.map.sideOf(cur?.primary ?: listOfNotNull(picked))
        figure.pickAny = ses == null && cur == null
        figure.spinnable = mode == Mode.BODY
        figureJob?.cancel()
        figureJob = scope.launch {
            figure.show(side, tints, focus)
        }
    }

    /** Yakindayken bilgiyi acar; tam boyda dokunulan kasin hareketine gider, bosa dokununca geri yaklasir. */
    private fun tapFigure(muscle: String?) {
        val ses = session
        if (ses == null && browse == null) {
            picked = muscle.takeIf { it != picked }
            setMode(Mode.BODY)
            return
        }
        if (mode == Mode.MUSCLE) {
            showInfo()
            renderSession()
            return
        }
        if (ses == null || browse != null || muscle == null || !ses.selectMuscle(muscle)) {
            if (item != null) setMode(Mode.MUSCLE)
            return
        }
        vibrate(40)
        openExercise()
    }

    private fun togglePlay() {
        if (!motion.ready) return
        if (mode != Mode.MOTION) setMode(Mode.MOTION)
        if (motion.playing) motion.pause() else motion.play()
        playButton.text = if (motion.playing) PAUSE else PLAY
    }

    private fun change(steps: Int) {
        val ses = session ?: return
        if (editReps) ses.addReps(steps) else ses.addKg(steps)
        vibrate(20)
        showInfo()
        renderSession()
    }

    private fun kg(v: Double): String = if (v % 1.0 == 0.0) "%.0f".format(v) else "%.1f".format(TR, v)

    // Gunun listesi: figurun ustune alttan gelir.
    private var listOpen = false
    private var listWasAtTop = true

    private fun openList() {
        val ses = session ?: return
        val column = list.getChildAt(0) as LinearLayout
        column.removeAllViews()
        line(column, "$planName · ${ses.doneSets}/${ses.totalSets} set", sizeSp = 13f, bold = true)
        line(column, "dinlenme (sn)", sizeSp = 10f, color = LIGHT)
        val rests = row(column)
        restViews = Rest.entries.associateWith { r ->
            circle(rests, "", DARK, 44) { editRest = if (editRest == r) null else r; renderRests() }.apply {
                (layoutParams as LinearLayout.LayoutParams).setMargins(dp(2), 0, dp(2), 0)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 9f)
            }
        }
        editRest = null
        renderRests()
        ses.plan.forEachIndexed { i, item ->
            val sets = ses.doneSetsOf(i)
            val color = when { i == ses.index -> LIST_NOW; sets >= item.totalSets -> LIST_DONE; else -> DARK }
            val label = "${item.name}\n$sets/${item.totalSets} set" + (item.lastKg?.let { " · ${kg(it)} kg" } ?: "")
            pill(column, label, color) { ses.select(i); closeList(); openExercise() }.apply {
                maxLines = 3
                setPadding(dp(10), 0, dp(10), 0)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
                layoutParams.height = dp(50)
            }
        }
        // Yan tus "son uygulamalar"a ayarliysa set buradan da biter.
        if (!ses.done) pill(column, "Set bitti", GREEN) { closeList(); finishSet() }
        pill(column, "Tüm hareketler", DARK) { openLibrary() }
        pill(column, "Ana ekran", DARK) { show(PAGE_HOME) }
        lateinit var stop: TextView
        stop = pill(column, "Seansı bitir", RED) { stopSession(stop) }
        raiseList()
    }

    /** Doldurulan listeyi alttan getirir; zaten acikken yalniz icerigi degisir. */
    private fun raiseList() {
        list.scrollTo(0, 0)
        if (listOpen) return
        listOpen = true
        captionView.visibility = View.GONE
        list.visibility = View.VISIBLE
        list.translationY = pages.height.toFloat()
        list.animate().translationY(0f).setDuration(260).setInterpolator(DecelerateInterpolator()).withEndAction(null).start()
        syncBack()
    }

    // ---- Kutuphane: Bolge | Alet -> kutular -> hareketleri -> hareket ------------------------

    private val library by lazy { Library(assets.open("library.json").use { it.readBytes().decodeToString() }) }
    private var libraryOpen = false
    private var libraryFromHome = false
    private var byGear = false
    private var group: Library.Group? = null

    private fun openLibrary() {
        val column = list.getChildAt(0) as LinearLayout
        column.removeAllViews()
        val segment = libraryRow(column).apply { background = fill(SEGMENT, 15) }
        for ((title, gear) in listOf("Bölge" to false, "Alet" to true)) {
            val part = tappable(title, if (gear == byGear) BLUE else Color.TRANSPARENT, GradientDrawable.RECTANGLE, 12f) { byGear = gear; openLibrary() }
            part.isSelected = gear == byGear
            segment.addView(part, LinearLayout.LayoutParams(0, dp(30), 1f))
        }
        (if (byGear) library.gear else library.regions).chunked(2).forEach { pair ->
            val tiles = libraryRow(column)
            pair.forEach { g -> tiles.addView(tile(g), LinearLayout.LayoutParams(0, dp(34), 1f).apply { setMargins(dp(2), 0, dp(2), 0) }) }
            // Tek kalan kutu tum satira yayilmasin.
            if (pair.size == 1) tiles.addView(View(this), LinearLayout.LayoutParams(0, 1, 1f).apply { setMargins(dp(2), 0, dp(2), 0) })
        }
        libraryOpen = true
        group = null
        raiseList()
    }

    private fun libraryRow(column: LinearLayout) = row(column).apply {
        (layoutParams as LinearLayout.LayoutParams).setMargins(dp(5), dp(1), dp(5), 0)
    }

    /** Her grubun kendi rengi; kutusu da hareketleri de ayni renkte. */
    private fun colourOf(g: Library.Group) = GROUP_COLOURS[maxOf(library.regions.indexOf(g), library.gear.indexOf(g)) % GROUP_COLOURS.size]

    /** Grup kutusu: solda ad, sagda sari yuvarlakta adet. Ince gorunur, dokunma alani aradaki boslugu da kapsar. */
    private fun tile(g: Library.Group) = LinearLayout(this).apply {
        gravity = Gravity.CENTER_VERTICAL
        val box = fill(colourOf(g), 9).apply { if (g === group) setStroke(dp(2), YELLOW) }
        background = InsetDrawable(RippleDrawable(ColorStateList.valueOf(0x55FFFFFF), box, null), 0, dp(3), 0, dp(3))
        setPadding(dp(8), 0, dp(5), 0)
        val name = line(this, g.name, sizeSp = 11f, bold = true)
        name.gravity = Gravity.START
        name.layoutParams = LinearLayout.LayoutParams(0, WRAP_CONTENT, 1f)
        val count = line(this, "${g.items.size}", sizeSp = 10f, bold = true)
        count.setTextColor(Color.BLACK)
        count.background = fill(YELLOW, 9)
        count.layoutParams = LinearLayout.LayoutParams(dp(18), dp(18))
        setOnClickListener { openGroup(g) }
    }

    private fun fill(color: Int, radiusDp: Int) = GradientDrawable().apply { setColor(color); cornerRadius = dp(radiusDp).toFloat() }

    private fun openGroup(g: Library.Group? = group) {
        val column = list.getChildAt(0) as LinearLayout
        column.removeAllViews()
        group = g ?: return
        line(column, g.name.replaceFirstChar { it.titlecase(TR) }, sizeSp = 13f, bold = true)
        g.items.forEach { move ->
            pill(column, move.name, colourOf(g)) { openMove(move) }.apply {
                maxLines = 2
                ellipsize = TextUtils.TruncateAt.END
                ((background as RippleDrawable).getDrawable(0) as GradientDrawable).apply {
                    cornerRadius = dp(9).toFloat()
                    if (move.id == browse?.id) setStroke(dp(2), YELLOW)
                }
                layoutParams.height = dp(34)
                setPadding(dp(10), 0, dp(10), 0)
                setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            }
        }
        libraryOpen = true
        raiseList()
    }

    private fun openMove(move: PlanItem) {
        browse = move
        closeList()
        openExercise()
    }

    /** Bir geri: hareketler -> bolge/alet -> geldigi yer. */
    private fun listBack() = when {
        !libraryOpen -> closeList()
        group != null -> openLibrary()
        else -> {
            browse = null
            closeList()
            if (libraryFromHome) show(PAGE_HOME)
            openExercise()
        }
    }

    // Dinlenme sureleri: daireye dokun (mavi), bezelle ayarla. Seans kaydi silinirken gitmesin diye ayri dosyada.
    private val restPrefs by lazy { getSharedPreferences("rest", MODE_PRIVATE) }
    private var restViews: Map<Rest, TextView> = emptyMap()
    private var editRest: Rest? = null

    private fun restSec(r: Rest): Int = restPrefs.getInt(r.name, r.seconds)

    private fun setRestSec(r: Rest, seconds: Int) {
        restPrefs.edit().putInt(r.name, seconds.coerceIn(Rest.RANGE)).apply()
        vibrate(20)
        renderRests()
    }

    private fun renderRests() = restViews.forEach { (r, view) ->
        view.text = "${r.label}\n${restSec(r)}"
        view.setTextColor(if (r == editRest) YELLOW else Color.WHITE)
        ((view.background as RippleDrawable).getDrawable(0) as GradientDrawable).setColor(if (r == editRest) BLUE else DARK)
    }

    private fun closeList() {
        if (!listOpen) return
        listOpen = false
        libraryOpen = false
        renderSession()
        list.animate().translationY(pages.height.toFloat()).setDuration(200)
            .withEndAction { list.visibility = View.GONE }.start()
        syncBack()
    }

    /** Sola kaydir: hareket set sayilmadan atlanir. Saga kaydir: onceki hareket. */
    private fun moveExercise(forward: Boolean) {
        val moves = group?.items
        if (browse != null && moves != null) {
            openMove(moves[(moves.indexOf(browse) + if (forward) 1 else -1).mod(moves.size)])
            showInfo(NEXT_MS)
            return
        }
        val ses = session ?: return
        if (forward) ses.skip() else ses.previous()
        if (ses.done) endRest()
        vibrate(60)
        openExercise()
    }

    /** Durdur iki dokunus ister: yanlislikla biten seans geri gelmesin diye. */
    private var stopArmedAt = 0L

    private fun stopSession(button: TextView) {
        val now = System.currentTimeMillis()
        if (now - stopArmedAt > STOP_CONFIRM_MS) {
            stopArmedAt = now
            button.text = "Emin misin?"
            scope.launch { delay(STOP_CONFIRM_MS); button.text = "Seansı bitir" }
            return
        }
        stopArmedAt = 0L
        session?.stop()
        endRest()
        vibrate(300)
        closeList()
        openExercise()
    }

    private fun finishSet() {
        val ses = session ?: return
        val cur = ses.current ?: return
        vibrate(200)
        val (setNo, reps, kg) = Triple(ses.setNo, ses.reps, ses.kg)
        scope.launch {
            sender.sendSet(cur.id, setNo, reps, kg).onFailure { noteView.text = "Gönderilemedi: ${it.message}" }
        }
        ses.next()
        prefs.edit().clear().putString(sessionDate.toString(), ses.progress()).apply()
        lastSetAt = System.currentTimeMillis()
        if (ses.current === cur) setMode(Mode.MUSCLE) else openExercise()
        if (ses.done) endRest() else startRest(cur)
        // Sirada ne var: kisa gorunur, sonra yine yalniz figur.
        if (!ses.done) showInfo(NEXT_MS)
    }

    /** Dinlenme kenardaki halkada akar; bitince titrer. Arada baska harekete gecilir ya da ayar degisirse sure de degisir. */
    private fun startRest(from: PlanItem) {
        restJob?.cancel()
        val start = System.currentTimeMillis()
        restJob = scope.launch {
            while (true) {
                val total = restSec(Rest.between(from, session?.current ?: break))
                val left = Session.restRemainingSec(start, System.currentTimeMillis(), total)
                ring.rest = left / total.toFloat()
                if (left <= 0) break
                delay(1000)
            }
            vibrate(400)
        }
    }

    private fun endRest() {
        restJob?.cancel()
        ring.rest = 0f
    }

    private fun vibrate(ms: Long) {
        getSystemService(Vibrator::class.java)
            ?.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE))
    }

    // ---- Yuruyus ----------------------------------------------------------------------

    /** Basla/Bitir. Sure baslangic aniyla hesaplanir: ekran kapanip acilsa da dogru kalir. */
    private fun toggleWalk() {
        val start = walkStartMs
        vibrate(150)
        if (start == null) {
            walkStartMs = System.currentTimeMillis()
            walkNoteView.text = ""
            walkButton.text = "Bitir"
            ((walkButton.background as RippleDrawable).getDrawable(0) as GradientDrawable).setColor(RED)
            walkJob = scope.launch {
                while (true) {
                    walkTimeView.text = Walk.elapsed((System.currentTimeMillis() - (walkStartMs ?: break)) / 1000)
                    delay(1000)
                }
            }
        } else {
            walkJob?.cancel()
            walkStartMs = null
            walkTimeView.text = Walk.elapsed((System.currentTimeMillis() - start) / 1000)
            walkNoteView.text = "Kayıt Samsung'dan gelir"
            walkButton.text = "Başla"
            ((walkButton.background as RippleDrawable).getDrawable(0) as GradientDrawable).setColor(GREEN)
        }
    }

    // ---- Teknik -----------------------------------------------------------------------

    private fun onSample(bpm: Double, bootMs: Long) {
        lastBpm = bpm
        sampleTimes = SampleInterval.keepLast(sampleTimes, bootMs, MAX_SAMPLES)
        val text = "%.0f".format(bpm)
        val zone = Walk.zone(bpm)
        bpmView.text = text
        beat(sessionBpmView, text, zone.color)
        beat(walkBpmView, text, zone.color)
        walkZoneView.text = zone.label
        walkZoneView.setTextColor(zone.color)
        intervalView.text = SampleInterval.averageMs(sampleTimes)
            ?.let { "aralik ~$it ms (${sampleTimes.size} ornek)" }
            ?: "aralik: tek ornek"
    }

    private fun send() {
        val bpm = lastBpm
        if (bpm == null) {
            sendView.text = "Once bir olcum bekle"
            return
        }
        sendView.text = "Gonderiliyor…"
        scope.launch {
            sendView.text = sender.send(mapOf(WearMetrics.METRIC_HR to bpm))
                .fold({ "Telefona yazildi: %.0f bpm".format(bpm) }, { "Gonderilemedi: ${it.message}" })
        }
    }

    /**
     * Kendini guncelle. Karar OtaUpdater'da: sadece-yukselt, https, sha256 - hicbiri
     * burada tekrarlanmiyor, ekran yalnizca sonucu yaziyor.
     */
    private fun checkUpdate() {
        if (updating) return // ikinci dokunus ayni indirmeyi bastan baslatmasin
        updating = true
        otaView.text = "Guncelleme araniyor…"
        scope.launch {
            // Saatte ekran sonunce CPU/Wi-Fi uykuya gidip baglanti dusuyordu; indirme
            // boyunca ekran acik kalir, bitince bayrak kalkar.
            window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            try {
                otaView.text = "Wi-Fi isteniyor…"
                // Telefon bagliyken trafik Bluetooth vekilinden gider (yavas, kopuyor); Wi-Fi acikca istenir.
                WifiNetwork.use(this@MainActivity) { onWifi ->
                val via = if (onWifi) "Wi-Fi" else "telefon (yavaş)"
                when (val decision = withContext(Dispatchers.IO) { updater.check() }) {
                    is OtaManifest.Decision.UpToDate -> otaView.text = "Guncel"
                    is OtaManifest.Decision.Blocked -> otaView.text = "Guncelleme yok: ${decision.reason}"
                    is OtaManifest.Decision.Available -> {
                        val app = decision.app
                        otaView.text = "${app.versionName} indiriliyor ($via)…"
                        val result = withContext(Dispatchers.IO) {
                            updater.download(app) { pct ->
                                runOnUiThread { otaView.text = "${app.versionName} indiriliyor %$pct ($via)" }
                            }
                        }
                        otaView.text = result.fold(
                            { "Kurulum istemi acildi - onayla" },
                            { "Guncellenemedi: ${it.message} - tekrar dokun, kaldigi yerden surer" },
                        )
                    }
                }
                }
            } finally {
                window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                updating = false
            }
        }
    }

    // Wear OS 6'da (API 36) BODY_SENSORS yerini health.READ_HEART_RATE'e birakiyor.
    private fun heartRatePermission(): String =
        if (Build.VERSION.SDK_INT >= 36) HEALTH_READ_HEART_RATE else Manifest.permission.BODY_SENSORS

    private fun hasHeartRatePermission(): Boolean =
        ContextCompat.checkSelfPermission(this, heartRatePermission()) == PackageManager.PERMISSION_GRANTED

    private fun requestHeartRatePermission() {
        if (!hasHeartRatePermission()) requestPermissions(arrayOf(heartRatePermission()), 1)
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, results: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, results)
        if (hasHeartRatePermission()) onResume()
    }

    // ---- UI ---------------------------------------------------------------------------

    private fun buildUi(): FrameLayout {
        pages = ViewFlipper(this).apply {
            inAnimation = AlphaAnimation(0f, 1f).apply { duration = 250 }
            outAnimation = AlphaAnimation(1f, 0f).apply { duration = 150 }
        }
        pages.addView(page(top = 12, bottom = 6) { c ->
            shimmer(line(c, "Bugün", sizeSp = 20f, bold = true))
            line(c, LocalDate.now().format(DateTimeFormatter.ofPattern("EEEE d MMMM", TR)), sizeSp = 11f, color = GRAY)
            val r1 = row(c)
            circle(r1, "Seans", GREEN, 56) { libraryFromHome = false; show(PAGE_SEANS) }
            circle(r1, "Gün", BLUE, 56) { show(PAGE_GUN) }
            val r2 = row(c)
            circle(r2, "Hareket", VIOLET, 56) { libraryFromHome = true; show(PAGE_SEANS); openLibrary() }
            circle(r2, "Yürüyüş", ORANGE, 56) { show(PAGE_WALK) }
            circle(row(c), "⚙", DARK, 30) { openDrawer() }
        })
        pages.addView(sessionPage())
        pages.addView(page { c ->
            shimmer(line(c, "Gün", sizeSp = 20f, bold = true))
            summaryViews = List(4) { line(c, "", sizeSp = 16f) }
        })
        pages.addView(page { c ->
            walkZoneView = line(c, "nabız bekleniyor", sizeSp = 13f, color = GRAY)
            walkTimeView = line(c, "0:00", sizeSp = 34f, bold = true)
            walkBpmView = line(c, "—", sizeSp = 28f, bold = true)
            walkButton = circle(row(c), "Başla", GREEN, 70) { toggleWalk() }
            walkNoteView = line(c, "", sizeSp = 11f, color = GRAY)
        })

        scrim = View(this).apply {
            setBackgroundColor(0xB3000000.toInt())
            visibility = View.GONE
            setOnClickListener { closeDrawer() }
        }
        drawer = page(top = 16, bottom = 48) { c ->
            line(c, "Ayarlar", sizeSp = 15f, bold = true)
            bpmView = line(c, "—", sizeSp = 24f, bold = true)
            statusView = line(c, "baslatiliyor…", sizeSp = 11f, color = GRAY)
            intervalView = line(c, "aralik: —", sizeSp = 11f, color = GRAY)
            pill(c, "Telefona gönder", BLUE) { send() }
            sendView = line(c, "", sizeSp = 11f)
            pill(c, "Güncelle", GREEN) { checkUpdate() }
            otaView = line(c, "", sizeSp = 11f)
            line(c, versionLabel(), sizeSp = 10f, color = GRAY)
            line(c, "Figür: Écorché, BodyParts3D, Z-Anatomy · CC BY-SA 4.0", sizeSp = 9f, color = GRAY)
            pill(c, "Kapat", DARK) { closeDrawer() }
        }.apply {
            background = GradientDrawable().apply {
                setColor(0xFF1C1F24.toInt())
                cornerRadii = FloatArray(8) { i -> if (i < 4) dp(28).toFloat() else 0f }
            }
            visibility = View.GONE
        }

        return FrameLayout(this).apply {
            setBackgroundColor(Color.BLACK)
            addView(pages, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
            addView(scrim, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
            addView(drawer, FrameLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT, Gravity.BOTTOM))
        }
    }

    private fun sessionPage(): FrameLayout = FrameLayout(this).apply {
        val root = this
        figure = MuscleView(context).also { it.onTap = ::tapFigure }
        motion = MotionView(context).apply { setOnClickListener { setMode(Mode.MUSCLE) } }
        addView(figure, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
        addView(motion, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))

        fun column(gravityAt: Int, colors: IntArray) = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            background = GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, colors)
            root.addView(this, FrameLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT, gravityAt))
        }
        ring = SetRing(context)
        addView(ring, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))

        val card = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            setPadding(dp(30), 0, dp(30), dp(14))
            setBackgroundColor(0x99000000.toInt())
        }
        info = card
        setView = line(card, "", sizeSp = 15f, bold = true)
        exerciseView = line(card, "", sizeSp = 12f, color = CYAN, bold = true).apply { maxLines = 2; ellipsize = TextUtils.TruncateAt.END }
        val load = row(card)
        fun value(edits: Boolean) = line(load, "", sizeSp = 17f, bold = true).apply {
            layoutParams = LinearLayout.LayoutParams(WRAP_CONTENT, dp(40))
            setPadding(dp(8), 0, dp(8), 0)
            setOnClickListener { editReps = edits; showInfo(); renderSession() }
        }
        kgView = value(edits = false)
        repsView = value(edits = true)
        sessionBpmView = line(card, "", sizeSp = 14f, bold = true)
        noteView = line(card, "", sizeSp = 10f, color = LIGHT).apply { maxLines = 2; ellipsize = TextUtils.TruncateAt.END }
        card.setOnClickListener { hideInfo() }
        card.visibility = View.GONE
        addView(card, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))

        captionView = line(column(Gravity.BOTTOM, intArrayOf(0, 0xCC000000.toInt())), "", sizeSp = 13f, bold = true)
            .apply { setPadding(dp(40), dp(14), dp(40), dp(18)) }

        // Gorunen daire kucuk, dokunma alani buyuk.
        playButton = tappable(PLAY, 0x9937474F.toInt(), GradientDrawable.OVAL, 11f) { togglePlay() }.apply {
            background = InsetDrawable(background, dp(9))
            contentDescription = "Hareketi oynat ya da durdur"
        }
        addView(playButton, FrameLayout.LayoutParams(dp(44), dp(44), Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL))

        startCard = page(top = 44, bottom = 30) { c ->
            line(c, "Seans başlasın mı?", sizeSp = 15f, bold = true)
            pill(c, "Set bitti, başla", GREEN) { finishSet() }
            pill(c, "Yalnız bakıyorum", DARK) { show(PAGE_HOME) }
        }.apply {
            setBackgroundColor(0xE6000000.toInt())
            visibility = View.GONE
        }
        addView(startCard, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))

        list = page(top = 24, bottom = 40) {}.apply {
            // Dar sutun: yanlarda figur gorunur, dugmeler yuvarlak kenarda kesilmez.
            getChildAt(0).setPadding(dp(30), dp(20), dp(30), dp(36))
            setBackgroundColor(0xCC000000.toInt())
            visibility = View.GONE
        }
        addView(list, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
    }

    // ---- Gezinme: giris ekrani + alttan cekilen ayarlar ----------------------------------

    private fun show(index: Int) {
        pages.displayedChild = index
        startCard.visibility = View.GONE
        if (index == PAGE_HOME) popIn()
        if (index == PAGE_SEANS) figure.approach()
        if (index != PAGE_SEANS) { closeList(); motion.pause() }
        syncBack()
    }

    /** Giris dugmeleri sirayla buyuyerek gelir. */
    private fun popIn() {
        val home = (pages.getChildAt(PAGE_HOME) as ScrollView).getChildAt(0) as LinearLayout
        var i = 0
        for (r in 0 until home.childCount) {
            val rowView = home.getChildAt(r) as? LinearLayout ?: continue
            for (b in 0 until rowView.childCount) {
                rowView.getChildAt(b).apply {
                    scaleX = 0.5f; scaleY = 0.5f; alpha = 0f
                    animate().scaleX(1f).scaleY(1f).alpha(1f)
                        .setStartDelay(60L * i++).setDuration(320).setInterpolator(OvershootInterpolator()).start()
                }
            }
        }
    }

    private fun openDrawer() {
        if (drawerOpen) return
        drawerOpen = true
        scrim.alpha = 0f
        scrim.visibility = View.VISIBLE
        scrim.animate().alpha(1f).setDuration(200).start()
        drawer.visibility = View.VISIBLE
        drawer.post {
            drawer.translationY = drawer.height.toFloat()
            drawer.animate().translationY(0f).setDuration(260).setInterpolator(DecelerateInterpolator()).start()
        }
        syncBack()
    }

    private fun closeDrawer() {
        if (!drawerOpen) return
        drawerOpen = false
        scrim.animate().alpha(0f).setDuration(200).withEndAction { scrim.visibility = View.GONE }.start()
        drawer.animate().translationY(drawer.height.toFloat()).setDuration(220)
            .withEndAction { drawer.visibility = View.GONE }.start()
        syncBack()
    }

    /** Geri: once cekmece, sonra giris ekrani; giristeyken sistem uygulamayi kapatir. */
    private fun handleBack(): Boolean = when {
        drawerOpen -> { closeDrawer(); true }
        listOpen -> { listBack(); true }
        pages.displayedChild == PAGE_SEANS && mode == Mode.BODY && item != null -> { setMode(Mode.MUSCLE); true }
        pages.displayedChild == PAGE_SEANS && browse != null -> { openGroup(); true }
        pages.displayedChild == PAGE_SEANS && session?.done == false -> { backFinishesSet(); true }
        pages.displayedChild != PAGE_HOME -> { show(PAGE_HOME); true }
        else -> false
    }

    /** Seansta geri tusu seti bitirir. Parmak hareketinden gelen geri ve arka arkaya basis set saymaz. */
    private fun backFinishesSet() {
        val now = System.currentTimeMillis()
        if (now - lastTouchAt <= TOUCH_BACK_MS || now - lastSetAt <= DOUBLE_SET_MS) return
        // Gunun ilk geri tusu sorar: evde bakarken basilan tus set yazmasin. Ikincisi cikar.
        when {
            session?.doneSets != 0 -> finishSet()
            startCard.visibility == View.VISIBLE -> show(PAGE_HOME)
            else -> { hideInfo(); startCard.visibility = View.VISIBLE }
        }
    }

    // API 36 hedefinde onBackPressed cagrilmiyor (ongorulu geri); 33+ icin callback.
    private val backCallback by lazy { OnBackInvokedCallback { handleBack() } }
    private var backRegistered = false

    private fun syncBack() {
        if (Build.VERSION.SDK_INT < 33) return
        val want = drawerOpen || pages.displayedChild != PAGE_HOME
        if (want == backRegistered) return
        if (want) onBackInvokedDispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, backCallback)
        else onBackInvokedDispatcher.unregisterOnBackInvokedCallback(backCallback)
        backRegistered = want
    }

    // Yalniz API < 33 (Wear OS 3); 33+ backCallback ile gelir.
    @SuppressLint("GestureBackNavigation")
    @Deprecated("API < 33")
    override fun onBackPressed() {
        @Suppress("DEPRECATION")
        if (!handleBack()) super.onBackPressed()
    }

    // ---- Gorunum yardimcilari ---------------------------------------------------------

    private fun page(top: Int = 36, bottom: Int = 36, fill: (LinearLayout) -> Unit): ScrollView {
        val column = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            // Yuvarlak ekran kenarlari kirpiyor; genis ic bosluk metni gorunur tutuyor.
            setPadding(dp(18), dp(top), dp(18), dp(bottom))
        }
        fill(column)
        return ScrollView(this).apply {
            isVerticalScrollBarEnabled = false
            addView(column, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT))
        }
    }

    private fun row(parent: LinearLayout): LinearLayout = LinearLayout(this).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER
        parent.addView(this, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT).apply { topMargin = dp(6) })
    }

    /** Yuvarlak dugme: dolu daire + dokunma dalgasi + basinca kisa kuculme. */
    private fun circle(parent: LinearLayout, label: String, color: Int, sizeDp: Int, onClick: () -> Unit): TextView =
        tappable(label, color, GradientDrawable.OVAL, if (label.length == 1) 18f else 12f, onClick).also {
            parent.addView(it, LinearLayout.LayoutParams(dp(sizeDp), dp(sizeDp)).apply { setMargins(dp(5), 0, dp(5), 0) })
        }

    private fun pill(parent: LinearLayout, label: String, color: Int, onClick: () -> Unit): TextView =
        tappable(label, color, GradientDrawable.RECTANGLE, 13f, onClick).also {
            parent.addView(it, LinearLayout.LayoutParams(MATCH_PARENT, dp(40)).apply { setMargins(dp(10), dp(6), dp(10), 0) })
        }

    private fun tappable(label: String, color: Int, shape: Int, sizeSp: Float, onClick: () -> Unit): TextView =
        TextView(this).apply {
            text = label
            gravity = Gravity.CENTER
            setTextColor(Color.WHITE)
            typeface = Typeface.DEFAULT_BOLD
            setTextSize(TypedValue.COMPLEX_UNIT_SP, sizeSp)
            val fill = GradientDrawable().apply {
                this.shape = shape
                setColor(color)
                if (shape == GradientDrawable.RECTANGLE) cornerRadius = dp(20).toFloat()
            }
            background = RippleDrawable(ColorStateList.valueOf(0x55FFFFFF), fill, null)
            isClickable = true
            setOnClickListener {
                if (!isEnabled) return@setOnClickListener
                animate().scaleX(0.9f).scaleY(0.9f).setDuration(70)
                    .withEndAction { animate().scaleX(1f).scaleY(1f).setDuration(110).start() }.start()
                onClick()
            }
        }

    private fun line(
        parent: LinearLayout,
        initial: String,
        sizeSp: Float = 13f,
        color: Int = Color.WHITE,
        bold: Boolean = false,
    ): TextView = TextView(this).apply {
        text = initial
        setTextColor(color)
        gravity = Gravity.CENTER
        setTextSize(TypedValue.COMPLEX_UNIT_SP, sizeSp)
        if (bold) typeface = Typeface.DEFAULT_BOLD
        parent.addView(this, LinearLayout.LayoutParams(MATCH_PARENT, WRAP_CONTENT))
    }

    /** Metnin uzerinde akan renk gecisi. */
    private fun shimmer(view: TextView) {
        view.post {
            val w = view.width.toFloat().coerceAtLeast(1f)
            val shader = LinearGradient(0f, 0f, w, 0f, intArrayOf(CYAN, MAGENTA, YELLOW, CYAN), null, Shader.TileMode.MIRROR)
            view.paint.shader = shader
            val m = Matrix()
            animators += ValueAnimator.ofFloat(0f, 2 * w).apply {
                duration = 3200
                repeatCount = ValueAnimator.INFINITE
                interpolator = LinearInterpolator()
                addUpdateListener { m.setTranslate(it.animatedValue as Float, 0f); shader.setLocalMatrix(m); view.invalidate() }
                start()
            }
        }
    }

    /** Nabiz rakami her ornekte kisa atar, rengi bolgeyi soyler. */
    private fun beat(view: TextView, text: String, color: Int) {
        view.text = text
        view.setTextColor(color)
        if (!view.isShown) return
        view.animate().scaleX(1.15f).scaleY(1.15f).setDuration(110)
            .withEndAction { view.animate().scaleX(1f).scaleY(1f).setDuration(220).start() }.start()
    }

    private fun dp(v: Int): Int = (v * resources.displayMetrics.density).toInt()

    private fun versionLabel(): String = runCatching {
        val info = packageManager.getPackageInfo(packageName, 0)
        "surum ${info.versionName} (${info.longVersionCode})"
    }.getOrElse { "surum okunamadi" }

    private companion object {
        /** Ekrandaki aralik icin son birkac ornek yeter. */
        const val MAX_SAMPLES = 8
        const val FLING_PX = 80f
        const val STOP_CONFIRM_MS = 3000L
        /** Yarim bezel turu (12 tik) hareketi bastan sona goturur. */
        const val DETENTS_PER_REP = 12f
        /** Bezelin bir tiki figuru bu kadar cevirir. */
        const val SPIN_DEGREES = 15f
        const val INFO_MS = 7000L
        const val NEXT_MS = 3000L
        const val TOUCH_BACK_MS = 500L
        const val DOUBLE_SET_MS = 5000L
        const val PLAY = "\u25B6\uFE0E"
        const val PAUSE = "\u275A\u275A"
        const val PAGE_HOME = 0
        const val PAGE_SEANS = 1
        const val PAGE_GUN = 2
        const val PAGE_WALK = 3
        val TR: Locale = Locale.forLanguageTag("tr")
        const val GREEN = 0xFF2E7D32.toInt()
        const val BLUE = 0xFF1565C0.toInt()
        const val ORANGE = 0xFFE65100.toInt()
        const val VIOLET = 0xFF6A1B9A.toInt()
        const val RED = 0xFFC62828.toInt()
        const val DARK = 0xFF37474F.toInt()
        const val LIGHT = 0xFFCFD8DC.toInt()
        const val SEGMENT = 0xFF20272B.toInt()
        /** Beyaz yazi hepsinde okunur (en az 5:1). */
        val GROUP_COLOURS = intArrayOf(RED, BLUE, 0xFFC2410C.toInt(), VIOLET, GREEN, 0xFF00695C.toInt(), DARK)
        const val LIST_NOW = 0xFF1565C0.toInt()
        const val LIST_DONE = 0xFF8E1F28.toInt()
        // Telefondaki varsayilan kas renkleri (lib/muscleColors.ts).
        const val NEON_RED = 0xFFFF2D3F.toInt()
        const val NEON_ORANGE = 0xFFFF8A00.toInt()
        const val NEON_GREEN = 0xFF2BFF4E.toInt()
        const val NEON_BLUE = 0xFF1EA7FF.toInt()
        const val GRAY = 0xFF9E9E9E.toInt()
        const val CYAN = 0xFF4DD0E1.toInt()
        const val MAGENTA = 0xFFF06292.toInt()
        const val YELLOW = 0xFFFFD54F.toInt()
        const val HEALTH_READ_HEART_RATE = "android.permission.health.READ_HEART_RATE"
    }
}
