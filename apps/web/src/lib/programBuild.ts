import { daysBetween } from './date'
import { find } from './exercises'
import type { Goal } from './profile'
import type { PlanDay, PlanExercise } from './workoutPlan'

/**
 * Birkac cevaptan haftalik program. Saf: ayni cevap hep ayni programi verir; yapay zeka da
 * programi degil cevaplari degistirir, boylece sonuc her zaman buradaki sinirlardan gecer.
 */

export type Level = 'new' | 'some' | 'steady'
export type Sore = 'bel' | 'diz' | 'omuz'
export const MINUTES = [30, 45, 60] as const
export const WEEKS = [4, 5, 6, 7, 8] as const

export interface Answers {
  goal: Goal
  level: Level
  /** Spor yapilacak gunler, 0 = pazar. */
  weekdays: number[]
  weeks: number
  minutes: number
  sore: Sore[]
  /** Kisinin istemedigi hareketler. */
  skip: string[]
  /** Hareket -> yerine gecen hareket. */
  swap: Record<string, string>
  /** Hareket basina set farki. */
  more: number
}

export const START: Answers = {
  goal: 'maintain', level: 'new', weekdays: [1, 3, 5], weeks: 6, minutes: 45, sore: [], skip: [], swap: {}, more: 0,
}

/** Bolge basina hareketler, tercih sirasiyla. Haftada ikinci kez gelen bolge siradakini alir. */
const SLOTS = {
  quad: ['Leg_Press', 'Leg_Extensions', 'Hack_Squat', 'Goblet_Squat'],
  ham: ['Seated_Leg_Curl', 'Lying_Leg_Curls'],
  hip: ['Thigh_Abductor', 'Thigh_Adductor'],
  calf: ['Seated_Calf_Raise', 'Calf_Press_On_The_Leg_Press_Machine'],
  chest: ['Machine_Bench_Press', 'Dumbbell_Bench_Press', 'Smith_Machine_Bench_Press'],
  chestUp: ['Leverage_Incline_Chest_Press', 'Incline_Dumbbell_Press'],
  fly: ['Butterfly', 'Cable_Crossover'],
  pull: ['Wide-Grip_Lat_Pulldown', 'Close-Grip_Front_Lat_Pulldown', 'Underhand_Cable_Pulldowns'],
  row: ['Leverage_Iso_Row', 'Leverage_Iso_Row_Wide', 'Seated_Cable_Rows'],
  press: ['Leverage_Shoulder_Press', 'Arnold_Dumbbell_Press'],
  side: ['Side_Lateral_Raise'],
  rear: ['Reverse_Flyes', 'Face_Pull'],
  biceps: ['Hammer_Curls', 'Machine_Bicep_Curl', 'Machine_Preacher_Curls'],
  triceps: ['Triceps_Pushdown', 'Cable_Rope_Overhead_Triceps_Extension', 'Machine_Triceps_Extension'],
  core: ['Dead_Bug', 'Pallof_Press', 'Plank'],
} as const
type Slot = keyof typeof SLOTS
/** Isinma seti isteyen buyuk hareketler. */
const BIG: Slot[] = ['quad', 'chest', 'chestUp', 'pull', 'row', 'press']

/** Agrili bolgeyi zorlayan hareketler hic onerilmez. */
const STRAINS: Record<Sore, string[]> = {
  bel: ['Leg_Press', 'Hack_Squat', 'Goblet_Squat', 'Seated_Cable_Rows', 'Reverse_Flyes'],
  diz: ['Leg_Extensions', 'Hack_Squat', 'Goblet_Squat'],
  omuz: [
    'Leverage_Shoulder_Press', 'Arnold_Dumbbell_Press', 'Side_Lateral_Raise', 'Wide-Grip_Lat_Pulldown', 'Dumbbell_Bench_Press',
    'Incline_Dumbbell_Press', 'Smith_Machine_Bench_Press', 'Cable_Crossover',
  ],
}

