import { type RefObject, useEffect, useRef, useState } from 'react'

import { stickSpeed } from '../lib/figureZoom'
import { t } from '../lib/i18n'
import type { Camera } from './StageView'

/** Topuzun ortadan en cok uzaklasmasi (px). */
const REACH = 22
const TAP_PX = 4
const still = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Figuru ceviren kol: itildigi yone, itildigi kadar hizli doner; birakinca ortaya gelir. Dokununca yarim tur. */
export function Joystick({ view }: { view: RefObject<Camera> }) {
  const [knob, setKnob] = useState({ x: 0, y: 0 })
  const push = useRef({ x: 0, y: 0 })
  const from = useRef<{ x: number; y: number } | null>(null)
  const dragged = useRef(false)
  const frame = useRef(0)
  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  const run = (last: number) => (now: number): void => {
    const passed = Math.min(0.1, (now - last) / 1000)
    const { around, above } = view.current.orbit
    view.current.orbit = {
      around: around - stickSpeed(push.current.x / REACH) * passed,
      above: above + (stickSpeed(push.current.y / REACH) / 3) * passed,
    }
    frame.current = requestAnimationFrame(run(now))
  }
  const put = (x: number, y: number): void => { push.current = { x, y }; setKnob({ x, y }) }
  const stop = (): void => { from.current = null; cancelAnimationFrame(frame.current); put(0, 0) }

  return (
    <button
      type="button"
      aria-label={t('Figürü çevir')}
      className="grid size-16 touch-none select-none place-items-center rounded-full border border-edge bg-glass"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        from.current = { x: e.clientX, y: e.clientY }
        dragged.current = false
      }}
      onPointerMove={(e) => {
        if (from.current === null) return
        const dx = e.clientX - from.current.x
        const dy = e.clientY - from.current.y
        const far = Math.hypot(dx, dy)
        if (!dragged.current) {
          if (far < TAP_PX) return
          dragged.current = true
          view.current.gliding = false
          frame.current = requestAnimationFrame(run(performance.now()))
        }
        const k = Math.min(1, REACH / far)
        put(dx * k, dy * k)
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      // Asagi itince sayfa yenilemesi baslamasin.
      onTouchMove={(e) => e.stopPropagation()}
      onClick={() => {
        if (dragged.current) return
        const half = Math.round(view.current.orbit.around / 180)
        view.current.orbit = { around: (half + 1) * 180, above: 0 }
        view.current.gliding = !still()
      }}
      onKeyDown={(e) => {
        const step = { ArrowLeft: 15, ArrowRight: -15 }[e.key]
        if (step === undefined) return
        e.preventDefault()
        view.current.orbit = { ...view.current.orbit, around: view.current.orbit.around + step }
      }}
    >
      <span
        aria-hidden
        className={`grid size-8 place-items-center rounded-full bg-a1 text-solid shadow-[0_4px_12px_rgba(0,0,0,0.5)] ${knob.x === 0 && knob.y === 0 ? 'transition-transform duration-200 ease-out motion-reduce:transition-none' : ''}`}
        style={{ transform: `translate(${knob.x}px, ${knob.y}px)` }}
      >
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
          <path d="M8 8l-4 4 4 4M16 8l4 4-4 4" />
        </svg>
      </span>
    </button>
  )
}
