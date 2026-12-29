import { describe, expect, test } from 'vitest'

import { addExercise, moveExercise, removeExercise, replaceExercise, stepSets, swapRest } from './planEdit'
import type { PlanExercise } from './workoutPlan'

const day: PlanExercise[] = [
  { id: 'Leg_Press', sets: 3, warmup: 2, slot: 'legs' },
  { id: 'Dead_Bug', sets: 1 },
]

describe('planEdit', () => {
  // Degistirilen hareket yerini, set ve rampa sayisini korur: yalniz hareket degisir.
  test('degistir sira ve seti korur', () => {
    expect(replaceExercise(day, 0, 'Hack_Squat')[0]).toEqual({ id: 'Hack_Squat', sets: 3, warmup: 2, slot: 'legs' })
    expect(day[0]!.id).toBe('Leg_Press')
  })

  test('set 1 ile 6 arasinda kalir', () => {
    expect(stepSets(day, 1, -1)[1]!.sets).toBe(1)
    expect(stepSets(day, 0, 1)[0]!.sets).toBe(4)
    expect(stepSets([{ id: 'x', sets: 6 }], 0, 1)[0]!.sets).toBe(6)
    expect(stepSets([{ id: 'x' }], 0, 1)[0]!.sets).toBe(4)
  })

  test('kaldir ve ekle', () => {
    expect(removeExercise(day, 0).map((e) => e.id)).toEqual(['Dead_Bug'])
    expect(addExercise(day, 'Plank').at(-1)).toEqual({ id: 'Plank', sets: 3, warmup: 0 })
  })

  // Kaldirilanin yerine eklenen ayni sirada durur, sona dusmez.
  test('ekle verilen siraya girer', () => {
    expect(addExercise(day, 'Plank', 0).map((e) => e.id)).toEqual(['Plank', 'Leg_Press', 'Dead_Bug'])
    expect(addExercise(day, 'Plank', 1).map((e) => e.id)).toEqual(['Leg_Press', 'Plank', 'Dead_Bug'])
  })

  test('yukari/asagi tasi, kenarda yerinde kalir', () => {
    expect(moveExercise(day, 1, -1).map((e) => e.id)).toEqual(['Dead_Bug', 'Leg_Press'])
    expect(moveExercise(day, 0, 1).map((e) => e.id)).toEqual(['Dead_Bug', 'Leg_Press'])
    expect(moveExercise(day, 0, -1)).toEqual(day)
    expect(moveExercise(day, 1, 1)).toEqual(day)
  })
})

describe('swapRest', () => {
  const day = [{ id: 'genis', sets: 3, warmup: 1 }, { id: 'curl', sets: 2 }]

  test('nothing done yet: the exercise changes in place', () => {
    expect(swapRest(day, 'genis', 'dar', 0)).toEqual([{ id: 'dar', sets: 3, warmup: 1 }, { id: 'curl', sets: 2 }])
  })

  test('done sets stay, only the rest moves to the new exercise', () => {
    expect(swapRest(day, 'genis', 'dar', 1)).toEqual([
      { id: 'genis', sets: 1, warmup: 1 },
      { id: 'dar', sets: 2, warmup: 0 },
      { id: 'curl', sets: 2 },
    ])
  })

  test('a finished exercise is left alone', () => {
    expect(swapRest(day, 'genis', 'dar', 3)).toEqual(day)
  })
})