type Template = { label: string; groups: string[]; slots: Slot[] }
const ALL = ['göğüs', 'sırt', 'bacak', 'omuz', 'kol', 'karın']
const T = {
  a: { label: 'Tüm vücut 1', groups: ALL, slots: ['quad', 'chest', 'pull', 'ham', 'press', 'core', 'triceps', 'biceps'] },
  b: { label: 'Tüm vücut 2', groups: ALL, slots: ['quad', 'chestUp', 'row', 'hip', 'rear', 'core', 'biceps', 'side'] },
  c: { label: 'Tüm vücut 3', groups: ALL, slots: ['ham', 'fly', 'pull', 'quad', 'press', 'triceps', 'biceps', 'calf'] },
  upper: { label: 'Üst vücut', groups: ['göğüs', 'sırt', 'omuz', 'kol'], slots: ['chest', 'row', 'press', 'pull', 'biceps', 'triceps', 'side', 'rear'] },
  lower: { label: 'Alt vücut', groups: ['bacak', 'karın'], slots: ['quad', 'ham', 'hip', 'core', 'calf', 'quad'] },
  push: { label: 'İtiş', groups: ['göğüs', 'omuz', 'kol'], slots: ['chest', 'press', 'chestUp', 'triceps', 'side', 'fly'] },
  draw: { label: 'Çekiş', groups: ['sırt', 'omuz', 'kol'], slots: ['pull', 'row', 'rear', 'biceps', 'core', 'pull'] },
} satisfies Record<string, Template>
const WEEK: Template[][] = [
  [], [T.a], [T.a, T.b], [T.a, T.b, T.c], [T.upper, T.lower, T.upper, T.lower],
  [T.upper, T.lower, T.push, T.draw, T.lower], [T.push, T.draw, T.lower, T.push, T.draw, T.lower],
]
/** Haftada en cok bu kadar agirlik gunu; secilen diger gunler yuruyustur. */
const MOST_LIFTS: Record<Level, number> = { new: 3, some: 5, steady: 6 }

/** Pazartesi basta. */
export const byWeek = (days: number[]): number[] => [...days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7))

const near = (n: unknown, list: readonly number[], other: number): number =>
  typeof n === 'number' && Number.isFinite(n) ? list.reduce((best, x) => (Math.abs(x - n) < Math.abs(best - n) ? x : best)) : other

/** Onerilebilir hareket: katalogda var, "onerilmez" isareti yok. */
const usable = (id: unknown): id is string => { const ex = typeof id === 'string' ? find(id) : null; return ex !== null && !ex.avoid }

/** Disaridan gelen degisikligi (yapay zeka, eski kayit) sinirlara oturtur; anlasilmayan alan eski degerinde kalir. */
export function merge(now: Answers, change: Partial<Record<keyof Answers, unknown>>): Answers {
  const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
  const days = byWeek([...new Set(list(change.weekdays))].filter((d): d is number => Number.isInteger(d) && (d as number) >= 0 && (d as number) < 7))
  const swap = Object.entries((change.swap ?? {}) as Record<string, unknown>).filter((e): e is [string, string] => usable(e[1]) && find(e[0]) !== null && e[0] !== e[1])
  return {
    goal: (['cut', 'maintain', 'gain'] as const).find((g) => g === change.goal) ?? now.goal,
    level: (['new', 'some', 'steady'] as const).find((l) => l === change.level) ?? now.level,
    weekdays: days.length > 0 ? days : now.weekdays,
    weeks: near(change.weeks, WEEKS, now.weeks),
    minutes: near(change.minutes, MINUTES, now.minutes),
    sore: Array.isArray(change.sore) ? (['bel', 'diz', 'omuz'] as const).filter((s) => list(change.sore).includes(s)) : now.sore,
    skip: Array.isArray(change.skip) ? [...new Set(change.skip.filter((id): id is string => typeof id === 'string' && find(id) !== null))] : now.skip,
    swap: { ...now.swap, ...Object.fromEntries(swap) },
    more: near(change.more, [-1, 0, 1], now.more),
  }
}

/** Gunlerden `count` tanesi, aralari olabildigince esit: kaslar iki agirlik gunu arasinda dinlenir. */
function spread(days: number[], count: number): number[] {
  let best: { days: number[]; cost: number } | null = null
  for (let mask = 0; mask < 1 << days.length; mask++) {
    const some = days.filter((_, i) => mask & (1 << i))
    if (some.length !== count) continue
    const cost = some.reduce((sum, d, i) => sum + ((some[(i + 1) % count]! - d + 7) % 7 || 7) ** 2, 0)
    if (best === null || cost < best.cost) best = { days: some, cost }
  }
  return best?.days ?? []
}

