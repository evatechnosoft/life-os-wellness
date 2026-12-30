import { useEffect, useRef, useState } from 'react'

import { type FigureFrame, figureFrame, prefetchFigure } from '../lib/figureImages'
import { FIT, MAX_ZOOM, pan, pinch, type Zoom } from '../lib/figureZoom'
import { NEON, type MuscleColors, useMuscleColors } from '../lib/muscleColors'
import { BACK, FRAMES, muscleAt, type Paint, paintBody, paintLit } from '../lib/muscleFrame'
import { type Heat, type MuscleState, type Tone, toneOf } from '../lib/muscleHeat'
import { type MuscleLook, useMuscleLook } from '../lib/muscleLook'

/** Tek set bile acikca yanar, plan bitince en koyu tonuna varir; sirasi gelmeyen yardimci aciktir. */
function strength(state: MuscleState): number {
  if (toneOf(state) === 'due') return 0.8
  return state.done === 0 ? 0.6 : 0.7 + 0.3 * state.done
}

const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]

function paintFor(heat: Heat, colors: MuscleColors, picked: string | null, { opacity }: MuscleLook): Paint {
  const paint: Paint = Object.fromEntries(
    Object.entries(heat).map(([m, state]) => [m, { rgb: rgb(NEON[colors[toneOf(state)]].hex), alpha: opacity, amount: strength(state) }]),
  )
  if (picked !== null) paint[picked] = { rgb: rgb(NEON[colors.pick].hex), alpha: 1, amount: 0.7 }
  return paint
}

function draw(canvas: HTMLCanvasElement, frame: FigureFrame, paint: Paint, look: MuscleLook, zoomed: boolean): void {
  const { width, height } = frame
  // Kapali bolumde en 0 okunur; o zaman yarim boy yeter.
  const w = zoomed ? width : Math.min(width, Math.round(canvas.clientWidth * window.devicePixelRatio) || width / 2)
  const h = Math.round((w * height) / width)
  const layer = (pixels: Uint8ClampedArray<ArrayBuffer>): OffscreenCanvas => {
    const c = new OffscreenCanvas(width, height)
    c.getContext('2d')!.putImageData(new ImageData(pixels, width, height), 0, 0)
    return c
  }
  const lit = layer(paintLit(frame, paint))
  const glow = new OffscreenCanvas(width / 4, height / 4)
  const g = glow.getContext('2d')!
  g.filter = 'blur(3px)'
  g.drawImage(lit, 0, 0, glow.width, glow.height)

  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(layer(paintBody(frame, look.glass)), 0, 0, w, h)
  // Isi hale: ustune ekledikce guclenir, tek katmanin tavani 1.
  for (let left = look.glow * 1.6; left > 0; left--) {
    ctx.globalAlpha = Math.min(1, left)
    ctx.drawImage(glow, 0, 0, w, h)
  }
  ctx.globalAlpha = 1
  ctx.drawImage(lit, 0, 0, w, h)
}

/** Kas figuru, tek acidan. Boyu kapsayici verir; anlatimi cagiran yazar. */
export function MuscleFigure({ heat, frame, picked = null, zoomed = false, className = '' }: {
  heat: Heat
  /** 0 = on, `BACK` = arka. */
  frame: number
  picked?: string | null
  /** Buyutulmus figur goruntunun tam boyundan cizilir. */
  zoomed?: boolean
  className?: string
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const colors = useMuscleColors()
  const look = useMuscleLook()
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
        draw(canvas.current, f, paintFor(JSON.parse(heatKey) as Heat, colors, picked, look), look, zoomed)
      },
      () => {}, // goruntu gelmedi: figur bos kalir, yazili anahtar yerinde
    )
  }, [frame, heatKey, colors, picked, look, zoomed])

  return <canvas ref={canvas} aria-hidden className={`aspect-[420/1000] ${className}`} />
}

const PX_PER_FRAME = 8
const DRAG_FROM = 6
const HOLD_MS = 420
/** Iki basista en buyuk, iki basista eski hali. */
const STEP = 1.55
const HINT_KEY = 'wellness.figure_turned'
const wrap = (frame: number): number => ((frame % FRAMES) + FRAMES) % FRAMES

