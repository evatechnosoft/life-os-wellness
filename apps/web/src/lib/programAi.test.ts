import { expect, test } from 'vitest'

import { dropMove, programPrompt, QUICK, readAnswer, redFlag, swapMove } from './programAi'
import { buildWeek, merge, START } from './programBuild'

const ids = (a: typeof START) => buildWeek(a).flatMap((d) => d.exercises!.map((e) => e.id))

test('a model answer only reaches the program through the limits', () => {
  expect(readAnswer({ reply: ' Olur. ', change: { weekdays: [2, 4], weeks: 99, kilo: 3 } }, START)).toEqual({ reply: 'Olur.', next: { ...START, weekdays: [2, 4], weeks: 8 } })
  expect(readAnswer({ reply: 'Yalnız programla ilgilenirim.' }, START)!.next).toEqual(START)
  expect(readAnswer({ reply: 'x', change: { swap: 'Leg_Press', skip: 4, sore: null } }, START)!.next).toEqual(START)
  for (const bad of [null, 'metin', { change: {} }, { reply: 3 }]) expect(readAnswer(bad, START)).toBeNull()
})

test('the prompt never offers a move that is not recommended', () => {
  const text = programPrompt(START, 'salı olmasın')
  expect(text).toContain('salı olmasın')
  expect(text).not.toContain('Barbell_Hip_Thrust')
})

test('a shown move can be swapped twice and then dropped', () => {
  const once = swapMove(START, 'Machine_Bench_Press', 'Butterfly')
  const twice = swapMove(once, 'Butterfly', 'Dumbbell_Bench_Press')
  expect(twice.swap).toEqual({ Machine_Bench_Press: 'Dumbbell_Bench_Press' })
  expect(ids(twice)).toContain('Dumbbell_Bench_Press')
  expect(ids(dropMove(twice, 'Dumbbell_Bench_Press'))).not.toContain('Dumbbell_Bench_Press')
})

test('warning signs are caught without asking the model, sore muscles are not', () => {
  for (const t of ['Göğsümde ağrı var', 'GÖĞSÜM SIKIŞIYOR', 'dün bayıldım', 'kolum uyuşuyor', 'nefes darlığı oldu']) expect(redFlag(t), t).toBe(true)
  for (const t of ['göğüs günü olmasın', 'bacaklarım ağrıyor', 'daha kısa olsun']) expect(redFlag(t), t).toBe(false)
})

test('quick buttons stop at the ends', () => {
  const press = (label: string, a = START) => merge(a, QUICK.find((q) => q.label === label)!.change(a))
  expect(press('Daha kısa', press('Daha kısa', press('Daha kısa'))).minutes).toBe(30)
  expect(press('Daha yoğun', press('Daha yoğun')).more).toBe(1)
  expect(press('Belimi koru', press('Belimi koru')).sore).toEqual(['bel'])
})
