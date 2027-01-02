import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { NOTES } from '../data/guideNotes'
import { EQUIPMENT, MUSCLE } from '../ui/Exercises'
import { alternatives, applyCatalog, byMuscle, EXERCISES, find, mediaUrl, search } from './exercises'
import { parseFavorites } from './favorites'
import { MORE_MOVES } from './figure/moreMoves'
import { MOVES } from './figure/moves'
import { guideCatalog } from './guideCatalog'
import { shortName } from './shortNames'

const own = EXERCISES
beforeAll(() => { applyCatalog({ exercises: guideCatalog(own) }) })
afterAll(() => { applyCatalog({ exercises: own }) })
const ids = (list: { id: string }[]): string[] => list.map((e) => e.id)

describe('kilavuz katalogu', () => {
  test('her hareketin figuru, iki hatasi, uyarisi ve kendi resmi var; kimlikler tek', () => {
    expect(ids(EXERCISES).sort()).toEqual([...Object.keys(MOVES), ...Object.keys(MORE_MOVES)].sort())
    expect(Object.keys(NOTES).sort()).toEqual(ids(EXERCISES).sort())
    for (const e of EXERCISES) {
      expect(new Set(e.mistakes).size, e.id).toBe(2)
      expect(e.cue, e.id).not.toBe('')
      expect(e.instructions.length, e.id).toBeGreaterThanOrEqual(3)
      expect(mediaUrl(e.media[0]!, 'woman')).toBe(`thumbs/${e.id}-woman.webp`)
    }
  })

  test('kisiye ozel isaret ve not kalmaz', () => {
    expect(EXERCISES.some((e) => e.avoid)).toBe(false)
    expect(JSON.stringify(EXERCISES)).not.toMatch(/\b(dean|tansiyon)|diesel|life fitness|githubusercontent/i)
    expect(ids(alternatives('Seated_Leg_Curl'))).toContain('Romanian_Deadlift')
  })

  test('her hareket bir bolge ve bir alet suzgecinde cikar', () => {
    const [areas, tools] = [MUSCLE, EQUIPMENT].map((m) => Object.values(m).flatMap((v) => v ?? []))
    for (const e of EXERCISES) {
      expect(areas, e.id).toContain(e.primary[0])
      expect(tools, e.id).toContain(e.equipment)
    }
  })

  test('kisa adlar dar listeye sigar ve karismaz', () => {
    const all = EXERCISES.map(shortName)
    for (const [name, detail] of all) expect(Math.max(name.length, detail.length), `${name} / ${detail}`).toBeLessThanOrEqual(14)
    expect(new Set(all.map((s) => s.join('|'))).size).toBe(EXERCISES.length)
  })
})

test('arama kas, alet ve halk adiyla da bulur; adi tutan one gecer', () => {
  expect(ids(search('pazı'))).toContain('Hammer_Curls')
  expect(ids(search('dambıl göğüs'))).toContain('Dumbbell_Flyes')
  expect(ids(search('dambıl göğüs'))).not.toContain('Leg_Press')
  expect(ids(search('çömelme'))).toContain('Barbell_Squat')
  expect(search('plank')[0]!.name).toMatch(/plank/i)
  expect(search('zzz')).toEqual([])
})

test('kasa dokununca yardimci calisan hareketler de gelir', () => {
  const list = byMuscle('triceps', { includeSecondary: true })
  expect(ids(list)).toEqual(expect.arrayContaining(['Triceps_Pushdown', 'Pushups']))
  expect(find('Pushups')!.primary).not.toContain('triceps')
})

test('kaydedilenler: bozuk kayit listeyi dusurmez', () => {
  expect(parseFavorites('["Plank",3]')).toEqual(['Plank'])
  for (const bad of [null, '{', '{}', 'null']) expect(parseFavorites(bad)).toEqual([])
})
