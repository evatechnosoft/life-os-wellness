import type { Move } from './moves'

/** Bir tekrarin sureleri (sn): kaldir, tut, yavas indir, dinlen. */
const [LIFT, TOP, LOWER, REST] = [1.5, 0.45, 2.1, 0.45]
const REP = LIFT + TOP + LOWER + REST
const LOOP = 2.6
const BREATH = 4

const ease = (k: number): number => 0.5 - 0.5 * Math.cos(Math.PI * k)
const unease = (t: number): number => Math.acos(1 - 2 * t) / Math.PI
type Kind = Pick<Move, 'alternate' | 'loop' | 'hold'>

/** Saniyeden durus: `t` 0 baslangic, 1 bitis. `mirrored`: bu tekrar oteki yanla. */
export function repAt(seconds: number, move: Kind): { t: number; mirrored: boolean } {
  if (move.loop) return { t: (seconds / LOOP) % 1, mirrored: false }
  if (move.hold) return { t: ease((2 * seconds) / BREATH), mirrored: false }
  const s = seconds % REP
  const t = s < LIFT ? ease(s / LIFT) : s < LIFT + TOP ? 1 : s < REP - REST ? ease(1 - (s - LIFT - TOP) / LOWER) : 0
  return { t, mirrored: move.alternate === true && Math.floor(seconds / REP) % 2 === 1 }
}

/** Elle getirilen `t`den oynatmaya devam: ayni tekrarda, ileri giderken o durusa denk gelen an. */
export function clockAt(t: number, clock: number, move: Kind): number {
  if (move.loop) return t * LOOP
  if (move.hold) return (unease(t) * BREATH) / 2
  return Math.floor(clock / REP) * REP + unease(t) * LIFT
}
