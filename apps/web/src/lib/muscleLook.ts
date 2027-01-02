import { useSyncExternalStore } from 'react'

export type FigureBody = 'man' | 'woman'
/** Figurun gorunusu. `opacity` ve `glow` (kas rengi) 0..1; `glass` figuru saydam cam yapar. */
export interface MuscleLook { opacity: number; glow: number; glass: boolean; body: FigureBody }

const DEFAULTS: MuscleLook = { opacity: 1, glow: 0.5, glass: false, body: 'man' }
/** Bundan soluk renk figurde secilmez. */
export const MIN_OPACITY = 0.3
const KEY = 'wellness.muscle_look'

const within = (v: unknown, low: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(low, v)) : fallback

export function parseLook(raw: string | null): MuscleLook {
  try {
    const saved = JSON.parse(raw ?? '{}') as Partial<MuscleLook> | null
    return {
      opacity: within(saved?.opacity, MIN_OPACITY, DEFAULTS.opacity),
      glow: within(saved?.glow, 0, DEFAULTS.glow),
      glass: saved?.glass === true,
      body: saved?.body === 'woman' ? 'woman' : 'man',
    }
  } catch {
    return DEFAULTS
  }
}

/** Yogunluk rengi: 0 acik ton, 0,5 rengin kendisi, 1 en koyu ton. `model.ts` golgelendiricisi ayni gecisi yapar. */
export function ramp(channel: number, amount: number): number {
  return amount < 0.5 ? channel + (255 - channel) * 0.3 * (1 - 2 * amount) : channel * (1 - 0.5 * (2 * amount - 1))
}

// Tema gibi telefona aittir, sunucuya gitmez.
let current: MuscleLook | null = null
const listeners = new Set<() => void>()

export function saveLook(look: MuscleLook): void {
  localStorage.setItem(KEY, JSON.stringify(look))
  current = look
  for (const notify of listeners) notify()
}

export const useMuscleLook = (): MuscleLook =>
  useSyncExternalStore((notify) => {
    listeners.add(notify)
    return () => listeners.delete(notify)
  }, () => (current ??= parseLook(localStorage.getItem(KEY))))
