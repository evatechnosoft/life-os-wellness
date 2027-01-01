import { describe, expect, it } from 'vitest'

import type { Workout } from './db'
import { buildWorkout, bump, fromServer, musclesFor, prefill, swapRows, type LogRow, typeWeight } from './sessionLog'

let n = 0
const id = () => `id-${++n}`

const past: Workout[] = [
  {
    id: 'w1', date: '2026-09-14', type: 'resistance', muscle_groups: [],
    sets: [
      { id: 's1', exercise_id: 'Leg_Press', set_no: 1, weight_kg: 80, reps: 12, done_at: null },
    ],
  },
  {
    id: 'w2', date: '2026-09-21', type: 'resistance', muscle_groups: [],
    sets: [
      { id: 's2', exercise_id: 'Leg_Press', set_no: 1, weight_kg: 90, reps: 12, done_at: null },
      { id: 's3', exercise_id: 'Leg_Press', set_no: 2, weight_kg: 95, reps: 10, done_at: null },
    ],
  },
]

describe('prefill', () => {
  it('her hareket icin plandaki set sayisi kadar satir, son seansin degeriyle', () => {
    const rows = prefill([{ id: 'Leg_Press', sets: 3 }], past, '2026-09-25', id)
    expect(rows.map((r) => [r.set_no, r.weight_kg, r.reps])).toEqual([
      [1, 90, 12],
      [2, 95, 10],
      // gecen sefer 2 set vardi: ucuncu set son setin degerini alir
      [3, 95, 10],
    ])
    expect(rows.every((r) => r.done_at === null)).toBe(true)
  })

  it('bugunku ve gelecekteki seans "gecen sefer" sayilmaz', () => {
    const rows = prefill([{ id: 'Leg_Press', sets: 1 }], past, '2026-09-21', id)
    expect(rows[0]?.weight_kg).toBe(80)
  })

  it('hic yapilmamis hareket bos baslar, set sayisi yoksa 3', () => {
    const rows = prefill([{ id: 'Dead_Bug' }], past, '2026-09-25', id)
    expect(rows).toHaveLength(3)
    expect(rows[0]).toMatchObject({ exercise_id: 'Dead_Bug', weight_kg: null, reps: null })
  })
})

describe('bump', () => {
  const row: LogRow = { id: 'r', exercise_id: 'x', set_no: 1, weight_kg: 45, reps: 12, done_at: null }

  it('agirlik 2.5 kg adimla, tekrar 1 adimla degisir', () => {
    expect(bump(row, 'weight_kg', 1).weight_kg).toBe(47.5)
    expect(bump(row, 'reps', -1).reps).toBe(11)
  })

  it('sifirin altina inmez, bos alan 0dan baslar', () => {
    expect(bump({ ...row, weight_kg: 0 }, 'weight_kg', -1).weight_kg).toBe(0)
    expect(bump({ ...row, reps: null }, 'reps', 1).reps).toBe(1)
  })
})

describe('musclesFor', () => {
  it('katalog kaslarini BodyPicker gruplarina cevirir, tekrarsiz', () => {
    expect(musclesFor(['Leg_Press', 'Machine_Bicep_Curl', 'Machine_Triceps_Extension']).sort()).toEqual(['bacak', 'kol'])
  })

  it('bilinmeyen hareket sessizce atlanir', () => {
    expect(musclesFor(['Yok_Boyle_Hareket'])).toEqual([])
  })
})

describe('buildWorkout', () => {
  const rows: LogRow[] = [
    { id: 'a', exercise_id: 'Leg_Press', set_no: 1, weight_kg: 90, reps: 12, done_at: '2026-09-25T08:00:00Z' },
    { id: 'b', exercise_id: 'Leg_Press', set_no: 2, weight_kg: 95, reps: 10, done_at: '2026-09-25T08:03:00Z' },
    { id: 'c', exercise_id: 'Leg_Press', set_no: 3, weight_kg: 95, reps: 10, done_at: null },
  ]

  it('yalniz yapilan setler gider; toplamlar ve kas gruplari turetilir, onayli', () => {
    const w = buildWorkout('w9', '2026-09-25', rows, undefined)
    expect(w).toMatchObject({
      id: 'w9', date: '2026-09-25', type: 'resistance',
      sets_total: 2, reps_total: 22, needs_review: false, muscle_groups: ['bacak'],
    })
    expect(w.sets?.map((s) => s.id)).toEqual(['a', 'b'])
  })

  it('saatin buldugu seansin suresini ve notunu korur', () => {
    const base: Workout = {
      id: 'watch', date: '2026-09-25', type: 'cardio', duration_min: 52, muscle_groups: [],
      needs_review: true, notes: 'saat: Kuvvet antrenmanı',
    }
    const w = buildWorkout('watch', '2026-09-25', rows, base)
    expect(w).toMatchObject({ id: 'watch', type: 'resistance', duration_min: 52, notes: 'saat: Kuvvet antrenmanı' })
  })
})

