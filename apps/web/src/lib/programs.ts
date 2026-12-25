import { db } from './db'
import { saveSplit, type Split } from './split'
import { queueWorkoutPlan } from './store'
import type { PlanDay, PlanExercise, WorkoutPlan } from './workoutPlan'

type LiftDay = { label: string; groups: string[]; exercises: PlanExercise[] }
/** `lifts` anahtari gun numarasi (0 = pazar). */
export type Program = { id: string; name: string; lifts: Record<number, LiftDay> }

const ex = (id: string, sets: number, warmup = 0): PlanExercise => ({ id, sets, warmup })

/** Hazir haftalar. Secilince haftaya yazilir; sonra gun gun duzenlenebilir. */
export const PROGRAMS: Program[] = [
  {
    id: 'ikiGun',
    name: '2 gün',
    lifts: {
      2: {
        label: 'Tüm vücut 1',
        groups: ['gogus', 'sırt', 'bacak', 'omuz', 'kol', 'karın'],
        exercises: [
          ex('Leg_Press', 3, 2), ex('Seated_Leg_Curl', 2), ex('Leg_Extensions', 2), ex('Machine_Bench_Press', 3, 1),
          ex('Wide-Grip_Lat_Pulldown', 3, 1), ex('Leverage_Iso_Row', 3), ex('Leverage_Shoulder_Press', 2, 1),
          ex('Side_Lateral_Raise', 2), ex('Triceps_Pushdown', 2), ex('Hammer_Curls', 2), ex('Dead_Bug', 2), ex('Plank', 2),
        ],
      },
      5: {
        label: 'Tüm vücut 2',
        groups: ['gogus', 'sırt', 'bacak', 'omuz', 'kol', 'karın'],
        exercises: [
          ex('Leg_Press', 3, 2), ex('Seated_Leg_Curl', 2), ex('Thigh_Abductor', 2), ex('Leverage_Incline_Chest_Press', 3, 1),
          ex('Butterfly', 2), ex('Close-Grip_Front_Lat_Pulldown', 3, 1), ex('Face_Pull', 2), ex('Arnold_Dumbbell_Press', 2, 1),
          ex('Machine_Preacher_Curls', 2), ex('Cable_Rope_Overhead_Triceps_Extension', 2), ex('Cable_Crunch', 2),
          ex('Standing_Cable_Wood_Chop', 2),
        ],
      },
    },
  },
  {
    id: 'ucGun',
    name: '3 gün',
    lifts: {
      1: {
        label: 'A – göğüs orta, sırt geniş',
        groups: ['gogus', 'sırt', 'bacak', 'omuz', 'kol', 'karın'],
        exercises: [
          ex('Leg_Press', 3, 2), ex('Seated_Leg_Curl', 2), ex('Machine_Bench_Press', 3, 1), ex('Wide-Grip_Lat_Pulldown', 3, 1),
          ex('Leverage_Shoulder_Press', 2, 1), ex('Triceps_Pushdown', 2), ex('Dead_Bug', 2),
        ],
      },
      3: {
        label: 'B – göğüs üst, sırt kalınlık',
        groups: ['gogus', 'sırt', 'bacak', 'omuz', 'kol', 'karın'],
        exercises: [
          ex('Leg_Extensions', 2, 1), ex('Thigh_Abductor', 2), ex('Leverage_Incline_Chest_Press', 3, 1),
          ex('Leverage_Iso_Row', 3, 1), ex('Reverse_Flyes', 2), ex('Side_Lateral_Raise', 2), ex('Hammer_Curls', 2),
          ex('Ab_Crunch_Machine', 2),
        ],
      },
      5: {
        label: 'C – göğüs iç/alt, sırt dar',
        groups: ['gogus', 'sırt', 'bacak', 'omuz', 'kol'],
        exercises: [
          ex('Leg_Press', 3, 2), ex('Seated_Leg_Curl', 2), ex('Butterfly', 2), ex('Cable_Crossover', 2),
          ex('Close-Grip_Front_Lat_Pulldown', 3, 1), ex('Arnold_Dumbbell_Press', 2, 1), ex('Machine_Preacher_Curls', 2),
          ex('Cable_Rope_Overhead_Triceps_Extension', 2),
        ],
      },
    },
  },
]

const WEEK = [0, 1, 2, 3, 4, 5, 6]

/** Yedi gunun tamami: salon olmayan gun yuruyus olur, eski programdan gun kalmaz. */
export function programDays(program: Program): PlanDay[] {
  return WEEK.map((weekday) => {
    const lift = program.lifts[weekday]
    return lift
      ? { weekday, day_type: 'lift', system: program.id, label: lift.label, exercises: lift.exercises }
      : { weekday, day_type: 'rest', system: null, label: 'Yürüyüş 30–45 dk', exercises: [] }
  })
}

/** Salon gunleri programinkiyle ayniysa secili sayilir; hareket duzenlemek secimi bozmaz. */
export function activeProgram(plan: WorkoutPlan): Program | undefined {
  return PROGRAMS.find((p) => WEEK.every((d) => (plan[d]?.day_type === 'lift') === d in p.lifts))
}

export async function applyProgram(program: Program): Promise<void> {
  const days = programDays(program)
  await db.settings.put({ key: 'workout_plan', value: Object.fromEntries(days.map((d) => [d.weekday, d])) })
  await queueWorkoutPlan(days)
  // Ana ekrandaki "bugunun bolgesi" ajandadan okunur; bos gun de gider ki eski gun silinsin.
  const split: Split = Object.fromEntries(WEEK.map((d) => [d, program.lifts[d]?.groups ?? []]))
  await saveSplit(split)
}
