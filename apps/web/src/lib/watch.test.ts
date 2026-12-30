import { beforeEach, describe, expect, it, vi } from 'vitest'

const { checkUpdate, version } = vi.hoisted(() => ({
  checkUpdate: vi.fn(),
  version: vi.fn(async () => ({ versionName: '0.15.0', versionCode: 1500 })),
}))

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => true },
  registerPlugin: () => ({ checkUpdate, version }),
}))

import { autoCheckPhoneUpdate, parseWatchRecords } from './watch'

const store = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
})

const line = (date: string, metrics: Record<string, unknown>, ts: number): string =>
  JSON.stringify({ date, metrics: JSON.stringify(metrics), ts })

describe('parseWatchRecords', () => {
  it('groups a day into one metrics write', () => {
    expect(parseWatchRecords([line('2026-09-14', { watch_hr_bpm: 71 }, 1)])).toEqual([
      { date: '2026-09-14', metrics: { watch_hr_bpm: 71 } },
    ])
  })

  it('keeps the newest reading when the watch sent a metric twice', () => {
    const raw = [line('2026-09-14', { watch_hr_bpm: 71 }, 1), line('2026-09-14', { watch_hr_bpm: 88 }, 2)]
    expect(parseWatchRecords(raw)).toEqual([{ date: '2026-09-14', metrics: { watch_hr_bpm: 88 } }])
  })

  it('does not let a late-arriving older record overwrite a newer one', () => {
    const raw = [line('2026-09-14', { watch_hr_bpm: 88 }, 2), line('2026-09-14', { watch_hr_bpm: 71 }, 1)]
    expect(parseWatchRecords(raw)).toEqual([{ date: '2026-09-14', metrics: { watch_hr_bpm: 88 } }])
  })

  it('separates days', () => {
    const raw = [line('2026-09-13', { watch_hr_bpm: 60 }, 1), line('2026-09-14', { watch_hr_bpm: 70 }, 2)]
    expect(parseWatchRecords(raw)).toEqual([
      { date: '2026-09-13', metrics: { watch_hr_bpm: 60 } },
      { date: '2026-09-14', metrics: { watch_hr_bpm: 70 } },
    ])
  })

  it('drops garbage instead of poisoning the day', () => {
    const raw = [
      'not json',
      line('14.09.2026', { watch_hr_bpm: 70 }, 1),
      line('2026-09-14', { watch_hr_bpm: 'high' }, 2),
      line('2026-09-14', { watch_hr_bpm: Number.NaN }, 3),
      line('2026-09-14', { watch_hr_bpm: 70 }, 4),
    ]
    expect(parseWatchRecords(raw)).toEqual([{ date: '2026-09-14', metrics: { watch_hr_bpm: 70 } }])
  })

  it('an all-garbage queue writes nothing', () => {
    expect(parseWatchRecords(['{}', 'null'])).toEqual([])
  })
})

/**
 * Gunde bir kontrol: kullaniciyi rahatsiz etmemek icin. Kapi bozulursa ya her acilista ag
 * isi yapilir ya da gercek bir guncelleme bir gun boyunca gorulmez.
 */
