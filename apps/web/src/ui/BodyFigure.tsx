import { useRef, useState } from 'react'

import type { Outline } from '../lib/bodyCard'
import { STANDING } from '../lib/figure/moves'
import { FIT, pinch } from '../lib/figureZoom'
import { t } from '../lib/i18n'
import { NEON, useMuscleColors } from '../lib/muscleColors'
import { type Heat, strength, toneOf } from '../lib/muscleHeat'
import { Joystick } from './Joystick'
import { MuscleFigure } from './MuscleFigure'
import StageView, { type Camera, type Tint } from './StageView'

/** Iki basista en buyuk, iki basista eski hali. */
const STEP = 1.55
const HINT_KEY = 'wellness.figure_turned'
const still = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches
/** Figur, uygulama acilinca bir kez tam tur atar. */
let shownAround = false

/** Bugun'un kas figuru: hareket sayfasindaki 3D figur, ayakta. Dokunma `onTap`e gider: kas adi, bosluksa null. */
export default function BodyFigure({ heat, picked, label, note, className, onTap, onOutline, onNear }: {
  heat: Heat
  picked: string | null
  label: string
  /** Figurun altindaki kisa yazi. */
  note?: string
  className: string
  onTap: (muscle: string | null, x: number) => void
  onOutline?: (outline: Outline) => void
  onNear: (near: boolean) => void
}) {
  const colors = useMuscleColors()
  const [hint, setHint] = useState(() => localStorage.getItem(HINT_KEY) === null)
  const box = useRef<HTMLDivElement>(null)
  const [start] = useState(() => (shownAround || still() ? 0 : -360))
  const view = useRef<Camera>({ orbit: { around: 0, above: 0 }, zoom: FIT, gliding: start !== 0 })

  const tints = Object.entries(heat).map(([m, state]): Tint => [m, NEON[colors[toneOf(state)]].hex, strength(state)])
  if (picked !== null) tints.push([picked, NEON[colors.pick].hex, 0.7])

  const zoom = (factor: number): void => { view.current.zoom = pinch(view.current.zoom, factor, 0, 0, box.current!.clientHeight) }

  const control = 'min-h-11 min-w-11 text-ink-dim'
  return (
    <div data-figure className="flex w-full flex-col items-center">
      <div ref={box} className="w-full" onPointerUp={() => { if (hint && view.current.orbit.around !== 0) { localStorage.setItem(HINT_KEY, '1'); setHint(false) } }}>
          <StageView
            move={STANDING}
            shot={() => ({ t: 0, mirrored: false, tints })}
            view={view}
            label={label}
            className={className}
            start={start}
            halo
            onTap={onTap}
            onOutline={onOutline}
            onNear={onNear}
            onReady={() => { shownAround = true }}
          >
            <MuscleFigure heat={heat} frame={0} picked={picked} className="mx-auto h-full scale-90" />
          </StageView>
      </div>
      {(note ?? hint) && <span className="mt-1 text-xs text-ink-dim">{note ?? t('Çevir ya da basılı tut, yaklaşsın')}</span>}
      <div className="relative z-10 mt-1 flex items-center gap-2">
        <button type="button" aria-label={t('Figürü küçült')} onClick={() => zoom(1 / STEP)} className={`${control} text-lg`}>−</button>
        <Joystick view={view} />
        <button type="button" aria-label={t('Figürü büyüt')} onClick={() => zoom(STEP)} className={`${control} text-lg`}>+</button>
      </div>
    </div>
  )
}
