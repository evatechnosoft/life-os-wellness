import { expect, it } from 'vitest'

import { EXERCISES } from './exercises'
import { watchLibrary } from './watchLibrary'

const lib = watchLibrary(EXERCISES)

it('every exercise is in both lists', () => {
  for (const list of [lib.region, lib.gear]) {
    expect(new Set(list.flatMap(([, ids]) => ids))).toEqual(new Set(EXERCISES.map((e) => e.id)))
    expect(list.filter(([, ids]) => ids.length === 0)).toEqual([])
  }
})

it('bench holds free-weight presses, not the seated machine', () => {
  const bench = lib.gear.find(([name]) => name === 'bench')![1]
  expect(bench).toEqual(expect.arrayContaining(['Dumbbell_Bench_Press', 'Decline_Dumbbell_Bench_Press', 'Smith_Machine_Bench_Press']))
  expect(bench).not.toContain('Machine_Bench_Press')
})

// Katalog degisince: npx vitest run watchLibrary -u
it('the watch carries the current library', async () => {
  await expect(JSON.stringify(lib)).toMatchFileSnapshot('../../android/wear/src/main/assets/library.json')
})
