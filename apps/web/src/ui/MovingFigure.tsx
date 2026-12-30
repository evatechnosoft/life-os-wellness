import { type ReactNode, useEffect, useRef, useState } from 'react'
import { Color } from 'three'

import { VideoIcon } from './VideoPanel'
import type { Exercise } from '../lib/exercises'
import { loadModel } from '../lib/figure/model'
import { DEFAULT_GLOW, MOVES } from '../lib/figure/moves'
import { clockAt, repAt } from '../lib/figure/rep'
import { type Orbit, Stage } from '../lib/figure/stage'
import { FIT, pinch, type Zoom } from '../lib/figureZoom'
import { NEON, useMuscleColors } from '../lib/muscleColors'
import { useMuscleLook } from '../lib/muscleLook'

/** Figur genisligi kadar surukleme kac derece cevirir. */
const TURN = 260
/** Elle secilen durusa varis hizi (1/sn). */
const GLIDE = 1.6

/** Uc durus: dokununca figur oraya gider ve durur. */
const STOPS = ['Başlangıç', 'Orta', 'Bitiş']

interface Point { x: number; y: number }

/**
 * Hareketi yapan figur: uclar arasinda yumusak gider gelir, kaslar evreye gore yanar.
 * Kamera parmakla cevresinde ve ustunde dolasir, cimdikle yaklasir. 3D acilmazsa `fallback` (fotograf) gorunur.
 */