interface Finger { x: number; y: number }
/** Bir hareketin basi: parmaklar, o andaki aci ve buyutme. Parmak sayisi degisince yeniden baslar. */
interface Gesture { fingers: Finger[]; frame: number; zoom: Zoom; middle: number }

const midY = (f: Finger[]): number => f.reduce((sum, p) => sum + p.y, 0) / f.length
const spread = ([a, b]: Finger[]): number => Math.max(1, Math.hypot(a!.x - b!.x, a!.y - b!.y))

/**
 * Tek parmakla donen, cimdikle ya da basili tutunca buyuyen figur. Dokunma `onTap`e gider: kas adi, bosluk ya da klavye ise null.
 * `.figure-stage` icinde durur: buyuyen figur onun ortasina gelir ve orada kirpilir.
 */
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
  const [zoom, setZoom] = useState(FIT)
  const [held, setHeld] = useState(false)
  const [hint, setHint] = useState(() => localStorage.getItem(HINT_KEY) === null)
  const box = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const fingers = useRef(new Map<number, Finger>())
  const gesture = useRef<Gesture | null>(null)
  const moved = useRef(false)
  const timer = useRef(0)
  const holding = useRef(0)
  const focused = useRef(false)
  const front = Math.min(frame, FRAMES - frame) <= FRAMES / 4
  const zoomed = zoom.scale > 1

  useEffect(() => {
    // Acilisin kendi isleri once bitsin.
    const wait = window.setTimeout(prefetchFigure, 1200)
    // Iki parmak figurdeyken ya da basili tutup yaklasinca sayfa kaymaz; React'in dinleyicisi pasif, engelleyemez.
    const el = button.current!
    const hold = (e: TouchEvent) => { if (e.touches.length > 1 || focused.current) e.preventDefault() }
    el.addEventListener('touchstart', hold, { passive: false })
    el.addEventListener('touchmove', hold, { passive: false })
    return () => {
      window.clearTimeout(wait)
      window.clearInterval(timer.current)
      window.clearTimeout(holding.current)
      el.removeEventListener('touchstart', hold)
      el.removeEventListener('touchmove', hold)
    }
  }, [])

  const begin = () => {
    const now = [...fingers.current.values()]
    const { y, height } = box.current!.getBoundingClientRect()
    gesture.current = now.length === 0 ? null : { fingers: now, frame, zoom, middle: y + height / 2 }
    setHeld(now.length > 0)
  }

  /** Basili tutulan yer sahnenin ortasina gelir ve orada kalir. */
  const focus = () => {
    const g = gesture.current
    if (g === null) return
    const now = [...fingers.current.values()]
    const next = pinch(g.zoom, MAX_ZOOM / g.zoom.scale, midY(now) - g.middle, 0, box.current!.clientHeight)
    moved.current = true // birakinca liste acilmasin
    focused.current = true
    gesture.current = { ...g, fingers: now, zoom: next }
    setZoom(next)
    setHeld(false)
  }

  const move = (e: React.PointerEvent) => {
    const g = gesture.current
    if (g === null || !fingers.current.has(e.pointerId)) return
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const now = [...fingers.current.values()]
    const height = box.current!.clientHeight
    const dx = now[0]!.x - g.fingers[0]!.x
    const dy = now[0]!.y - g.fingers[0]!.y
    if (Math.hypot(dx, dy) >= DRAG_FROM) window.clearTimeout(holding.current)
    else if (focused.current) return
    if (!moved.current) {
      if (now.length === 1 && Math.abs(dx) < DRAG_FROM && !(zoomed && Math.abs(dy) >= DRAG_FROM)) return
      moved.current = true
      if (hint) { localStorage.setItem(HINT_KEY, '1'); setHint(false) }
    }
    if (now.length > 1) {
      setZoom(pinch(g.zoom, spread(now) / spread(g.fingers), midY(g.fingers) - g.middle, midY(now) - g.middle, height))
      return
    }
    setFrame(wrap(g.frame - Math.round(dx / (PX_PER_FRAME * g.zoom.scale))))
    setZoom(pan({ scale: g.zoom.scale, y: g.zoom.y + dy }, height))
  }

  const release = (e: React.PointerEvent) => {
    window.clearTimeout(holding.current)
    focused.current = false
    if (fingers.current.delete(e.pointerId)) begin()
  }

  const step = (factor: number) => setZoom((z) => pinch(z, factor, 0, 0, box.current!.clientHeight))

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

  /** Buyudukce sahnenin ortasina kayar; hareket kartinda figur solda durur. */
  const shift = (): number => {
    const stage = box.current?.closest('.figure-stage')?.getBoundingClientRect()
    if (!zoomed || stage === undefined) return 0
    const own = box.current!.getBoundingClientRect()
    return (stage.x + stage.width / 2 - own.x - own.width / 2) * Math.min(1, (zoom.scale - 1) / 0.5)
  }

  const control = `min-h-11 min-w-11 ${zoomed ? 'text-ink' : 'text-ink-dim'}`
  return (
    <div data-zoomed={zoomed || undefined} className={`flex flex-col items-center ${zoomed ? 'relative z-10' : ''}`}>
      <div ref={box}>
        <button
          ref={button}
          type="button"
          aria-haspopup={onTap && 'dialog'}
          aria-label={`${label}, ${front ? 'ön' : 'arka'} yüz. Sağ ve sol ok ile döner`}
          className={`block select-none ${zoomed ? 'touch-none' : 'touch-pan-y'} ${held ? '' : 'transition-transform duration-200'}`}
          style={{ transform: `translate(${shift()}px, ${zoom.y}px) scale(${zoom.scale})` }}
          onPointerDown={(e) => {
            window.clearInterval(timer.current)
            e.currentTarget.setPointerCapture(e.pointerId)
            if (fingers.current.size === 0) moved.current = false
            fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
            begin()
            window.clearTimeout(holding.current)
            if (fingers.current.size === 1 && e.button === 0) holding.current = window.setTimeout(focus, HOLD_MS)
          }}
          onContextMenu={(e) => e.preventDefault()}
          onPointerMove={move}
          onPointerUp={release}
          onPointerCancel={release}
          // Cevirirken parmak asagi kayarsa sayfa yenilemesi baslamasin.
          onTouchMove={(e) => { if (moved.current || e.touches.length > 1) e.stopPropagation() }}
          onKeyDown={(e) => {
            const turn = { ArrowLeft: 1, ArrowRight: -1 }[e.key]
            if (turn !== undefined) { e.preventDefault(); setFrame((now) => wrap(now + turn)) }
          }}
          onClick={(e) => {
            if (onTap === undefined) return
            const own = e.currentTarget.getBoundingClientRect()
            // Klavyeden acilinca (detail 0) koordinat yok: bolge secilmez, figurun ortasinda acilir.
            if (e.detail === 0) return onTap(null, own.x + own.width / 2, own.y + own.height / 2)
            if (moved.current) return
            const { clientX: x, clientY: y } = e
            void figureFrame(frame).then((f) => onTap(muscleAt(f, (x - own.x) / own.width, (y - own.y) / own.height), x, y))
          }}
        >
          <MuscleFigure heat={heat} frame={frame} picked={picked} zoomed={zoomed} className={className} />
        </button>
      </div>
      {hint && <span className={`mt-1 text-[12px] text-ink-dim ${zoomed ? 'invisible' : ''}`}>Çevir ya da basılı tut, yaklaşsın</span>}
      <div className={`relative z-10 flex items-center rounded-full ${zoomed ? 'bg-black/65' : ''}`}>
        <button type="button" aria-label="Figürü küçült" disabled={!zoomed} onClick={() => step(1 / STEP)} className={`${control} text-lg disabled:opacity-35`}>−</button>
        <button type="button" onClick={flip} className={`${control} px-1 text-[12px]`}>
          {note && `${note} · `}
          {front ? 'arkayı gör' : 'önü gör'}
        </button>
        <button type="button" aria-label="Figürü büyüt" disabled={zoom.scale >= MAX_ZOOM} onClick={() => step(STEP)} className={`${control} text-lg disabled:opacity-35`}>+</button>
      </div>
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
