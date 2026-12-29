import { useEffect, useRef, useState } from 'react'

import { type FigureFrame, figureFrame, prefetchFigure } from '../lib/figureImages'
import { NEON, type MuscleColors, useMuscleColors } from '../lib/muscleColors'
import { BACK, FRAMES, muscleAt, type Paint, paintLit } from '../lib/muscleFrame'
import { type Heat, type MuscleState, type Tone, toneOf } from '../lib/muscleHeat'

/** Tek set bile acikca yanar, plan bitince tam parlar; sirasi gelmeyen yardimci soluktur. */
function strength(state: MuscleState): number {
  if (toneOf(state) === 'due') return 0.8
  return state.done === 0 ? 0.6 : 0.7 + 0.3 * state.done
}

const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]

function paintFor(heat: Heat, colors: MuscleColors, picked: string | null): Paint {
  const paint: Paint = Object.fromEntries(
    Object.entries(heat).map(([m, state]) => [m, { rgb: rgb(NEON[colors[toneOf(state)]].hex), alpha: strength(state) }]),
  )
  if (picked !== null) paint[picked] = { rgb: rgb(NEON[colors.pick].hex), alpha: 1 }
  return paint
}

function draw(canvas: HTMLCanvasElement, frame: FigureFrame, paint: Paint): void {
  const { width, height } = frame
  // Kapali bolumde en 0 okunur; o zaman yarim boy yeter.
  const w = Math.min(width, Math.round(canvas.clientWidth * window.devicePixelRatio) || width / 2)
  const h = Math.round((w * height) / width)
  const lit = new OffscreenCanvas(width, height)
  lit.getContext('2d')!.putImageData(new ImageData(paintLit(frame, paint), width, height), 0, 0)
  const glow = new OffscreenCanvas(width / 4, height / 4)
  const g = glow.getContext('2d')!
  g.filter = 'blur(3px)'
  g.drawImage(lit, 0, 0, glow.width, glow.height)

  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(frame.image, 0, 0, w, h)
  ctx.globalAlpha = 0.6
  ctx.drawImage(glow, 0, 0, w, h)
  ctx.globalAlpha = 1
  ctx.drawImage(lit, 0, 0, w, h)
}