export default function MovingFigure({ ex, fallback, onVideo }: { ex: Exercise; fallback: ReactNode; onVideo?: () => void }) {
  const move = MOVES[ex.id]
  const colors = useMuscleColors()
  const look = useMuscleLook()
  const host = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [attempt, setAttempt] = useState(0)
  const [playing, setPlaying] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [slow, setSlow] = useState(false)
  const bar = useRef<HTMLInputElement>(null)
  const [turned, setTurned] = useState(false)
  // Cizim dongusu React'i beklemeden okur.
  const live = useRef({ playing, slow, colors, look, clock: 0, t: 0, target: null as number | null, orbit: { around: 0, above: 0 } as Orbit, zoom: FIT as Zoom })
  live.current.playing = playing
  live.current.slow = slow
  live.current.colors = colors
  live.current.look = look

  useEffect(() => {
    const box = host.current
    if (move === undefined || box === null) return
    const canvas = document.createElement('canvas')
    canvas.className = 'absolute inset-0 size-full'
    let stage: Stage | null = null
    let frame = 0
    let alive = true
    let last = 0
    const roles = (['load', 'assist', 'work'] as const).map((role) => ({
      role, muscles: role === 'work' ? ex.primary : role === 'assist' ? ex.secondary : ex.load,
    }))
    const color = new Color()

    const draw = (now: number): void => {
      frame = requestAnimationFrame(draw)
      const l = live.current
      const passed = Math.min(0.1, (now - last) / 1000)
      last = now
      if (l.playing) l.clock += passed * (l.slow ? 0.5 : 1)
      const rep = repAt(l.clock, move)
      if (l.playing) l.t = rep.t
      else if (l.target !== null) l.t += Math.sign(l.target - l.t) * Math.min(Math.abs(l.target - l.t), passed * GLIDE)
      const { t } = l
      if (bar.current !== null) bar.current.value = String(t)
      for (const { role, muscles } of roles) for (const muscle of muscles) {
        const [from, to] = move.glow?.[muscle] ?? DEFAULT_GLOW[role]
        stage!.figure.tint(muscle, color.set(NEON[l.colors[role]].hex), from + (to - from) * t)
      }
      stage!.figure.setLook(l.look.opacity, l.look.glass)
      l.orbit = stage!.clamp(l.orbit)
      stage!.render(t, rep.mirrored, l.orbit, l.zoom, box.clientWidth, box.clientHeight)
    }

    // Ekranda degilken cizmez.
    const seen = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame)
      if (entry!.isIntersecting && stage !== null) { last = performance.now(); frame = requestAnimationFrame(draw) }
    })
    loadModel().then((model) => {
      if (!alive) return
      stage = new Stage(canvas, model, move)
      box.prepend(canvas)
      seen.observe(box)
      setState('ready')
    }).catch(() => { if (alive) setState('failed') })
    // Telefon arka planda ekran kartini bosaltinca sahne bastan kurulur.
    const restart = (): void => setAttempt((n) => n + 1)
    canvas.addEventListener('webglcontextrestored', restart)
    const hold = (e: TouchEvent): void => { if (e.touches.length > 1 || live.current.zoom.scale > 1) e.preventDefault() }
    box.addEventListener('touchmove', hold, { passive: false })
    return () => {
      alive = false
      cancelAnimationFrame(frame)
      seen.disconnect()
      canvas.removeEventListener('webglcontextrestored', restart)
      box.removeEventListener('touchmove', hold)
      stage?.dispose()
      canvas.remove()
    }
  }, [ex, move, attempt])

  const fingers = useRef(new Map<number, Point>())
  const from = useRef<{ fingers: Point[]; orbit: Orbit; zoom: Zoom } | null>(null)
  const begin = (): void => {
    const now = [...fingers.current.values()]
    from.current = now.length === 0 ? null : { fingers: now, orbit: live.current.orbit, zoom: live.current.zoom }
  }
  const drag = (e: React.PointerEvent): void => {
    const g = from.current
    if (g === null || !fingers.current.has(e.pointerId)) return
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const [a, b] = [...fingers.current.values()] as [Point, Point?]
    const [a0, b0] = g.fingers as [Point, Point?]
    const { top, width, height } = host.current!.getBoundingClientRect()
    if (b && b0) {
      const middle = top + height / 2
      const spread = Math.hypot(a.x - b.x, a.y - b.y) / Math.max(1, Math.hypot(a0.x - b0.x, a0.y - b0.y))
      live.current.zoom = pinch(g.zoom, spread, (a0.y + b0.y) / 2 - middle, (a.y + b.y) / 2 - middle, height)
      return
    }
    live.current.orbit = { around: g.orbit.around - ((a.x - a0.x) / width) * TURN, above: g.orbit.above + ((a.y - a0.y) / width) * TURN }
    if (!turned && Math.abs(a.x - a0.x) > 12) setTurned(true)
  }
  const release = (e: React.PointerEvent): void => { if (fingers.current.delete(e.pointerId)) begin() }

  if (move === undefined || state === 'failed') return fallback
  const ends = move.loop !== true && move.hold !== true
  return (
    <div>
      <div
        ref={host}
        role="img"
        tabIndex={0}
        aria-label={`${ex.name}: hareketi yapan figür. Ok tuşlarıyla etrafında dolaşılır`}
        className="relative aspect-square touch-pan-y select-none overflow-hidden rounded-field border border-edge-soft bg-bg-deep"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
          begin()
        }}
        onPointerMove={drag}
        onPointerUp={release}
        onPointerCancel={release}
        onKeyDown={(e) => {
          const step = { ArrowLeft: [15, 0], ArrowRight: [-15, 0], ArrowUp: [0, 10], ArrowDown: [0, -10] }[e.key]
          if (step === undefined) return
          e.preventDefault()
          const { around, above } = live.current.orbit
          live.current.orbit = { around: around + step[0]!, above: above + step[1]! }
        }}
      >
        {state === 'loading' && <p className="absolute inset-0 grid place-items-center text-xs text-ink-faint">Figür hazırlanıyor…</p>}
        {state === 'ready' && !turned && <span className="pointer-events-none absolute bottom-2 right-2 rounded-pill border border-edge bg-bg-deep/70 px-2.5 py-1 text-[10px] uppercase tracking-wider text-ink-dim backdrop-blur">Parmağınla çevir</span>}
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
          aria-label={playing ? 'Duraklat' : 'Oynat'}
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
              aria-label="Hareketi ileri geri sar"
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
                  <button key={name} type="button" className="min-h-9 px-1" onClick={() => { live.current.target = i / 2; setPlaying(false) }}>{name}</button>
                ))}
              </div>
            )}
          </div>
        )}
        <button
          type="button"
          onClick={() => setSlow((v) => !v)}
          aria-pressed={slow}
          aria-label="Yavaş çekim"
          className={`min-h-11 min-w-12 shrink-0 rounded-field px-2 text-sm tabular-nums ${slow ? 'bg-ink text-bg-deep' : 'bg-glass-strong'}`}
        >
          {slow ? '0,5×' : '1×'}
        </button>
        {onVideo && (
          <button type="button" onClick={onVideo} aria-label="Videoyu aç" className="grid size-11 shrink-0 place-items-center rounded-field bg-glass-strong">
            <VideoIcon />
          </button>
        )}
      </div>
    </div>
  )
}
