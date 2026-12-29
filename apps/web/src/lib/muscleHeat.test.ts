import { describe, expect, test } from 'vitest'

import type { ExerciseSet, Workout } from './db'
import { EXERCISES } from './exercises'
import { missedMuscles, muscleHeat, muscleLoad, setProgress } from './muscleHeat'

const CURL = EXERCISES.find((e) => e.primary.join() === 'biceps' && e.secondary.length === 0)!.id
const PRESS = EXERCISES.find((e) => e.primary.join() === 'chest' && e.secondary.includes('triceps') && !e.secondary.includes('biceps'))!.id

const sets = (id: string, n: number): ExerciseSet[] =>
  Array.from({ length: n }, (_, i) => ({ id: `${id}${i}`, exercise_id: id, set_no: i + 1, weight_kg: 20, reps: 12, done_at: null }))
const session = (fields: Partial<Workout>): Workout => ({ id: 'w', date: '2026-12-28', type: 'resistance', muscle_groups: [], ...fields })

describe('muscleLoad', () => {
  test('a primary muscle gets a full set, a secondary one half', () => {
    const load = muscleLoad([session({ sets: sets(PRESS, 2) })])
    expect(load.chest).toBe(2)
    expect(load.triceps).toBe(1)
  })

  test('an old record without sets lights its groups, in either language', () => {
    expect(muscleLoad([session({ muscle_groups: ['bacak'] })])).toEqual(muscleLoad([session({ muscle_groups: ['legs'] })]))
    expect(muscleLoad([session({ muscle_groups: ['bacak'] })]).quadriceps).toBeGreaterThan(0)
  })

  test('a session still waiting for review and an unknown exercise add nothing', () => {
    expect(muscleLoad([session({ needs_review: true, sets: sets(CURL, 3) }), session({ sets: sets('yok', 3) })])).toEqual({})
  })
})

describe('muscleHeat', () => {
  test('finishing the planned sets lights the muscle fully', () => {
    const plan = [{ id: CURL, sets: 2 }]
    expect(muscleHeat([session({ sets: sets(CURL, 2) })], plan).biceps).toBe(1)
    expect(muscleHeat([session({ sets: sets(CURL, 1) })], plan).biceps).toBe(0.5)
  })

  test('a planned muscle not trained yet stays dimmer than one touched once', () => {
    const plan = [{ id: CURL, sets: 9 }]
    const planned = muscleHeat([], plan).biceps!
    expect(planned).toBeGreaterThan(0)
    expect(planned).toBeLessThan(muscleHeat([session({ sets: sets(CURL, 1) })], plan).biceps!)
  })

  test('without a plan the load is read against the given full amount', () => {
    expect(muscleHeat([session({ sets: sets(CURL, 5) })], [], 10).biceps).toBe(0.5)
    expect(muscleHeat([session({ sets: sets(CURL, 5) })]).biceps).toBe(1)
  })
})

test('missedMuscles names only the large muscles nothing reached', () => {
  const missed = missedMuscles([session({ sets: [...sets(PRESS, 2), ...sets(CURL, 2)] })])
  expect(missed).toContain('ön bacak')
  expect(missed).not.toContain('göğüs')
  expect(missed).not.toContain('arka kol')
  expect(missed).not.toContain('ön kol')
})

test('extra sets and unplanned exercises do not fill the plan', () => {
  const plan = [{ id: CURL, sets: 2 }, { id: PRESS, sets: 2 }]
  expect(setProgress([session({ sets: [...sets(CURL, 5), ...sets('baska', 3)] })], plan)).toEqual({ done: 2, total: 4 })
  expect(setProgress([], [])).toEqual({ done: 0, total: 0 })
})