/** Kas figuru, tek acidan. Boyu kapsayici verir; anlatimi cagiran yazar. */
export function MuscleFigure({ heat, frame, picked = null, className = '' }: {
  heat: Heat
  /** 0 = on, `BACK` = arka. */
  frame: number
  picked?: string | null
  className?: string
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const colors = useMuscleColors()
  const heatKey = JSON.stringify(heat)
  const asked = useRef(0)
  const drawn = useRef(0)

  useEffect(() => {
    const turn = ++asked.current
    figureFrame(frame).then(
      (f) => {
        // Hizli cevirmede gec cozulen eski aci, yenisinin ustune cizilmesin.
        if (canvas.current === null || turn < drawn.current) return
        drawn.current = turn
        draw(canvas.current, f, paintFor(JSON.parse(heatKey) as Heat, colors, picked))
      },
      () => {}, // goruntu gelmedi: figur bos kalir, yazili anahtar yerinde
    )
  }, [frame, heatKey, colors, picked])

  return <canvas ref={canvas} aria-hidden className={`aspect-[420/1000] ${className}`} />
}

const PX_PER_FRAME = 8
const DRAG_FROM = 6
const HINT_KEY = 'wellness.figure_turned'
const wrap = (frame: number): number => ((frame % FRAMES) + FRAMES) % FRAMES

/** Parmakla cevrilen figur. Dokunma `onTap`e gider: kas adi, bosluk ya da klavye ise null. */
export function SpinFigure({ heat, start = 0, picked, label, note, className, onTap }: {
  heat: Heat
  start?: number
  picked?: string | null
  label: string
  /** "arkayı gör" dugmesinin onundeki kisa yazi. */
  note?: string
  className: string
  onTap?: (muscle: string | null, x: number, y: number) => void
}) {
  const [frame, setFrame] = useState(start)
  const [hint, setHint] = useState(() => localStorage.getItem(HINT_KEY) === null)
  const drag = useRef<{ x: number; frame: number; moved: boolean } | null>(null)
  const timer = useRef(0)
  const front = Math.min(frame, FRAMES - frame) <= FRAMES / 4

  useEffect(() => {
    // Acilisin kendi isleri once bitsin.
    const wait = window.setTimeout(prefetchFigure, 1200)
    return () => { window.clearTimeout(wait); window.clearInterval(timer.current) }
  }, [])

  const turned = () => {
    if (!hint) return
    localStorage.setItem(HINT_KEY, '1')
    setHint(false)
  }

  const flip = () => {
    window.clearInterval(timer.current)
    const target = front ? BACK : 0
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return setFrame(target)
    timer.current = window.setInterval(() => {
      setFrame((now) => {
        if (now === target) { window.clearInterval(timer.current); return now }
        return wrap(now + (wrap(target - now) <= BACK ? 1 : -1))
      })
    }, 28)
  }

  return (
    <div className="flex flex-col items-center">
      <button
        type="button"
        aria-haspopup={onTap && 'dialog'}
        aria-label={`${label}, ${front ? 'ön' : 'arka'} yüz. Sağ ve sol ok ile döner`}
        className="touch-pan-y select-none"
        onPointerDown={(e) => {
          window.clearInterval(timer.current)
          drag.current = { x: e.clientX, frame, moved: false }
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (d === null || e.buttons === 0) return
          const dx = e.clientX - d.x
          if (!d.moved && Math.abs(dx) < DRAG_FROM) return
          if (!d.moved) { d.moved = true; e.currentTarget.setPointerCapture(e.pointerId); turned() }
          setFrame(wrap(d.frame - Math.round(dx / PX_PER_FRAME)))
        }}
        onPointerCancel={() => { drag.current = null }}
        // Cevirirken parmak asagi kayarsa sayfa yenilemesi baslamasin.
        onTouchMove={(e) => { if (drag.current?.moved) e.stopPropagation() }}
        onKeyDown={(e) => {
          const step = { ArrowLeft: 1, ArrowRight: -1 }[e.key]
          if (step !== undefined) { e.preventDefault(); setFrame((now) => wrap(now + step)) }
        }}
        onClick={(e) => {
          const moved = drag.current?.moved
          drag.current = null
          if (moved || onTap === undefined) return
          const box = e.currentTarget.getBoundingClientRect()
          // Klavyeden acilinca (detail 0) koordinat yok: bolge secilmez, figurun ortasinda acilir.
          if (e.detail === 0) return onTap(null, box.x + box.width / 2, box.y + box.height / 2)
          const { clientX: x, clientY: y } = e
          void figureFrame(frame).then((f) => onTap(muscleAt(f, (x - box.x) / box.width, (y - box.y) / box.height), x, y))
        }}
      >
        <MuscleFigure heat={heat} frame={frame} picked={picked} className={className} />
      </button>
      {hint && <span className="mt-1 text-[12px] text-ink-dim">Parmağınla çevir</span>}
      <button type="button" onClick={flip} className="min-h-11 px-3 text-[12px] text-ink-dim">
        {note && `${note} · `}
        {front ? 'arkayı gör' : 'önü gör'}
      </button>
    </div>
  )
}

const DOT: Record<Tone, string> = {
  work: 'bg-muscle-work',
  assist: 'bg-muscle-assist',
  due: 'bg-muscle-due',
  load: 'bg-muscle-load',
}

/** Renk anahtari; `names` verilirse kaslari da yazar. */
export function MuscleKey({ tone, label, names }: { tone: Tone; label: string; names?: string[] }) {
  if (names?.length === 0) return null
  return (
    <p className="flex items-baseline gap-2 text-[12px] leading-snug text-ink-dim">
      <span aria-hidden className={`size-2 shrink-0 rounded-full ${DOT[tone]}`} />
      <span>
        <span className="text-ink">{label}</span>
        {names && `: ${names.join(', ')}`}
      </span>
    </p>
  )
}
