import type { ExerciseSet, Workout } from './db'
import { find, regionsFor } from './exercises'
import type { PlanExercise } from './workoutPlan'

/**
 * Salonda set kaydi: "gecen seferki gibi" tek dokunus (docs/PLAN-GERCEKCI.md P0.1).
 *
 * Uc direnc seansinda sets_total hep bos kaldi - tek toplam alanli form salonda
 * doldurulmuyor. Burada her set son seansin agirlik x tekrariyla hazir gelir;
 * kullanici yalniz yaptigini isaretler, sapma varsa +/- ile duzeltir. Saf katman:
 * ekran ve depo UI tarafinda.
 */

/**
 * Ekrandaki bir set. done_at null = henuz yapilmadi, sunucuya gitmez.
 * `warmup` satirlari yalniz ekranda: calisma setine sayilmaz, "gecen sefer"i kirletmez.
 */
export type LogRow = ExerciseSet & { warmup?: true }

const DEFAULT_SETS = 3
const WEIGHT_STEP = 2.5

/** Rampa (GUNLUK-2026-09-21 S5): calisma agirliginin yuzdesi x tekrar. Bacakta 2, ust govdede 1. */
const RAMP: Record<number, [number, number][]> = {
  1: [[0.6, 8]],
  2: [[0.5, 8], [0.75, 5]],
}

const roundStep = (kg: number): number => Math.round(kg / WEIGHT_STEP) * WEIGHT_STEP

/** Hareketin `before` gununden onceki en son seanstaki setleri, set_no sirasiyla. */
function lastSets(workouts: Workout[], exerciseId: string, before: string): ExerciseSet[] {
  let best: { date: string; sets: ExerciseSet[] } | null = null
  for (const w of workouts) {
    if (w.date >= before) continue
    const sets = (w.sets ?? []).filter((s) => s.exercise_id === exerciseId)
    if (sets.length > 0 && (best === null || w.date > best.date)) best = { date: w.date, sets }
  }
  return (best?.sets ?? []).slice().sort((a, b) => a.set_no - b.set_no)
}

export function prefill(
  plan: PlanExercise[],
  workouts: Workout[],
  date: string,
  newId: () => string,
): LogRow[] {
  return plan.flatMap((ex) => {
    const last = lastSets(workouts, ex.id, date)
    const work = last[0]?.weight_kg ?? null
    const ramp: LogRow[] = (RAMP[ex.warmup ?? 0] ?? []).map(([pct, reps], i) => ({
      id: newId(),
      exercise_id: ex.id,
      set_no: i + 1,
      weight_kg: work === null ? null : roundStep(work * pct),
      reps,
      done_at: null,
      warmup: true,
    }))
    return [...ramp, ...Array.from({ length: ex.sets ?? DEFAULT_SETS }, (_, i) => {
      // Gecen sefer daha az set yapildiysa fazlasi son setin degerini alir.
      const ref = last[i] ?? last[last.length - 1]
      return {
        id: newId(),
        exercise_id: ex.id,
        set_no: i + 1,
        weight_kg: ref?.weight_kg ?? null,
        reps: ref?.reps ?? ex.reps ?? null,
        done_at: null,
      }
    })]
  })
}

/** `from`un yapilmamis satirlari yerine `entry`nin satirlari gelir; isaretli setler durur. */
export function swapRows(
  rows: LogRow[],
  from: string,
  entry: PlanExercise,
  workouts: Workout[],
  date: string,
  newId: () => string,
): LogRow[] {
  const last = rows.findLastIndex((r) => r.exercise_id === from)
  // Calisma seti yapilmadiysa isaretli rampa da gider: tek basina kalan rampa hareket gibi gorunuyordu.
  const started = rows.some((r) => r.exercise_id === from && r.done_at !== null && !r.warmup)
  const open = (r: LogRow): boolean => r.exercise_id === from && (r.done_at === null || (!started && r.warmup === true))
  return [
    ...rows.slice(0, last + 1).filter((r) => !open(r)),
    ...prefill([entry], workouts, date, newId),
    ...rows.slice(last + 1),
  ]
}

