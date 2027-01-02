import { expect, test } from 'vitest'

import { parseLook, ramp } from './muscleLook'

test('a saved look comes back; missing or broken parts fall to the default, extremes are held in range', () => {
  const base = parseLook(null)
  expect(base).toEqual({ opacity: 1, glow: 0.5, glass: false, body: 'man' })
  expect(parseLook('{"opacity":0.6,"glow":0,"glass":true,"body":"woman"}')).toEqual({ opacity: 0.6, glow: 0, glass: true, body: 'woman' })
  expect(parseLook('{"opacity":0,"glow":9}')).toEqual({ opacity: 0.3, glow: 1, glass: false, body: 'man' })
  for (const bad of ['{', 'null', '{"opacity":"1","glow":null,"glass":1,"body":"cat"}']) expect(parseLook(bad), bad).toEqual(base)
})

test('the harder a muscle works the darker its colour, never jumping', () => {
  const steps = Array.from({ length: 11 }, (_, i) => ramp(200, i / 10))
  expect(steps[5]).toBe(200)
  for (let i = 1; i < steps.length; i++) {
    expect(steps[i]!).toBeLessThan(steps[i - 1]!)
    expect(steps[i - 1]! - steps[i]!).toBeLessThan(30)
  }
})