/** Yedi gunun tamami. */
export function buildWeek(a: Answers): PlanDay[] {
  const training = byWeek(a.weekdays)
  const lifts = Math.min(training.length, MOST_LIFTS[a.level])
  const liftDays = spread(training, lifts)
  const sets = Math.max(1, (a.level === 'new' ? 2 : 3) + a.more)
  // Genel isinma ~8 dk; bir set dinlenmesiyle ~2,5 dk, harekete gecis ~1 dk.
  const count = Math.max(3, Math.round((a.minutes - 8) / (sets * 2.5 + 1)))
  const banned = new Set([...a.skip, ...a.sore.flatMap((s) => STRAINS[s])])
  const turn: Partial<Record<Slot, number>> = {}

  return byWeek([0, 1, 2, 3, 4, 5, 6]).map((weekday): PlanDay => {
    const template = WEEK[lifts]![liftDays.indexOf(weekday)]
    if (template === undefined) {
      const label = training.includes(weekday) ? 'Yürüyüş 30–40 dk' : a.goal === 'cut' ? 'Hafif yürüyüş 20 dk' : 'Dinlenme'
      return { weekday, day_type: 'rest', system: null, label, exercises: [] }
    }
    const exercises: PlanExercise[] = []
    for (const slot of template.slots) {
      if (exercises.length === count) break
      const open = SLOTS[slot].filter((id) => !banned.has(id))
      const nth = turn[slot] ?? 0
      turn[slot] = nth + 1
      const own = open[nth % Math.max(1, open.length)]
      if (own === undefined) continue
      const other = a.swap[own]
      const id = other !== undefined && !banned.has(other) ? other : own
      if (exercises.some((e) => e.id === id)) continue
      // Plank sureyle tutulur, tekrar hedefi yok.
      exercises.push({ id, sets, warmup: BIG.includes(slot) ? 1 : 0, ...(id !== 'Plank' && { reps: a.goal === 'gain' ? 10 : 12 }) })
    }
    return { weekday, day_type: 'lift', system: 'store', label: template.label, exercises }
  })
}

export const groupsOf = (a: Answers): Record<number, string[]> =>
  Object.fromEntries(buildWeek(a).map((d) => [d.weekday, Object.values(T).find((t) => t.label === d.label)?.groups ?? []]))

export interface ProgramState { answers: Answers; /** Programin ilk gunu. */ start: string }

/** Kacinci hafta (1'den); program bittiyse null. */
export function weekOf({ answers, start }: ProgramState, date: string): number | null {
  const week = Math.floor(Math.max(0, daysBetween(start, date)) / 7) + 1
  return week > answers.weeks ? null : week
}

export type Phase = 'start' | 'base' | 'push' | 'easy'
/** Alis, oturt, yuklen; son hafta hafifle. */
export function phaseOf(week: number, weeks: number): Phase {
  if (week === 1) return 'start'
  if (week >= weeks) return 'easy'
  return week > weeks / 2 ? 'push' : 'base'
}

export const PHASE_TEXT: Record<Phase, string> = {
  start: 'Alışma haftası: hafif ağırlıkla hareketi öğren.',
  base: 'Ağırlığı, son 2 tekrar zorlayacak kadar seç.',
  push: 'Yüklenme haftası: büyük hareketlerde bir set fazla.',
  easy: 'Hafif hafta: bir set az, dinlen ve topla.',
}

/** Haftanin evresine gore set sayisi. */
export function phased(list: PlanExercise[], phase: Phase): PlanExercise[] {
  return list.map((e) => {
    const sets = e.sets ?? 3
    if (phase === 'easy') return { ...e, sets: Math.max(1, sets - 1) }
    return phase === 'push' && e.warmup ? { ...e, sets: sets + 1 } : e
  })
}

const DAY = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt']
export const daysText = (days: number[]): string => byWeek(days).map((d) => DAY[d]).join(', ')
const LEVEL_TEXT: Record<Level, string> = { new: 'yeni başlayan', some: 'ara sıra', steady: 'düzenli' }
const GOAL_TEXT: Record<Goal, string> = { cut: 'kilo vermek', maintain: 'formda kalmak', gain: 'kas yapmak' }

/** Uygulanmadan once gosterilen fark; bossa hicbir sey degismiyor. */
export function changes(from: Answers, to: Answers): string[] {
  const lines: string[] = []
  const row = (name: string, a: string, b: string): void => { if (a !== b) lines.push(`${name}: ${a} → ${b}`) }
  row('Günler', daysText(from.weekdays), daysText(to.weekdays))
  row('Süre', `${from.weeks} hafta`, `${to.weeks} hafta`)
  row('Antrenman', `${from.minutes} dk`, `${to.minutes} dk`)
  row('Hedef', GOAL_TEXT[from.goal], GOAL_TEXT[to.goal])
  row('Seviye', LEVEL_TEXT[from.level], LEVEL_TEXT[to.level])
  row('Korunan bölge', from.sore.join(', ') || 'yok', to.sore.join(', ') || 'yok')
  const ids = (a: Answers): string[] => [...new Set(buildWeek(a).flatMap((d) => d.exercises!.map((e) => e.id)))]
  const total = (a: Answers): number => buildWeek(a).reduce((n, d) => n + d.exercises!.reduce((m, e) => m + e.sets!, 0), 0)
  const [old, next] = [ids(from), ids(to)]
  const names = (list: string[]): string => list.map((id) => find(id)!.name).join(', ')
  const out = old.filter((id) => !next.includes(id))
  const into = next.filter((id) => !old.includes(id))
  if (out.length > 0) lines.push(`Çıkan: ${names(out)}`)
  if (into.length > 0) lines.push(`Gelen: ${names(into)}`)
  row('Haftalık set', String(total(from)), String(total(to)))
  return lines
}
