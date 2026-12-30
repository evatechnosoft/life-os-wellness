import { expect, test } from 'vitest'

import regions from '../data/muscleRegions.json'
import { type Frame, muscleAt, paintBody, paintLit, readCores, readIds } from './muscleFrame'
import { muscleTitle } from './muscleHeat'

const id = (muscle: string): number => regions.indexOf(muscle) + 1

/** 100x100: solda gogus, sagda kanat, arasi ve disi bos. */
const frame: Frame = { width: 100, height: 100, body: new Uint8ClampedArray(40_000).fill(128), ids: new Uint8Array(10_000), cores: new Uint8Array(0) }
for (let y = 20; y < 40; y++) {
  frame.ids.fill(id('chest'), y * 100 + 20, y * 100 + 40)
  frame.ids.fill(id('lats'), y * 100 + 60, y * 100 + 80)
}
frame.cores = readCores(frame.ids, 100)

test('a tap finds the muscle under it, or the nearest one within a finger', () => {
  expect(muscleAt(frame, 0.3, 0.3)).toBe('chest')
  expect(muscleAt(frame, 0.7, 0.3)).toBe('lats')
  expect(muscleAt(frame, 0.44, 0.3)).toBe('chest')
  expect(muscleAt(frame, 0.56, 0.3)).toBe('lats')
})

test('empty space and points outside the figure are no muscle', () => {
  expect(muscleAt(frame, 0.5, 0.3)).toBeNull()
  expect(muscleAt(frame, 0.3, 0.9)).toBeNull()
  expect(muscleAt(frame, 1.4, 0.3)).toBeNull()
})

test('only the named muscle is painted, in its colour and strength', () => {
  const lit = paintLit(frame, { chest: { rgb: [255, 0, 0], alpha: 0.5, amount: 0.5 } })
  const [r, g, b, a] = lit.slice((30 * 100 + 30) * 4)
  expect(r).toBe(255)
  expect(g).toBe(b)
  expect(g).toBeLessThan(140)
  expect(a).toBe(64)
  expect(lit[(30 * 100 + 70) * 4 + 3]).toBe(0)
})

test('a muscle is darkest in its middle and lightens evenly to its edge', () => {
  const row = [...frame.cores.slice(30 * 100 + 20, 30 * 100 + 40)]
  expect(Math.max(...row)).toBe(255)
  expect(row[0]).toBeLessThan(40)
  expect(row).toEqual([...row].reverse())
  expect(frame.cores[30 * 100 + 50]).toBe(0)
  const lit = paintLit(frame, { chest: { rgb: [255, 0, 0], alpha: 1, amount: 1 } })
  const red = (x: number): number => lit[(30 * 100 + x) * 4]!
  expect(red(30)).toBeLessThan(red(21))
})

test('the border of a lit muscle fades into its unlit neighbour, but not into the empty outside', () => {
  const near: Frame = { ...frame, ids: frame.ids.slice(), body: frame.body.slice() }
  for (let y = 20; y < 40; y++) {
    near.ids.fill(id('lats'), y * 100 + 40, y * 100 + 60)
    near.body.fill(0, (y * 100 + 10) * 4, (y * 100 + 20) * 4)
  }
  near.cores = readCores(near.ids, 100)
  const lit = paintLit(near, { chest: { rgb: [255, 0, 0], alpha: 1, amount: 1 } })
  const alpha = (x: number): number => lit[(30 * 100 + x) * 4 + 3]!
  expect([alpha(20), alpha(30), alpha(39), alpha(40), alpha(41)]).toEqual([128, 128, 85, 43, 0])
})

test('glass thins the body, the solid look keeps it whole', () => {
  expect(paintBody(frame, false)[3]).toBe(128)
  expect(paintBody(frame, true)[3]).toBeLessThan(80)
})

test('muscle numbers survive a small rounding in the image', () => {
  expect([...readIds(new Uint8ClampedArray([0, 0, 0, 255, 11, 11, 11, 255, 179, 179, 179, 255]))]).toEqual([0, 1, 18])
})

test('every muscle on the figure has a Turkish name', () => {
  for (const m of regions) expect(muscleTitle(m).toLowerCase(), m).not.toBe(m)
})
