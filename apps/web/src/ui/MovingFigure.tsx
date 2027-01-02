import { type ReactNode, useRef, useState } from 'react'

import { VideoIcon } from './VideoPanel'
import type { Exercise } from '../lib/exercises'
import { MORE_MOVES } from '../lib/figure/moreMoves'
import { DEFAULT_GLOW, MOVES } from '../lib/figure/moves'
import { clockAt, repAt } from '../lib/figure/rep'
import { t } from '../lib/i18n'
import { NEON, useMuscleColors } from '../lib/muscleColors'
import StageView, { camera, type Shot, type Tint } from './StageView'

/** Elle secilen durusa varis hizi (1/sn). */
const GLIDE = 1.6

/** Uc durus: dokununca figur oraya gider ve durur. */
const STOPS = ['Başlangıç', 'Orta', 'Bitiş']

/**
 * Hareketi yapan figur: uclar arasinda yumusak gider gelir, kaslar evreye gore yanar.
 * Kasa dokununca `onMuscle`; secilen kas (`picked`) ayri renkte durur. 3D acilmazsa `fallback` (fotograf) gorunur.
 */
export default function MovingFigure({ ex, fallback, onVideo, picked, onMuscle }: {
  ex: Exercise
  fallback: ReactNode
  onVideo?: () => void
  picked?: string | null
  onMuscle?: (muscle: string | null) => void
}) {
  const move = MOVES[ex.id] ?? MORE_MOVES[ex.id]
  const colors = useMuscleColors()
  const [failed, setFailed] = useState(false)
  const [playing, setPlaying] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [slow, setSlow] = useState(false)
  const [turned, setTurned] = useState(false)
  const bar = useRef<HTMLInputElement>(null)
  const view = useRef(camera())
  const live = useRef({ clock: 0, t: 0, target: null as number | null })

  if (move === undefined || failed) return fallback

  const shot = (passed: number): Shot => {
    const l = live.current
    if (playing) l.clock += passed * (slow ? 0.5 : 1)
    const rep = repAt(l.clock, move)
    if (playing) l.t = rep.t
    else if (l.target !== null) l.t += Math.sign(l.target - l.t) * Math.min(Math.abs(l.target - l.t), passed * GLIDE)
    if (bar.current !== null) bar.current.value = String(l.t)
    if (!turned && Math.abs(view.current.orbit.around) > 8) setTurned(true)
    const tints = (['load', 'assist', 'work'] as const).flatMap((role) =>
      (role === 'work' ? ex.primary : role === 'assist' ? ex.secondary : ex.load).map((muscle): Tint => {
        const [from, to] = move.glow?.[muscle] ?? DEFAULT_GLOW[role]
        return [muscle, NEON[colors[role]].hex, from + (to - from) * l.t]
      }))
    if (picked) tints.push([picked, NEON[colors.pick].hex, 0.6])
    return { t: l.t, mirrored: rep.mirrored, tints }
  }

  const ends = move.loop !== true && move.hold !== true
  return (
    <div>
      <div className="relative">
        <StageView
          move={move}
          shot={shot}
          view={view}
          label={t('{name}: hareketi yapan figür', { name: ex.name })}
          className="aspect-square rounded-field border border-edge-soft bg-bg-deep"
          onTap={onMuscle}
          onFail={() => setFailed(true)}
        >
          <p className="absolute inset-0 grid place-items-center text-xs text-ink-faint">{t('Figür hazırlanıyor…')}</p>
        </StageView>
        {!turned && <span className="pointer-events-none absolute bottom-2 right-2 rounded-pill border border-edge bg-bg-deep/70 px-2.5 py-1 text-xs uppercase tracking-wider text-ink-dim backdrop-blur">{t('Parmağınla çevir')}</span>}
      </div>
      <div className="mt-2 flex items-start gap-2">
        <button
          type="button"
          onClick={() => {
            const l = live.current
            l.target = null
            if (!playing) l.clock = clockAt(l.t, l.clock, move)
            setPlaying(!playing)
          }}
          aria-label={t(playing ? 'Duraklat' : 'Oynat')}
          className="grid size-11 shrink-0 place-items-center rounded-field bg-glass-strong"
        >
          <svg viewBox="0 0 24 24" aria-hidden className="size-5" fill="currentColor">
            <path d={playing ? 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z' : 'M8 5l11 7-11 7z'} />
          </svg>
        </button>
        {/* Tutulan durusta sarilacak bir sey yok. */}
        {move.hold !== true && (
          <div className="min-w-0 flex-1">
            <input
              ref={bar}
              type="range"
              min={0}
              max={1}
              step="any"
              defaultValue={0}
              aria-label={t('Hareketi ileri geri sar')}
              className="block h-11 w-full accent-[var(--color-muscle-work)]"
              onInput={(e) => {
                live.current.t = Number(e.currentTarget.value)
                live.current.target = null
                setPlaying(false)
              }}
            />
            {ends && (
              <div className="-mt-2 flex justify-between text-xs text-ink-dim">
                {STOPS.map((name, i) => (
                  <button key={name} type="button" className="min-h-9 px-1" onClick={() => { live.current.target = i / 2; setPlaying(false) }}>{t(name)}</button>
                ))}
              </div>
            )}
          </div>
        )}
        <button
          type="button"
          onClick={() => setSlow((v) => !v)}
          aria-pressed={slow}
          aria-label={t('Yavaş çekim')}
          className={`min-h-11 min-w-12 shrink-0 rounded-field px-2 text-sm tabular-nums ${slow ? 'bg-ink text-bg-deep' : 'bg-glass-strong'}`}
        >
          {slow ? t('0,5×') : '1×'}
        </button>
        {onVideo && (
          <button type="button" onClick={onVideo} aria-label={t('Videoyu aç')} className="grid size-11 shrink-0 place-items-center rounded-field bg-glass-strong">
            <VideoIcon />
          </button>
        )}
      </div>
    </div>
  )
}
