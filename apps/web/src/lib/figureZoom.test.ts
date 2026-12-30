import { expect, test } from 'vitest'

import { FIT, MAX_ZOOM, pan, pinch, stickSpeed } from './figureZoom'

test('the spot between the fingers stays under them while it grows', () => {
  const z = pinch(FIT, 2, -80, -80, 320)
  expect(z).toEqual({ scale: 2, y: 80 })
  // Ayni nokta: ekranda -80 = kayma + (-80 * olcek).
  expect(z.y + -80 * z.scale).toBe(-80)
})

test('the stick turns both ways, gently near the middle', () => {
  expect(stickSpeed(0)).toBe(0)
  expect(stickSpeed(-1)).toBe(-stickSpeed(1))
  expect(stickSpeed(0.5)).toBeLessThan(stickSpeed(1) / 2)
})

test('moving both fingers carries the figure along', () => {
  expect(pinch({ scale: 2, y: 0 }, 1, 0, 50, 320)).toEqual({ scale: 2, y: 50 })
})

test('it never shrinks below the full figure nor grows past the limit', () => {
  expect(pinch({ scale: 2, y: 120 }, 0.1, 0, 0, 320)).toEqual({ scale: 1, y: expect.closeTo(0) })
  expect(pinch(FIT, 9, 0, 0, 320).scale).toBe(MAX_ZOOM)
})

test('the head and the feet stop at the edge of the frame', () => {
  expect(pan({ scale: 2, y: 900 }, 320).y).toBe(160)
  expect(pan({ scale: 2, y: -900 }, 320).y).toBe(-160)
})
