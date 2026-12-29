import type { PlanExercise } from './workoutPlan'

/** Program S5: 3 working sets is the default; the band keeps a tap from producing 0 or 20. */
const DEFAULT_SETS = 3
const MIN_SETS = 1
const MAX_SETS = 6

export function replaceExercise(list: PlanExercise[], index: number, id: string): PlanExercise[] {
  return list.map((ex, i) => (i === index ? { ...ex, id } : ex))
}

/**
 * Seans ortasinda degisim: `done` set eski harekette kalir, kalan setler yenisine gecer.
 * Hic set yapilmadiysa hareket yerinde degisir. Yeni hareket rampasiz baslar.
 */
export function swapRest(list: PlanExercise[], from: string, to: string, done: number): PlanExercise[] {
  return list.flatMap((ex) => {
    if (ex.id !== from) return [ex]
    const left = (ex.sets ?? DEFAULT_SETS) - done
    if (left <= 0) return [ex]
    if (done === 0) return [{ ...ex, id: to }]
    return [{ ...ex, sets: done }, { ...ex, id: to, sets: left, warmup: 0 }]
  })
}

export function stepSets(list: PlanExercise[], index: number, delta: 1 | -1): PlanExercise[] {
  return list.map((ex, i) =>
    i === index ? { ...ex, sets: Math.min(MAX_SETS, Math.max(MIN_SETS, (ex.sets ?? DEFAULT_SETS) + delta)) } : ex,
  )
}

export function removeExercise(list: PlanExercise[], index: number): PlanExercise[] {
  return list.filter((_, i) => i !== index)
}

/** `at` = kaldirilan hareketin sirasi; verilmezse sona. */
export function addExercise(list: PlanExercise[], id: string, at = list.length): PlanExercise[] {
  return [...list.slice(0, at), { id, sets: DEFAULT_SETS, warmup: 0 }, ...list.slice(at)]
}

export function moveExercise(list: PlanExercise[], index: number, delta: 1 | -1): PlanExercise[] {
  const to = index + delta
  if (to < 0 || to >= list.length) return list
  const next = [...list]
  ;[next[index], next[to]] = [next[to]!, next[index]!]
  return next
}
