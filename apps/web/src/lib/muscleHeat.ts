import type { Workout } from './db'
import { type Exercise, find } from './exercises'
import type { PlanExercise } from './workoutPlan'

/** `work`: hareketin ana kasi. `assist`: yalniz yardim eden kas - calismis sayilmaz, ayri renkte durur. */
export type Role = 'work' | 'assist'

export interface MuscleState {
  /** `load`: calismaz ama yuk biner, korunacak yer (yalniz hareket kartinda). */
  role: Role | 'load'
  /** 0..1: o rolde yapilan set / beklenen set. 0 = planda var, sirasi gelmedi. */
  done: number
}

/** Figurde ve anahtarda ayri renk alan durumlar; `due` = calismasi gereken. */
export type Tone = Role | 'due' | 'load'

export const toneOf = ({ role, done }: MuscleState): Tone => (role === 'work' && done === 0 ? 'due' : role)

/** Kas adi (katalogdaki upstream ad) -> durumu. Listede olmayan kas sonuktur. */
export type Heat = Record<string, MuscleState>

/** Plan yoksa bir kasin o gun "tam" sayildigi set. */
export const FULL_SETS = 3

/** Ekrandaki sira: yukaridan asagi. */
const NAMES: Record<string, string> = {
  neck: 'boyun',
  traps: 'trapez',
  shoulders: 'omuz',
  chest: 'göğüs',
  lats: 'kanat',
  'middle back': 'orta sırt',
  'lower back': 'bel',
  biceps: 'ön kol',
  triceps: 'arka kol',
  forearms: 'bilek',
  abdominals: 'karın',
  glutes: 'kalça',
  abductors: 'dış kalça',
  adductors: 'iç bacak',
  'hip flexors': 'kalça bükücü',
  quadriceps: 'ön bacak',
  hamstrings: 'arka bacak',
  calves: 'baldır',
}

export const MUSCLES = ['göğüs', 'sırt', 'bacak', 'omuz', 'kol', 'karın'] as const
export type Muscle = (typeof MUSCLES)[number]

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

/** Haftada bir dogrudan calismasi beklenen buyuk kaslar. */
const TRACKED = ['shoulders', 'chest', 'lats', 'biceps', 'triceps', 'abdominals', 'quadriceps', 'hamstrings']

type Load = Record<Role, Record<string, number>>

function addLoad(load: Load, exerciseId: string, sets: number): void {
  const ex = find(exerciseId)
  if (ex === null) return
  for (const m of ex.primary) load.work[m] = (load.work[m] ?? 0) + sets
  for (const m of ex.secondary) load.assist[m] = (load.assist[m] ?? 0) + sets
}

/** Yapilan setler, role gore ayri. Onay bekleyen saat seansi sayilmaz. */
function doneLoad(workouts: Workout[]): Load {
  const load: Load = { work: {}, assist: {} }
  for (const w of workouts) {
    if (w.needs_review || w.type === 'rest') continue
    if (w.sets?.length) for (const s of w.sets) addLoad(load, s.exercise_id, 1)
    else for (const g of w.muscle_groups) for (const m of GROUP_MUSCLES[g] ?? []) load.work[m] = (load.work[m] ?? 0) + FULL_SETS
  }
  return load
}

/**
 * Gunun kas haritasi: yapilan + planlanan. Ana kas olmak yardimciligi ezer; planda ana kas olup
 * simdilik yalniz yardim etmis kas "sirada" kalir, calismis gorunmez.
 * `full`: plansiz tam yuk - tek gun icin 3 set, haftalik gorunumde haftalik hedef.
 */
export function muscleHeat(workouts: Workout[], plan: PlanExercise[] = [], full = FULL_SETS): Heat {
  const target: Load = { work: {}, assist: {} }
  for (const p of plan) addLoad(target, p.id, p.sets ?? FULL_SETS)
  const load = doneLoad(workouts)
  const heat: Heat = {}
  for (const role of ['assist', 'work'] as const) {
    for (const m of Object.keys({ ...target[role], ...load[role] })) {
      heat[m] = { role, done: Math.min(1, (load[role][m] ?? 0) / (target[role][m] ?? full)) }
    }
  }
  return heat
}

/** Salonsuz gunun figuru: haftanin yuku + sirasi gelen buyuk kaslar. */
export function weekHeat(workouts: Workout[], full: number): Heat {
  const heat = muscleHeat(workouts, [], full)
  if (hasTraining(workouts)) for (const m of missed(workouts)) heat[m] = { role: 'work', done: 0 }
  return heat
}

/** Tek hareketin kaslari: ana kas, etkilenenler ve yuk binen yer, tam parlak. */
export function exerciseHeat(ex: Exercise): Heat {
  const state = (role: MuscleState['role']) => (m: string) => [m, { role, done: 1 }] as const
  return Object.fromEntries([
    ...ex.load.filter((m) => m in NAMES).map(state('load')),
    ...ex.secondary.map(state('assist')),
    ...ex.primary.map(state('work')),
  ])
}

/** Secilen bolgelerin kaslari, tam parlak. */
export function groupHeat(groups: string[]): Heat {
  return Object.fromEntries(groups.flatMap((g) => GROUP_MUSCLES[g] ?? []).map((m) => [m, { role: 'work', done: 1 }]))
}

/** O renkteki kaslarin Turkce adlari, yukaridan asagi. */
export function muscleNames(heat: Heat, tone: Tone): string[] {
  return Object.keys(NAMES).filter((m) => heat[m] && toneOf(heat[m]) === tone).map((m) => NAMES[m]!)
}

/** Kasin Turkce adi, basligin ilk harfi buyuk. */
export function muscleTitle(muscle: string): string {
  const name = NAMES[muscle] ?? muscle
  return name.charAt(0).toLocaleUpperCase('tr') + name.slice(1)
}

export function hasTraining(workouts: Workout[]): boolean {
  return Object.keys(doneLoad(workouts).work).length > 0
}

function missed(workouts: Workout[]): string[] {
  const { work } = doneLoad(workouts)
  return TRACKED.filter((m) => !work[m])
}

/** Ana kas olarak hic calismamis buyuk kaslar (Turkce ad). */
export function missedMuscles(workouts: Workout[]): string[] {
  return missed(workouts).map((m) => NAMES[m]!)
}

/** Hareket -> yapilan set. */
export function setCounts(workouts: Workout[]): Map<string, number> {
  const counts = new Map<string, number>()
  for (const w of workouts) {
    if (w.needs_review) continue
    for (const s of w.sets ?? []) counts.set(s.exercise_id, (counts.get(s.exercise_id) ?? 0) + 1)
  }
  return counts
}

/** Gunun set ilerlemesi. Plan disi hareketin seti plani doldurmaz. */
export function setProgress(workouts: Workout[], plan: PlanExercise[]): { done: number; total: number } {
  const counts = setCounts(workouts)
  let done = 0
  let total = 0
  for (const p of plan) {
    const want = p.sets ?? FULL_SETS
    total += want
    done += Math.min(want, counts.get(p.id) ?? 0)
  }
  return { done, total }
}