describe('autoCheckPhoneUpdate', () => {
  beforeEach(() => {
    store.clear()
    checkUpdate.mockReset()
  })

  it('kurulu surum degisince onbellegi atar - kurulan guncelleme bant olarak kalmaz', async () => {
    checkUpdate.mockResolvedValue({ state: 'available', versionName: '0.16.0' })
    await autoCheckPhoneUpdate()
    version.mockResolvedValueOnce({ versionName: '0.16.0', versionCode: 1600 })
    checkUpdate.mockResolvedValue({ state: 'upToDate' })
    expect(await autoCheckPhoneUpdate()).toEqual({ state: 'upToDate' })
    expect(checkUpdate).toHaveBeenCalledTimes(2)
  })

  it('asks once, then serves the cached answer for a day', async () => {
    checkUpdate.mockResolvedValue({ state: 'available', versionName: '0.16.0' })
    expect(await autoCheckPhoneUpdate()).toEqual({ state: 'available', versionName: '0.16.0' })
    expect(await autoCheckPhoneUpdate()).toEqual({ state: 'available', versionName: '0.16.0' })
    expect(checkUpdate).toHaveBeenCalledTimes(1)
  })

  it('asks again once the day is over', async () => {
    checkUpdate.mockResolvedValue({ state: 'upToDate' })
    await autoCheckPhoneUpdate()
    store.set('phone_update', JSON.stringify({ at: Date.now() - 25 * 60 * 60 * 1000, result: { state: 'upToDate' } }))
    await autoCheckPhoneUpdate()
    expect(checkUpdate).toHaveBeenCalledTimes(2)
  })

  it('does not cache a failed check - no network must not hide an update for a day', async () => {
    checkUpdate.mockResolvedValue({ state: 'blocked', reason: 'manifest indirilemedi' })
    await autoCheckPhoneUpdate()
    await autoCheckPhoneUpdate()
    expect(checkUpdate).toHaveBeenCalledTimes(2)
  })

  it('survives a corrupted cache entry instead of throwing', async () => {
    store.set('phone_update', 'not json')
    checkUpdate.mockResolvedValue({ state: 'upToDate' })
    expect(await autoCheckPhoneUpdate()).toEqual({ state: 'upToDate' })
  })
})

describe('parseWatchSets / ids', () => {
  it('keeps only valid set records and ignores metric lines', async () => {
    const { parseWatchSets, watchSetId, watchWorkoutId } = await import('./watch')
    const good = JSON.stringify({ kind: 'set', date: '2026-10-05', exercise_id: 'Leg_Press', set_no: 1, reps: 12, weight_kg: 35, done_at: '2026-10-05T07:00:00Z', ts: 1 })
    const bad = [line('2026-10-05', { watch_hr_bpm: 70 }, 1), 'x', JSON.stringify({ kind: 'set', date: '2026-10-05', set_no: 1 }), JSON.stringify({ kind: 'set', date: 'bad', exercise_id: 'a', set_no: 0 })]
    expect(parseWatchSets([good, ...bad])).toEqual([
      { date: '2026-10-05', exercise_id: 'Leg_Press', set_no: 1, reps: 12, weight_kg: 35, done_at: '2026-10-05T07:00:00Z' },
    ])
    const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
    expect(watchWorkoutId('2026-10-05')).toMatch(UUID)
    expect(watchSetId('2026-10-05', 'Leg_Press', 1)).toMatch(UUID)
    expect(watchSetId('2026-10-05', 'Leg_Press', 1)).not.toBe(watchSetId('2026-10-05', 'Leg_Press', 2))
    expect(watchSetId('2026-10-05', 'Leg_Press', 1)).not.toBe(watchSetId('2026-10-05', 'Butterfly', 1))
  })
})

describe('mergeWatchSets', () => {
  const date = '2026-12-30'
  const set = (set_no: number, weight_kg: number, exercise_id = 'Leg_Extensions') =>
    ({ date, exercise_id, set_no, reps: 12, weight_kg, done_at: null })

  it('opens an approved session with totals and Turkish groups', async () => {
    const { mergeWatchSets, watchWorkoutId } = await import('./watch')
    expect(mergeWatchSets(date, [], [set(1, 65), set(2, 70)])).toMatchObject({
      id: watchWorkoutId(date), needs_review: false, sets_total: 2, reps_total: 24, muscle_groups: ['bacak'],
    })
  })

  it('writes into the phone session: same set updated in place, others kept', async () => {
    const { mergeWatchSets } = await import('./watch')
    const { date: _d, ...phone } = set(1, 60)
    const { date: _e, ...other } = set(1, 45, 'Butterfly')
    const day = [
      { id: 'swim', date, type: 'cardio' as const, muscle_groups: [] },
      { id: 'phone', date, type: 'resistance' as const, muscle_groups: [], sets: [{ ...phone, id: 'a' }, { ...other, id: 'b' }] },
    ]
    const w = mergeWatchSets(date, day, [set(1, 65)])
    expect(w.id).toBe('phone')
    expect(w.sets!.map((s) => [s.id, s.weight_kg])).toEqual([['a', 65], ['b', 45]])
  })
})
