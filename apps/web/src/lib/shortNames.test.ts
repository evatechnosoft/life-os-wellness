import { expect, test } from 'vitest'

import { EXERCISES } from './exercises'
import { shortName } from './shortNames'

test('every exercise has a short name that fits a narrow list and is told apart from the others', () => {
  const all = EXERCISES.map(shortName)
  for (const [name, detail] of all) expect(Math.max(name.length, detail.length), `${name} / ${detail}`).toBeLessThanOrEqual(14)
  expect(new Set(all.map((s) => s.join('|'))).size).toBe(EXERCISES.length)
})

test('an exercise the table does not know keeps its full name', () => {
  expect(shortName({ ...EXERCISES[0]!, id: 'new', name: 'Yeni hareket (makine)', equipment_tr: 'makine' })).toEqual(['Yeni hareket (makine)', 'makine'])
})