/** Yazilan agirlik hareketin sonraki bos setlerine de gecer. */
export function typeWeight(rows: LogRow[], at: number, kg: number | null): LogRow[] {
  const row = rows[at]!
  return rows.map((r, i) => {
    const empty = i > at && r.exercise_id === row.exercise_id && !row.warmup && !r.warmup && r.done_at === null && r.weight_kg === null
    return i === at || empty ? { ...r, weight_kg: kg } : r
  })
}

export function bump(row: LogRow, field: 'weight_kg' | 'reps', dir: 1 | -1): LogRow {
  const step = field === 'weight_kg' ? WEIGHT_STEP : 1
  return { ...row, [field]: Math.max(0, (row[field] ?? 0) + dir * step) }
}

/** Katalog bolgesi -> BodyPicker grubu (metrics.setsByMuscle bu adlari sayar). */
const GROUP: Record<string, string> = {
  gogus: 'göğüs',
  sirt: 'sırt',
  bel: 'sırt',
  omuz: 'omuz',
  kol: 'kol',
  onkol: 'kol',
  karin: 'karın',
  onBacak: 'bacak',
  arkaBacak: 'bacak',
  kalca: 'bacak',
  baldir: 'bacak',
}

export function musclesFor(exerciseIds: string[]): string[] {
  const groups = new Set<string>()
  for (const id of exerciseIds) {
    const ex = find(id)
    if (ex === null) continue
    for (const region of regionsFor(ex).primary) {
      const group = GROUP[region]
      if (group !== undefined) groups.add(group)
    }
  }
  return [...groups]
}

/**
 * Yapilan setlerden seans kaydi. `base` saatin ayni gun buldugu direnc seansiysa
 * onun id/sure/notu korunur - ayni antrenman iki satir olmasin.
 */
export function buildWorkout(id: string, date: string, rows: LogRow[], base: Workout | undefined): Workout {
  const done = rows
    .filter((r) => r.done_at !== null && !r.warmup)
    .map(({ warmup: _warmup, ...set }) => set)
  return {
    ...base,
    id,
    date,
    type: 'resistance',
    sets: done,
    sets_total: done.length,
    reps_total: done.reduce((sum, r) => sum + (r.reps ?? 0), 0),
    muscle_groups: musclesFor([...new Set(done.map((r) => r.exercise_id))]),
    needs_review: false,
  }
}

/**
 * Sunucuda (sohbetten ya da baska cihazdan) setleri olan seansi ekrana acar: kayitli
 * setler kendi id'leriyle gelir, plandaki ama hic kaydedilmemis hareketler prefill olur.
 * Yeni id uretilseydi isaretleme ayni seti ikinci kez yazardi (POST set id ile upsert).
 */
export function fromServer(
  plan: PlanExercise[],
  saved: ExerciseSet[],
  workouts: Workout[],
  date: string,
  newId: () => string,
): LogRow[] {
  const done = new Set(saved.map((s) => s.exercise_id))
  const order = (id: string) => {
    const i = plan.findIndex((p) => p.id === id)
    return i === -1 ? plan.length : i
  }
  // Sunucuda kayitli set yapilmis sayilir (sohbetten yazilanlarda done_at bos olabiliyor,
  // 25 Eyl). Isaretsiz gorunse, tek bir isaret seansi o setle yeniden yazar ve POST tam
  // liste oldugu icin digerleri silinirdi.
  const kept = saved
    .map((s) => (s.done_at ? s : { ...s, done_at: `${date}T12:00:00.000Z` }))
    .sort((a, b) => order(a.exercise_id) - order(b.exercise_id) || a.set_no - b.set_no)
  const missing = plan.filter((p) => !done.has(p.id))
  return [...kept, ...prefill(missing, workouts, date, newId)]
}
