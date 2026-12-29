import type { Workout } from './db'
import { find } from './exercises'
import type { PlanExercise } from './workoutPlan'

/** Kas adi (katalogdaki upstream ad) -> 0..1 parlaklik. Listede olmayan kas sonuktur. */
export type Heat = Record<string, number>

/** Yardimci kas yarim set sayilir; ana kas kadar yorulmuyor ama bos da degil. */
const ASSIST = 0.5
/** Plan yoksa bir kasin o gun "tam" sayildigi set. */
const FULL_SETS = 3
/** Dokunulan kas en az bu kadar yanar: tek set de gorunsun. */
const FLOOR = 0.5
/** Planda olup henuz calismamis kas: sonuk iz, "bugun burasi var" der. */
const HINT = 0.14

/** Seti olmayan eski kayitlar yalniz kas grubu tasir (saat Ingilizce, uygulama Turkce yazar). */
const GROUP_MUSCLES: Record<string, string[]> = {
  legs: ['quadriceps', 'hamstrings', 'glutes'],
  bacak: ['quadriceps', 'hamstrings', 'glutes'],
  chest: ['chest'],
  göğüs: ['chest'],
  back: ['lats', 'middle back'],
  sırt: ['lats', 'middle back'],
  shoulders: ['shoulders'],
  omuz: ['shoulders'],
  arms: ['biceps', 'triceps'],
  kol: ['biceps', 'triceps'],
  core: ['abdominals'],
  karın: ['abdominals'],
}

/** Buyuk kaslar: bir hafta hic calismadiysa soylemeye deger. */
const TRACKED: [string, string][] = [
  ['chest', 'göğüs'],
  ['lats', 'sırt'],
  ['shoulders', 'omuz'],
  ['biceps', 'ön kol'],
  ['triceps', 'arka kol'],
  ['abdominals', 'karın'],
  ['quadriceps', 'ön bacak'],
  ['hamstrings', 'arka bacak'],
  ['glutes', 'kalça'],
]

function addLoad(load: Heat, exerciseId: string, sets: number): void {
  const ex = find(exerciseId)
  if (ex === null) return
  for (const m of ex.primary) load[m] = (load[m] ?? 0) + sets
  for (const m of ex.secondary) load[m] = (load[m] ?? 0) + sets * ASSIST
}

/** Yapilan setlerin kas yuku. Onay bekleyen saat seansi sayilmaz. */
export function muscleLoad(workouts: Workout[]): Heat {
  const load: Heat = {}
  for (const w of workouts) {
    if (w.needs_review || w.type === 'rest') continue
    if (w.sets?.length) for (const s of w.sets) addLoad(load, s.exercise_id, 1)
    else for (const g of w.muscle_groups) for (const m of GROUP_MUSCLES[g] ?? []) load[m] = (load[m] ?? 0) + FULL_SETS
  }
  return load
}

/**
 * Plan verilirse kas, o gunun planli yuku bitince tam yanar; siradaki kaslar iz birakir.
 * `full`: plansiz tam yuk - tek gun icin 3 set, haftalik gorunumde haftalik hedef.
 */
export function muscleHeat(workouts: Workout[], plan: PlanExercise[] = [], full = FULL_SETS): Heat {
  const target: Heat = {}
  for (const p of plan) addLoad(target, p.id, p.sets ?? FULL_SETS)
  const heat: Heat = Object.fromEntries(Object.keys(target).map((m) => [m, HINT]))
  for (const [m, load] of Object.entries(muscleLoad(workouts))) {
    heat[m] = Math.min(1, Math.max(FLOOR, load / (target[m] ?? full)))
  }
  return heat
}

/** Yuku bir seti bulmayan buyuk kaslar (Turkce ad). Yardimci calisma da sayilir. */
export function missedMuscles(workouts: Workout[]): string[] {
  const load = muscleLoad(workouts)
  return TRACKED.filter(([id]) => (load[id] ?? 0) < 1).map(([, label]) => label)
}

/** Gunun set ilerlemesi. Plan disi hareketin seti plani doldurmaz. */
export function setProgress(workouts: Workout[], plan: PlanExercise[]): { done: number; total: number } {
  const counts = new Map<string, number>()
  for (const w of workouts) {
    if (w.needs_review) continue
    for (const s of w.sets ?? []) counts.set(s.exercise_id, (counts.get(s.exercise_id) ?? 0) + 1)
  }
  let done = 0
  let total = 0
  for (const p of plan) {
    const want = p.sets ?? FULL_SETS
    total += want
    done += Math.min(want, counts.get(p.id) ?? 0)
  }
  return { done, total }
}
