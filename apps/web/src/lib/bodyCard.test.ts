import { expect, test } from 'vitest'

import { cardPath, insets, trace, widest } from './bodyCard'

const body = { step: 4, rows: Array.from({ length: 40 }, (_, i): [number, number] | null => (i < 20 ? [100, 200] : i < 30 ? [120, 260] : null)) }

test('the outline is read from the alpha of a small drawing', () => {
  const rgba = new Uint8ClampedArray(4 * 2 * 4)
  rgba[1 * 4 + 3] = 255
  rgba[2 * 4 + 3] = 255
  expect(trace(rgba, 4, 4)).toEqual({ step: 4, rows: [[4, 12], null] })
})

test('the card keeps off the body, on either side, but never gets too narrow for its text', () => {
  const right = insets(body, 'right', 190, 168)
  expect(right[5]).toBeCloseTo(16)
  expect(right[25]).toBeCloseTo(50) // 76 isterdi, yazi icin 118 kalir
  expect(right[39]).toBe(0)
  expect(insets(body, 'left', 0, 168)[5]).toBeCloseTo(50)
  // Gecis yumusak: genisleyen yerin ustunde de vucuda binmez.
  expect(right[19]!).toBeGreaterThanOrEqual(16)
  expect(widest(right, 4, 60, 110)).toBeCloseTo(50)
})

test('every shape has the same commands, so one can glide into another', () => {
  const list = insets(body, 'right', 190, 168)
  const shape = (d: string) => d.replace(/[\d. -]+/g, '')
  const a = cardPath(list, 4, 20, 168, 120, 'right')
  expect(a).not.toMatch(/NaN|undefined/)
  expect(shape(a)).toBe(shape(cardPath(list, 4, 0, 168, 230, 'left')))
})
