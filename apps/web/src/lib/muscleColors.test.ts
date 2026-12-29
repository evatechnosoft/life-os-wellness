import { expect, test } from 'vitest'

import { parseColors, withColor } from './muscleColors'

const base = parseColors(null)

test('worked is red, affected orange, due green, the touched muscle blue', () => {
  expect(base).toMatchObject({ work: 'red', assist: 'orange', due: 'green', pick: 'blue' })
})

test('a free colour is simply taken, a used one swaps places', () => {
  expect(withColor(base, 'work', 'pink')).toEqual({ ...base, work: 'pink' })
  expect(withColor(base, 'work', 'green')).toEqual({ ...base, work: 'green', due: 'red' })
  expect(withColor(base, 'work', 'red')).toEqual(base)
})

test('a saved choice comes back; a broken, partial or doubled one does not', () => {
  const saved = withColor(base, 'due', 'yellow')
  expect(parseColors(JSON.stringify(saved))).toEqual(saved)
  for (const bad of ['{', 'null', '{"work":"pink"}', JSON.stringify({ ...base, work: 'toString' }), JSON.stringify({ ...base, work: 'green' })]) {
    expect(parseColors(bad), bad).toEqual(base)
  }
})
