import { useEffect, useRef } from 'react'

import { type FigureFrame, figureFrame } from '../lib/figureImages'
import { NEON, type MuscleColors, useMuscleColors } from '../lib/muscleColors'
import { type Paint, paintBody, paintLit } from '../lib/muscleFrame'
import { type Heat, strength, type Tone, toneOf } from '../lib/muscleHeat'
import { type MuscleLook, useMuscleLook } from '../lib/muscleLook'

const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]

function paintFor(heat: Heat, colors: MuscleColors, picked: string | null, { opacity }: MuscleLook): Paint {
  const paint: Paint = Object.fromEntries(
    Object.entries(heat).map(([m, state]) => [m, { rgb: rgb(NEON[colors[toneOf(state)]].hex), alpha: opacity, amount: strength(state) }]),
  )
  if (picked !== null) paint[picked] = { rgb: rgb(NEON[colors.pick].hex), alpha: 1, amount: 0.7 }
  return paint
}

function draw(canvas: HTMLCanvasElement, frame: FigureFrame, paint: Paint, look: MuscleLook): void {
  const { width, height } = frame
  // Kapali bolumde en 0 okunur; o zaman yarim boy yeter.
  const w = Math.min(width, Math.round(canvas.clientWidth * window.devicePixelRatio) || width / 2)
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

/** Kas figuru, onden ya da arkadan duz goruntu. Boyu kapsayici verir; anlatimi cagiran yazar. */
export function MuscleFigure({ heat, frame, picked = null, className = '' }: {
  heat: Heat
  /** 0 = on, `BACK` = arka. */
  frame: number
  picked?: string | null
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
    figureFrame(look.body, frame).then(
      (f) => {
        // Hizli cevirmede gec cozulen eski aci, yenisinin ustune cizilmesin.
        if (canvas.current === null || turn < drawn.current) return
        drawn.current = turn
        draw(canvas.current, f, paintFor(JSON.parse(heatKey) as Heat, colors, picked, look), look)
      },
      () => {}, // goruntu gelmedi: figur bos kalir, yazili anahtar yerinde
    )
  }, [frame, heatKey, colors, picked, look])

  return <canvas ref={canvas} aria-hidden className={`aspect-[420/1000] ${className}`} />
}

export const DOT: Record<Tone, string> = {
  work: 'bg-muscle-work',
  assist: 'bg-muscle-assist',
  due: 'bg-muscle-due',
  load: 'bg-muscle-load',
}

/** Renk anahtari; `names` verilirse kaslari da yazar. */
export function MuscleKey({ tone, label, names }: { tone: Tone; label: string; names?: string[] }) {
  if (names?.length === 0) return null
  return (
    <p className="flex items-baseline gap-2 text-xs leading-snug text-ink-dim">
      <span aria-hidden className={`size-2 shrink-0 rounded-full ${DOT[tone]}`} />
      <span>
        <span className="text-ink">{label}</span>
        {names && `: ${names.join(', ')}`}
      </span>
    </p>
  )
}
