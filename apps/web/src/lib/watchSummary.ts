import { Capacitor, registerPlugin } from '@capacitor/core'

import { lastDates, toLocalDate } from './date'
import { db, type DailyLog, type Meal, type Workout } from './db'
import { find } from './exercises'
import { kcalDayAverage, weightDelta } from './metrics'
import { DEFAULT_GOALS, type Goals } from './settings'
import { dayPlan, type PlanDay, type PlanExercise, type WorkoutPlan } from './workoutPlan'

/**
 * Telefon -> saat ozeti (docs/PLAN-WEAR.md S-next, Ozet ekrani). Saat tarafi
 * wear/.../Summary.kt ayni alanlari okur; eksik alan null kalir, saat o satiri gizler.
 */
export interface WatchSummary {
  date: string
  protein_g: number | null
  protein_goal: number
  kcal_avg7: number | null
  kcal_max: number | null
  weight_delta7: number | null
  steps: number | null
  plan: WatchExercise[]
  /** weekday -> hareketler (yalniz salon gunleri): telefon o gun henuz ozet yollamadiysa saat bunu kullanir. */
  week: Record<number, WatchExercise[]>
}

export interface WatchExercise {
  id: string
  name: string
  sets: number
  last_kg: number | null
  /** Son seansta set sirasiyla kg; farkliysa rampa (saat gosterir). */
  last_kgs: number[]
  /** Son yapilan setin tekrari; saat hedef olarak bunu acar. */
  last_reps: number | null
  /** Figurde boyanan kaslar (data/muscleRegions.json adlari). */
  primary: string[]
  secondary: string[]
}

export interface WatchSummaryInput {
  today: string
  mealsToday: Meal[]
  /** Son 7 tam gun (bugun haric) - Week.tsx ile ayni pencere. */
  kcalMeals: Meal[]
  /** Son 7 gunun gunlugu, tarih sirali. */
  logs7: DailyLog[]
  goals: Goals
  planDay: PlanDay | undefined
  weekPlan: WorkoutPlan
  /** Son kg icin: tarih sirali seanslar (eski -> yeni). */
  workouts: Workout[]
}

export function buildWatchSummary(input: WatchSummaryInput): WatchSummary {
  const protein = input.mealsToday.reduce((s, m) => s + (m.protein_g ?? 0), 0)
  const today = input.logs7.find((l) => l.date === input.today)
  const list = (day: PlanDay | undefined): WatchExercise[] =>
    day?.day_type === 'lift' ? (day.exercises ?? []).map((e) => watchExercise(e, input.workouts)) : []
  return {
    date: input.today,
    protein_g: input.mealsToday.length === 0 ? null : protein,
    protein_goal: input.goals.protein_g,
    kcal_avg7: kcalDayAverage(input.kcalMeals),
    kcal_max: input.goals.kcal_week_max ?? null,
    weight_delta7: weightDelta(input.logs7),
    steps: today?.steps ?? null,
    plan: list(input.planDay),
    week: Object.fromEntries(
      Object.entries(input.weekPlan).map(([day, plan]) => [day, list(plan)] as const).filter(([, l]) => l.length > 0),
    ),
  }
}

function watchExercise(e: PlanExercise, workouts: Workout[]): WatchExercise {
  const ex = find(e.id)
  const lastSet = workouts.flatMap((w) => w.sets ?? []).filter((s) => s.exercise_id === e.id && s.reps != null).at(-1)
  return {
    id: e.id,
    name: ex?.name ?? e.id,
    sets: e.sets ?? 2,
    last_kg: lastWeight(workouts, e.id),
    last_kgs: lastWeights(workouts, e.id),
    last_reps: lastSet?.reps ?? null,
    primary: ex?.primary ?? [],
    secondary: ex?.secondary ?? [],
  }
}

/** O hareketin en son yapilan setindeki kg; hic yoksa null. */
export function lastWeight(workouts: Workout[], exerciseId: string): number | null {
  for (let i = workouts.length - 1; i >= 0; i--) {
    const sets = (workouts[i]!.sets ?? []).filter((s) => s.exercise_id === exerciseId && typeof s.weight_kg === 'number')
    if (sets.length > 0) return sets[sets.length - 1]!.weight_kg
  }
  return null
}

/** O hareketin kg'li setleri olan en son seansi: set_no sirasiyla kg listesi; hic yoksa bos. */
export function lastWeights(workouts: Workout[], exerciseId: string): number[] {
  for (let i = workouts.length - 1; i >= 0; i--) {
    const sets = (workouts[i]!.sets ?? [])
      .filter((s) => s.exercise_id === exerciseId && typeof s.weight_kg === 'number')
      .sort((a, b) => a.set_no - b.set_no)
    if (sets.length > 0) return sets.map((s) => s.weight_kg as number)
  }
  return []
}

const WearBridge = registerPlugin<{ pushSummary(opts: { json: string }): Promise<void> }>('WearBridge')

/** pullRange sonunda cagrilir: saat her senkronda guncel ozeti gorur. Web'de is yok. */
export async function pushWatchSummary(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  const today = toLocalDate()
  const week = lastDates(7)
  const kcalDates = lastDates(8).slice(0, -1)
  const planStored = (await db.settings.get('workout_plan'))?.value as WorkoutPlan | undefined
  const goalsStored = (await db.settings.get('goals'))?.value as Partial<Goals> | undefined
  const summary = buildWatchSummary({
    today,
    mealsToday: await db.meal.where('date').equals(today).toArray(),
    kcalMeals: await db.meal.where('date').between(kcalDates[0]!, kcalDates[kcalDates.length - 1]!, true, true).toArray(),
    logs7: await db.daily_log.where('date').between(week[0]!, today, true, true).sortBy('date'),
    goals: { ...DEFAULT_GOALS, ...(goalsStored ?? {}) },
    planDay: await dayPlan(today),
    weekPlan: planStored ?? {},
    workouts: await db.workout.where('date').between(lastDates(60)[0]!, today, true, true).sortBy('date'),
  })
  await WearBridge.pushSummary({ json: JSON.stringify(summary) })
}
