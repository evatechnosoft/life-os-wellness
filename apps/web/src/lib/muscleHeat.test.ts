import { describe, expect, test } from 'vitest'

import type { ExerciseSet, Workout } from './db'
import { EXERCISES, find } from './exercises'
import { exerciseHeat, hasTraining, missedMuscles, muscleHeat, muscleNames, setProgress, toneOf, weekHeat } from './muscleHeat'

const CURL = EXERCISES.find((e) => e.primary.join() === 'biceps' && e.secondary.length === 0)!.id
const PRESS = EXERCISES.find((e) => e.primary.join() === 'chest' && e.secondary.includes('triceps') && !e.secondary.includes('biceps'))!.id

const PUSHDOWN = 'Triceps_Pushdown'

const sets = (id: string, n: number): ExerciseSet[] =>
  Array.from({ length: n }, (_, i) => ({ id: `${id}${i}`, exercise_id: id, set_no: i + 1, weight_kg: 20, reps: 12, done_at: null }))
const session = (fields: Partial<Workout>): Workout => ({ id: 'w', date: '2026-12-28', type: 'resistance', muscle_groups: [], ...fields })

describe('muscleHeat', () => {
  test('the main muscle works, a helping muscle is only affected', () => {
    const heat = muscleHeat([session({ sets: sets(PRESS, 3) })])
    expect(heat.chest).toEqual({ role: 'work', done: 1 })
    expect(heat.triceps).toEqual({ role: 'assist', done: 1 })
  })

  test('before the session the plan shows both roles as not done yet', () => {
    const heat = muscleHeat([], [{ id: PRESS, sets: 2 }])
    expect(heat.chest).toEqual({ role: 'work', done: 0 })
    expect(heat.triceps).toEqual({ role: 'assist', done: 0 })
  })

  test('finishing the planned sets fills the muscle', () => {
    const plan = [{ id: CURL, sets: 2 }]
    expect(muscleHeat([session({ sets: sets(CURL, 1) })], plan).biceps!.done).toBe(0.5)
    expect(muscleHeat([session({ sets: sets(CURL, 2) })], plan).biceps!.done).toBe(1)
  })

  test('a planned main muscle that only helped so far still waits its turn', () => {
    const plan = [{ id: PRESS, sets: 2 }, { id: PUSHDOWN, sets: 2 }]
    expect(muscleHeat([session({ sets: sets(PRESS, 2) })], plan).triceps).toEqual({ role: 'work', done: 0 })
  })

  test('without a plan the load is read against the given full amount', () => {
    expect(muscleHeat([session({ sets: sets(CURL, 5) })], [], 10).biceps!.done).toBe(0.5)
  })

  test('an old record without sets lights its groups, in either language', () => {
    const tr = muscleHeat([session({ muscle_groups: ['bacak'] })])
    expect(tr).toEqual(muscleHeat([session({ muscle_groups: ['legs'] })]))
    expect(tr.quadriceps).toEqual({ role: 'work', done: 1 })
  })

  test('a session still waiting for review and an unknown exercise add nothing', () => {
    const workouts = [session({ needs_review: true, sets: sets(CURL, 3) }), session({ sets: sets('yok', 3) })]
    expect(muscleHeat(workouts)).toEqual({})
    expect(hasTraining(workouts)).toBe(false)
  })
})

test('muscleNames lists the picked muscles from top to bottom', () => {
  const heat = muscleHeat([session({ sets: [...sets(CURL, 1), ...sets(PRESS, 1)] })])
  expect(muscleNames(heat, 'work')).toEqual(['göğüs', 'ön kol'])
})

test('a muscle that only helped still counts as missed', () => {
  const missed = missedMuscles([session({ sets: sets(PRESS, 2) })])
  expect(missed).toContain('arka kol')
  expect(missed).not.toContain('göğüs')
})

test('extra sets and unplanned exercises do not fill the plan', () => {
  const plan = [{ id: CURL, sets: 2 }, { id: PRESS, sets: 2 }]
  expect(setProgress([session({ sets: [...sets(CURL, 5), ...sets('baska', 3)] })], plan)).toEqual({ done: 2, total: 4 })
  expect(setProgress([], [])).toEqual({ done: 0, total: 0 })
})

test('a single exercise shows its main muscle and what it affects', () => {
  const heat = exerciseHeat(EXERCISES.find((e) => e.id === PRESS)!)
  expect(heat.chest!.role).toBe('work')
  expect(heat.triceps!.role).toBe('assist')
})

test('a muscle that should work and has not is due, one set makes it worked', () => {
  const plan = [{ id: CURL, sets: 2 }]
  expect(toneOf(muscleHeat([], plan).biceps!)).toBe('due')
  expect(toneOf(muscleHeat([session({ sets: sets(CURL, 1) })], plan).biceps!)).toBe('work')
  expect(toneOf(muscleHeat([], [{ id: PRESS, sets: 2 }]).triceps!)).toBe('assist')
})

test('the rest day figure marks the big muscles whose turn has come, unless nothing was trained', () => {
  const heat = weekHeat([session({ sets: sets(PRESS, 2) })], 10)
  expect(toneOf(heat.chest!)).toBe('work')
  // Yalniz yardim etti: sirasi hala gelmis sayilir.
  expect(toneOf(heat.triceps!)).toBe('due')
  expect(toneOf(heat.hamstrings!)).toBe('due')
  expect(weekHeat([], 10)).toEqual({})
})

test('a single exercise marks where the load falls, without hiding a working muscle', () => {
  expect(exerciseHeat(find('Plank')!)['lower back']!.role).toBe('load')
  // Pallof'ta omuz hem yardimci hem yuk noktasi: yardimci kalir.
  expect(exerciseHeat(find('Pallof_Press')!).shoulders!.role).toBe('assist')
})

test('the hip flexors have exercises of their own', () => {
  expect(exerciseHeat(find('Kneeling_Hip_Flexor')!)['hip flexors']!.role).toBe('work')
  expect(exerciseHeat(find('Dead_Bug')!)['hip flexors']!.role).toBe('assist')
})
