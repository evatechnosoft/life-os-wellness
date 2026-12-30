import { describe, expect, test } from 'vitest'

import type { Workout } from './db'
import { EXERCISES, find } from './exercises'
import { muscleTodo, nearMoves, nearMuscles } from './muscleTodo'
import type { WorkoutPlan } from './workoutPlan'

const PRESS = EXERCISES.find((e) => e.primary.join() === 'chest' && e.secondary.includes('triceps'))!.id
const PUSHDOWN = 'Triceps_Pushdown'
const TUESDAY = '2026-12-29'
const plan: WorkoutPlan = {
  2: { weekday: 2, day_type: 'rest' },
  3: { weekday: 3, day_type: 'lift', exercises: [{ id: PRESS, sets: 2 }, { id: PUSHDOWN, sets: 2 }] },
}
const wednesday = plan[3]!.exercises!
const done: Workout = {
  id: 'w', date: '2026-12-30', type: 'resistance', muscle_groups: [],
  sets: [{ id: 's', exercise_id: PUSHDOWN, set_no: 1, weight_kg: 20, reps: 12, done_at: null }],
}
const ids = (list: { items: { ex: { id: string } }[] }) => list.items.map((t) => t.ex.id)

describe('muscleTodo', () => {
  test("today's list: main exercises first, helpers after, with the sets done", () => {
    const list = muscleTodo('triceps', '2026-12-30', wednesday, plan, [done])
    expect(list.when).toBe('Bugün')
    expect(ids(list)).toEqual([PUSHDOWN, PRESS])
    expect(list.items[0]).toMatchObject({ done: 1, want: 2, assist: false })
    expect(list.items[1]).toMatchObject({ done: 0, want: 2, assist: true })
  })

  test('on a rest day the next gym day answers, by name', () => {
    const list = muscleTodo('chest', TUESDAY, [], plan, [])
    expect(list.when).toBe('Çarşamba')
    expect(ids(list)).toEqual([PRESS])
  })

  test('no muscle picked means the whole list', () => {
    expect(ids(muscleTodo(null, TUESDAY, [], plan, []))).toEqual([PRESS, PUSHDOWN])
  })

  test('a muscle outside the plan gets library suggestions, never an avoided one', () => {
    const list = muscleTodo('lower back', TUESDAY, [], plan, [])
    expect(list.when).toBe('Öneri')
    expect(list.items.length).toBeGreaterThan(0)
    expect(list.items.some((t) => t.ex.avoid || t.want > 0)).toBe(false)
  })

  test('suggestions put exercises that work the muscle before those that only involve it', () => {
    const { items } = muscleTodo('middle back', TUESDAY, [], plan, [])
    expect(items[0]!.assist).toBe(false)
    expect(items.at(-1)!.assist).toBe(true)
  })
})

describe('the list under an exercise', () => {
  const circles = find('Standing_Hip_Circles')!

  test('its own muscles come first, then the ones next to them, none twice', () => {
    const near = nearMuscles(circles)
    expect(near[0]).toBe('abductors')
    expect(near).toEqual(expect.arrayContaining(['adductors', 'hip flexors', 'quadriceps', 'calves']))
    expect(near).not.toContain('chest')
    expect(new Set(near).size).toBe(near.length)
  })

  test('every exercise has something to show and never lists itself or an avoided one', () => {
    for (const ex of EXERCISES) {
      const near = nearMuscles(ex)
      expect(near.length, ex.id).toBeGreaterThan(0)
      for (const m of [null, ...near]) {
        const moves = nearMoves(ex, m)
        if (m !== null) expect(moves.length, `${ex.id} ${m}`).toBeGreaterThan(0)
        expect(moves.some((t) => t.ex.id === ex.id || t.ex.avoid), ex.id).toBe(false)
      }
    }
  })
})
