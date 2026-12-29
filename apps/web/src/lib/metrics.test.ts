import { describe, expect, test } from 'vitest'

import type { DailyLog, Meal, WearableRecord, Workout } from './db'
import { adherencePct, dayAverage, sleepSummary, estimateKcal, foodMemory, frequentPortions, kcalDayAverage, movingAverage, setsByMuscle, streak, weightDelta } from './metrics'

const log = (date: string, fields: Partial<DailyLog> = {}): DailyLog =>
  ({ date, updated_at: '', ...fields })

describe('movingAverage', () => {
  test('ignores missing days instead of treating them as zero', () => {
    expect(movingAverage([80, null, 82, undefined])).toBe(81)
  })

  test('returns null when nothing was logged', () => {
    expect(movingAverage([null, undefined])).toBeNull()
  })
})

describe('adherencePct', () => {
  const dates = ['2026-01-01', '2026-01-02', '2026-01-03', '2026-01-04']

  test('counts only days that reached the goal', () => {
    const logs = [log(dates[0]!, { protein_g: 150 }), log(dates[1]!, { protein_g: 100 })]
    expect(adherencePct(logs, dates, 140)).toBe(25)
  })

  test('a day exactly at the goal counts', () => {
    expect(adherencePct([log(dates[0]!, { protein_g: 140 })], [dates[0]!], 140)).toBe(100)
  })

  test('empty window is 0, not NaN', () => {
    expect(adherencePct([], [], 140)).toBe(0)
  })
})

describe('streak', () => {
  const week = ['2026-01-01', '2026-01-02', '2026-01-03', '2026-01-04']

  test('counts consecutive days back from today', () => {
    expect(streak(new Set(['2026-01-02', '2026-01-03', '2026-01-04']), week)).toBe(3)
  })

  test('today not logged yet does not break yesterday-based streak', () => {
    expect(streak(new Set(['2026-01-02', '2026-01-03']), week)).toBe(2)
  })

  test('a gap ends the streak', () => {
    expect(streak(new Set(['2026-01-01', '2026-01-04']), week)).toBe(1)
  })

  test('nothing logged is 0', () => {
    expect(streak(new Set(), week)).toBe(0)
  })
})

describe('setsByMuscle', () => {
  test('credits every worked group with the session sets', () => {
    const workouts: Workout[] = [
      { id: '1', date: '2026-01-01', type: 'resistance', sets_total: 6, muscle_groups: ['chest', 'back'] },
      { id: '2', date: '2026-01-02', type: 'resistance', sets_total: 4, muscle_groups: ['chest'] },
      { id: '3', date: '2026-01-03', type: 'walk', sets_total: null, muscle_groups: [] },
    ]
    expect(setsByMuscle(workouts)).toEqual({ chest: 10, back: 6 })
  })

  test('hareket setleri varsa seansin toplami her bolgeye yazilmaz', () => {
    const set = (exercise_id: string, set_no: number) => ({ id: `${exercise_id}${set_no}`, exercise_id, set_no, weight_kg: 50, reps: 12, done_at: null })
    const workouts: Workout[] = [
      {
        id: '1', date: '2026-01-01', type: 'resistance', sets_total: 3, muscle_groups: ['bacak', 'karın'],
        sets: [set('Leg_Press', 1), set('Leg_Press', 2), set('Ab_Crunch_Machine', 1)],
      },
    ]
    expect(setsByMuscle(workouts)).toEqual({ bacak: 2, karın: 1 })
  })
})

describe('weightDelta', () => {
  test('compares first and last logged weight', () => {
    expect(weightDelta([log('2026-01-01', { weight_kg: 83 }), log('2026-01-07', { weight_kg: 82.4 })])).toBe(-0.6)
  })

  test('needs at least two weigh-ins', () => {
    expect(weightDelta([log('2026-01-01', { weight_kg: 83 })])).toBeNull()
  })
})

describe('dayAverage', () => {
  const rec = (date: string, metric: string, value: number): WearableRecord =>
    ({ id: `${date}:${metric}`, date, metric, value, source: 'health_connect', synced_at: '' })

  test('averages only the requested metric', () => {
    expect(dayAverage([rec('2026-09-09', 'resting_hr', 60), rec('2026-09-10', 'resting_hr', 70), rec('2026-09-10', 'steps', 5000)], 'resting_hr')).toBe(65)
  })

  test('returns null when the watch was never worn', () => {
    expect(dayAverage([rec('2026-09-10', 'steps', 5000)], 'resting_hr')).toBeNull()
  })
})

