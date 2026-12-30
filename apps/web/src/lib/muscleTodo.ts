import { dayName, shiftDate } from './date'
import type { Workout } from './db'
import { alternatives, type Exercise, EXERCISES, find } from './exercises'
import { FULL_SETS, setCounts } from './muscleHeat'
import { type PlanExercise, planFor, type WorkoutPlan } from './workoutPlan'

export interface Todo {
  ex: Exercise
  done: number
  /** Planlanan set; 0 = planda yok, kutuphane onerisi. */
  want: number
  /** Kas bu harekette yalniz yardimci. */
  assist: boolean
}

export interface TodoList {
  /** "Bugün", siradaki gunun adi ya da planda hic yoksa "Öneri". */
  when: string
  items: Todo[]
}

const SUGGESTIONS = 5

/**
 * Figurde dokunulan kasin yapilacaklari: once o gunun listesi, yoksa siradaki salon gunu,
 * planda hic yoksa kutuphaneden oneri. `muscle` null = bolge secilmedi, gunun tamami.
 */
export function muscleTodo(muscle: string | null, date: string, today: PlanExercise[], plan: WorkoutPlan, workouts: Workout[]): TodoList {
  const counts = setCounts(workouts)
  const pick = (list: PlanExercise[], done: Map<string, number>): Todo[] =>
    list
      .flatMap((p) => {
        const ex = find(p.id)
        if (ex === null) return []
        const main = muscle === null || ex.primary.includes(muscle)
        if (!main && !ex.secondary.includes(muscle)) return []
        return [{ ex, done: done.get(p.id) ?? 0, want: p.sets ?? FULL_SETS, assist: !main }]
      })
      .sort((a, b) => Number(a.assist) - Number(b.assist))

  const now = pick(today, counts)
  if (now.length > 0) return { when: 'Bugün', items: now }

  for (let i = 1; i <= 7; i++) {
    const day = shiftDate(date, i)
    const next = planFor(plan, day)
    const items = next?.day_type === 'lift' ? pick(next.exercises ?? [], new Map()) : []
    if (items.some((t) => !t.assist)) return { when: dayName(day), items }
  }

  return { when: 'Öneri', items: muscle === null ? [] : suggest(muscle) }
}

const suggestion = (ex: Exercise, assist = false): Todo => ({ ex, done: 0, want: 0, assist })

/** Kutuphaneden o kasin hareketleri; `except` bakilan hareketin kendisi. */
function suggest(muscle: string, except?: string): Todo[] {
  // Ana kasi olan once, sonra kuvvet (germe degil), sonra videosu olan.
  const rank = (e: Exercise): number =>
    (e.primary.includes(muscle) ? 0 : 4) + (e.category === 'stretching' ? 2 : 0) + (e.video === undefined ? 1 : 0)
  return EXERCISES.filter((e) => !e.avoid && e.id !== except && [...e.primary, ...e.secondary].includes(muscle))
    .sort((a, b) => rank(a) - rank(b))
    .slice(0, SUGGESTIONS)
    .map((ex) => suggestion(ex, !ex.primary.includes(muscle)))
}

/** Vucutta yan yana duran kaslar. */
const AREAS = [
  ['glutes', 'abductors', 'adductors', 'hip flexors', 'quadriceps', 'hamstrings', 'calves'],
  ['traps', 'middle back', 'lats', 'lower back'],
  ['chest', 'shoulders', 'biceps', 'triceps', 'forearms'],
  ['abdominals', 'lower back', 'hip flexors'],
]

/** Hareketin kendi kaslari, sonra yakinindakiler; kutuphanede hareketi olmayan kas cikmaz. */
export function nearMuscles({ id, primary, secondary, load }: Exercise): string[] {
  const near = AREAS.filter((area) => area.includes(primary[0]!)).flat()
  return [...new Set([...primary, ...secondary, ...load, ...near])].filter((m) => suggest(m, id).length > 0)
}

/** Hareket sayfasindaki liste: secilen kasin hareketleri, kas secilmediyse bu harekete benzeyenler. */
export function nearMoves(ex: Exercise, muscle: string | null): Todo[] {
  if (muscle !== null) return suggest(muscle, ex.id)
  return alternatives(ex.id, { equipment: ['machine', 'dumbbell', 'cable', 'body only'] }).slice(0, SUGGESTIONS).map((e) => suggestion(e))
}
