import { describe, expect, test } from 'vitest'

import map from '../data/muscleMap.json'
import { muscleTitle } from './muscleHeat'
import { muscleAt } from './muscleMap'

describe('muscleAt', () => {
  test('a tap finds the muscle under it on both sides', () => {
    expect(muscleAt('front', 0.35, 0.24)).toBe('chest')
    expect(muscleAt('front', 0.5, 0.36)).toBe('abdominals')
    expect(muscleAt('front', 0.36, 0.6)).toBe('quadriceps')
    expect(muscleAt('back', 0.36, 0.5)).toBe('glutes')
    expect(muscleAt('back', 0.36, 0.64)).toBe('hamstrings')
  })

  test('the head, the gap beside the body and points outside are no muscle', () => {
    expect(muscleAt('front', 0.5, 0.05)).toBeNull()
    expect(muscleAt('front', 0.02, 0.8)).toBeNull()
    expect(muscleAt('front', 1, 1)).toBeNull()
    expect(muscleAt('front', -0.1, 0.3)).toBeNull()
  })

  test('every muscle on the map has a Turkish name', () => {
    for (const m of map.muscles) expect(muscleTitle(m).toLowerCase(), m).not.toBe(m)
  })
})
