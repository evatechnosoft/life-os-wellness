import { describe, expect, test } from 'vitest'

import { find } from './exercises'
import { activeProgram, programDays, PROGRAMS } from './programs'
import type { WorkoutPlan } from './workoutPlan'

const asPlan = (i: number): WorkoutPlan => Object.fromEntries(programDays(PROGRAMS[i]!).map((d) => [d.weekday, d]))

describe('programs', () => {
  test.each(PROGRAMS)('$name: yedi gun, katalogdaki hareketler, sunucu sinirlari', (program) => {
    const days = programDays(program)
    expect(days.map((d) => d.weekday)).toEqual([0, 1, 2, 3, 4, 5, 6])
    expect(`${days.filter((d) => d.day_type === 'lift').length} gün`).toBe(program.name)
    for (const day of days) {
      expect(day.label!.length).toBeLessThanOrEqual(40)
      for (const e of day.exercises!) expect(find(e.id), e.id).toBeTruthy()
    }
  })

  test('secili program salon gunlerinden taninir, hareket duzenlemek bozmaz', () => {
    expect(activeProgram(asPlan(0))?.id).toBe('ikiGun')
    const edited = asPlan(1)
    edited[1] = { ...edited[1]!, exercises: [] }
    expect(activeProgram(edited)?.id).toBe('ucGun')
    expect(activeProgram({ ...edited, 6: { weekday: 6, day_type: 'lift' } })).toBeUndefined()
  })
})