describe('estimateKcal', () => {
  const workout = (fields: Partial<Workout>): Workout =>
    ({ id: '1', date: '2026-09-10', type: 'resistance', muscle_groups: [], ...fields })

  test('MET x kilo x saat', () => {
    // Direnc 5 MET, 100 kg, 60 dk -> 500 kcal
    expect(estimateKcal(workout({ duration_min: 60 }), 100)).toBe(500)
    expect(estimateKcal(workout({ type: 'walk', duration_min: 30 }), 100)).toBe(175)
  })

  test('kilo veya sure yoksa tahmin uretmez', () => {
    expect(estimateKcal(workout({ duration_min: 60 }), null)).toBeNull()
    expect(estimateKcal(workout({ duration_min: null }), 100)).toBeNull()
  })
})

describe('frequentPortions', () => {
  test('en sik girilen porsiyonlari one alir', () => {
    expect(frequentPortions([25, 25, 25, 50, 50, 12])).toEqual([10, 25, 50])
  })

  test('gecmis yoksa varsayilana duser', () => {
    expect(frequentPortions([])).toEqual([30, 35, 40])
    expect(frequentPortions([null, undefined, 0])).toEqual([30, 35, 40])
  })
})

describe('foodMemory', () => {
  const meal = (over: Partial<Meal> = {}): Meal => ({
    id: crypto.randomUUID(),
    date: '2026-09-13',
    time: '12:00',
    protein_g: 30,
    kcal: 400,
    note: 'tavuk',
    estimated: false,
    ...over,
  })

  test('ayni yiyecegin medyan degerini hatirlar, uc degeri kacirmaz', () => {
    expect(
      foodMemory([
        meal({ protein_g: 30, kcal: 400 }),
        meal({ protein_g: 35, kcal: 420 }),
        meal({ protein_g: 200, kcal: 5000 }),
      ]),
    ).toEqual([{ name: 'tavuk', protein_g: 35, kcal: 420, times: 3 }])
  })

  test('cift sayida kayitta iki ortanca ortalanir', () => {
    expect(foodMemory([meal({ protein_g: 20 }), meal({ protein_g: 30 })])[0]?.protein_g).toBe(25)
  })

  test('isim buyuk-kucuk harf ve bosluk farkindan bolunmez', () => {
    expect(foodMemory([meal({ note: ' Tavuk ' }), meal({ note: 'tavuk' })])[0]?.times).toBe(2)
  })

  test('cok parcali ogunden ogrenmez - protein hangi parcanin belli degil', () => {
    expect(foodMemory([meal({ note: 'tavuk, pilav' })])).toEqual([])
  })

  test('proteinsiz ve notsuz kayitlari atar', () => {
    expect(foodMemory([meal({ protein_g: null }), meal({ note: null }), meal({ note: '  ' })])).toEqual([])
  })

  test('siklik sirasina koyar ve limitle keser', () => {
    const names = foodMemory(
      [meal({ note: 'yumurta' }), meal({ note: 'tavuk' }), meal({ note: 'tavuk' })],
      1,
    ).map((f) => f.name)
    expect(names).toEqual(['tavuk'])
  })

  test('kcal hic girilmemisse null kalir, sifira dusmez', () => {
    expect(foodMemory([meal({ kcal: null })])[0]?.kcal).toBeNull()
  })
})

describe('kcalDayAverage', () => {
  const meal = (date: string, kcal: number | null): Meal =>
    ({ id: `${date}:${kcal}`, date, time: '12:00', protein_g: null, kcal, note: null, estimated: false })

  test('gunluk toplamlarin ortalamasi - ogun sayisi degil gun sayisi', () => {
    const meals = [meal('2026-10-01', 500), meal('2026-10-01', 1500), meal('2026-10-02', 2400)]
    expect(kcalDayAverage(meals)).toBe(2200)
  })

  test('kcal girilmemis gun ortalamaya 0 olarak girmez', () => {
    expect(kcalDayAverage([meal('2026-10-01', 2000), meal('2026-10-02', null)])).toBe(2000)
  })

  test('hic kcal yoksa null', () => {
    expect(kcalDayAverage([])).toBeNull()
    expect(kcalDayAverage([meal('2026-10-01', null)])).toBeNull()
  })
})

describe('sleepSummary', () => {
  const rec = (date: string, value: number, source = 'health_connect'): WearableRecord =>
    ({ id: `${date}:${source}`, date, metric: 'sleep_min', value, source, synced_at: '' })

  test('averages nights in hours and counts nights under 6 h', () => {
    const r = sleepSummary([rec('2026-10-08', 304), rec('2026-10-09', 293), rec('2026-10-11', 436), rec('2026-10-12', 450)])
    expect(r).toEqual({ avgHours: 6.2, shortNights: 2, nights: 4 })
  })

  test('takes one value per night when two sources report it', () => {
    const r = sleepSummary([rec('2026-10-12', 450), rec('2026-10-12', 300, 'samsung')])
    expect(r).toEqual({ avgHours: 7.5, shortNights: 0, nights: 1 })
  })

  test('returns null without sleep data', () => {
    expect(sleepSummary([{ ...rec('2026-10-12', 5000), metric: 'steps' }])).toBeNull()
  })
})
