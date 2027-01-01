import { describe, expect, test } from 'vitest'

import { find } from './exercises'
import { type Answers, buildWeek, changes, merge, phased, phaseOf, type Level, type Sore, START, weekOf } from './programBuild'

const lifts = (a: Answers) => buildWeek(a).filter((d) => d.day_type === 'lift')
const ids = (a: Answers) => lifts(a).flatMap((d) => d.exercises!.map((e) => e.id))

describe('buildWeek', () => {
  test('every combination gives seven days of known, recommended moves without repeats in a day', () => {
    for (let n = 1; n <= 7; n++) for (const level of ['new', 'some', 'steady'] as Level[]) for (const minutes of [30, 45, 60])
      for (const sore of [[], ['bel'], ['diz'], ['omuz'], ['bel', 'diz', 'omuz']] as Sore[][]) for (const more of [-1, 0, 1]) {
        const a = { ...START, weekdays: [1, 2, 3, 4, 5, 6, 0].slice(0, n), level, minutes, sore, more }
        const week = buildWeek(a)
        expect(week.map((d) => d.weekday)).toEqual([1, 2, 3, 4, 5, 6, 0])
        expect(lifts(a)).toHaveLength(Math.min(n, { new: 3, some: 5, steady: 6 }[level]))
        for (const day of lifts(a)) {
          const list = day.exercises!.map((e) => e.id)
          expect(list.length, JSON.stringify(a)).toBeGreaterThanOrEqual(3)
          expect(new Set(list).size).toBe(list.length)
          for (const id of list) expect(find(id)?.avoid ?? false, id).toBe(false)
        }
      }
  })

  test('a beginner training every day lifts on Monday, Wednesday and Friday and walks on the rest', () => {
    const a = { ...START, weekdays: [0, 1, 2, 3, 4, 5, 6] }
    expect(lifts(a).map((d) => d.weekday)).toEqual([1, 3, 5])
    expect(buildWeek(a).find((d) => d.weekday === 2)!.label).toContain('Yürüyüş')
  })

  test('a sore place, an unwanted move and a swap are all respected', () => {
    expect(ids({ ...START, sore: ['bel'] })).not.toContain('Leg_Press')
    expect(ids({ ...START, sore: ['omuz'] })).not.toContain('Leverage_Shoulder_Press')
    expect(ids({ ...START, skip: ['Machine_Bench_Press'] })).toContain('Dumbbell_Bench_Press')
    expect(ids({ ...START, swap: { Machine_Bench_Press: 'Butterfly' } })).not.toContain('Machine_Bench_Press')
  })

  test('longer sessions hold more work', () => {
    const sets = (minutes: number) => lifts({ ...START, minutes })[0]!.exercises!.length
    expect(sets(30)).toBeLessThan(sets(45))
    expect(sets(45)).toBeLessThan(sets(60))
  })
})

test('merge keeps what it does not understand and stays inside the limits', () => {
  const swapped = merge(START, { weekdays: [6, 9, 'x', 2, 2], weeks: 52, minutes: 50, more: 7, sore: ['diz', 'kulak'], goal: 'zengin', level: null,
    skip: ['yok', 'Plank'], swap: { Leg_Press: 'Barbell_Hip_Thrust', Plank: 'Dead_Bug' } })
  expect(swapped).toEqual({ ...START, weekdays: [2, 6], weeks: 8, minutes: 45, more: 1, sore: ['diz'], skip: ['Plank'], swap: { Plank: 'Dead_Bug' } })
  expect(merge(START, {})).toEqual(START)
  expect(merge(START, { weekdays: [] }).weekdays).toEqual(START.weekdays)
})

test('the weeks start easy, build up and end light', () => {
  const state = { answers: { ...START, weeks: 4 }, start: '2027-01-04' }
  expect(['2027-01-04', '2027-01-10', '2027-01-11', '2027-01-31', '2027-02-01'].map((d) => weekOf(state, d))).toEqual([1, 1, 2, 4, null])
  expect([1, 2, 3, 4].map((w) => phaseOf(w, 4))).toEqual(['start', 'base', 'push', 'easy'])
  expect([1, 2, 4, 5, 7, 8].map((w) => phaseOf(w, 8))).toEqual(['start', 'base', 'base', 'push', 'push', 'easy'])
  const day = [{ id: 'Leg_Press', sets: 2, warmup: 1 }, { id: 'Plank', sets: 1, warmup: 0 }]
  expect(phased(day, 'push').map((e) => e.sets)).toEqual([3, 1])
  expect(phased(day, 'easy').map((e) => e.sets)).toEqual([1, 1])
})

test('changes are told in plain lines, and nothing when nothing changes', () => {
  expect(changes(START, START)).toEqual([])
  const lines = changes(START, merge(START, { weekdays: [2, 4], weeks: 8, skip: ['Leg_Press'] }))
  expect(lines).toContain('Günler: Pzt, Çar, Cum → Sal, Per')
  expect(lines).toContain('Süre: 6 hafta → 8 hafta')
  expect(lines.some((l) => l.startsWith('Çıkan:') && l.includes(find('Leg_Press')!.name))).toBe(true)
})

test('lifting days are spread over the chosen days', () => {
  const lifts = (weekdays: number[]) => buildWeek({ ...START, weekdays }).filter((d) => d.day_type === 'lift').map((d) => d.weekday)
  expect(lifts([1, 2, 3, 4, 5])).toEqual([1, 3, 5])
  const all = lifts([0, 1, 2, 3, 4, 5, 6])
  expect(all).toHaveLength(3)
  for (const d of all) expect(all).not.toContain((d + 1) % 7)
  expect(lifts([2])).toEqual([2])
})