describe('isinma / rampa setleri', () => {
  it('warmup kadar satir calisma setlerinden once gelir, ilk calisma agirligindan kademeli', () => {
    const rows = prefill([{ id: 'Leg_Press', sets: 2, warmup: 2 }], past, '2026-09-25', id)
    expect(rows.map((r) => [r.warmup ?? false, r.weight_kg, r.reps])).toEqual([
      [true, 45, 8], // %50 x 8
      [true, 67.5, 5], // %75 x 5, 2.5'e yuvarli
      [false, 90, 12],
      [false, 95, 10],
    ])
  })

  it('tek hafif set %60 x 8; gecmis yoksa agirlik bos', () => {
    const light = prefill([{ id: 'Leg_Press', sets: 1, warmup: 1 }], past, '2026-09-25', id)
    expect([light[0]?.weight_kg, light[0]?.reps]).toEqual([55, 8])
    const fresh = prefill([{ id: 'Dead_Bug', sets: 1, warmup: 1 }], past, '2026-09-25', id)
    expect(fresh[0]?.warmup && fresh[0]?.weight_kg).toBeNull()
  })

  it('isinma seti isaretlense de seansa ve sunucuya gitmez', () => {
    const rows = prefill([{ id: 'Leg_Press', sets: 1, warmup: 1 }], past, '2026-09-25', id)
      .map((r) => ({ ...r, done_at: '2026-09-25T08:00:00Z' }))
    const w = buildWorkout('w', '2026-09-25', rows, undefined)
    expect(w.sets_total).toBe(1)
    expect(w.sets?.every((s) => !('warmup' in s))).toBe(true)
  })
})

describe('fromServer', () => {
  const plan = [{ id: 'Leg_Press', sets: 2 }, { id: 'Butterfly', sets: 2 }]
  const saved = [
    { id: 's2', exercise_id: 'Leg_Press', set_no: 2, weight_kg: 35, reps: 12, done_at: '2026-10-02T09:10:00Z' },
    { id: 's1', exercise_id: 'Leg_Press', set_no: 1, weight_kg: 35, reps: 12, done_at: '2026-10-02T09:05:00Z' },
  ]
  let n = 0
  const rows = fromServer(plan, saved, [], '2026-10-02', () => `new${++n}`)

  it('keeps saved sets with their own ids, in set order', () => {
    expect(rows.slice(0, 2).map((r) => r.id)).toEqual(['s1', 's2'])
  })

  it('prefills only the plan exercises that have no saved set', () => {
    const rest = rows.slice(2)
    expect(rest.every((r) => r.exercise_id === 'Butterfly' && r.done_at === null)).toBe(true)
    expect(rest).toHaveLength(2)
  })

  it('a saved set without done_at still counts as done (so a later save keeps it)', () => {
    const r = fromServer(plan, [{ ...saved[0]!, done_at: null }], [], '2026-09-25', () => 'x')
    expect(r[0]?.done_at).not.toBeNull()
    expect(buildWorkout('w', '2026-09-25', r, undefined).sets).toHaveLength(1)
  })

  it('keeps a saved exercise that is not in the plan', () => {
    const extra = fromServer(plan, [{ ...saved[0]!, exercise_id: 'Calf' }], [], '2026-10-02', () => 'x')
    expect(extra[0]?.exercise_id).toBe('Calf')
    expect(extra).toHaveLength(5)
  })
})

it('swapRows keeps the ticked set and puts the new exercise in the same place', () => {
  const row = (id: string, exercise_id: string, done: boolean): LogRow =>
    ({ id, exercise_id, set_no: 1, weight_kg: 50, reps: 12, done_at: done ? '2026-12-30T10:00:00Z' : null })
  let n = 0
  const rows = swapRows([row('a', 'x', true), row('b', 'x', false), row('c', 'z', false)], 'x', { id: 'y', sets: 1 }, [], '2026-12-30', () => `new${n++}`)
  expect(rows.map((r) => `${r.id}:${r.exercise_id}`)).toEqual(['a:x', 'new0:y', 'c:z'])
  const ramp: LogRow = { ...row('w', 'x', true), warmup: true }
  expect(swapRows([ramp, row('b', 'x', false)], 'x', { id: 'y', sets: 1 }, [], '2026-12-30', () => 'new').map((r) => r.id)).toEqual(['new'])
})

it('a typed weight also fills the next empty sets of that move, never a done or filled one', () => {
  const row = (id: string, weight_kg: number | null, done_at: string | null = null, exercise_id = 'Leg_Press'): LogRow => ({ id, exercise_id, set_no: 1, weight_kg, reps: 12, done_at })
  const rows = [row('a', null, 'x'), row('b', null), row('c', null), row('d', 30), row('e', null, null, 'Butterfly')]
  expect(typeWeight(rows, 1, 50).map((r) => r.weight_kg)).toEqual([null, 50, 50, 30, null])
})

it('a first session starts from the plan reps', () => {
  expect(prefill([{ id: 'Leg_Press', sets: 1, reps: 12 }], [], '2027-01-04', () => 'id')[0]).toMatchObject({ weight_kg: null, reps: 12 })
})
