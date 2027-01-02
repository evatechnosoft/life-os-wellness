import { type ReactNode, type RefObject, useEffect, useRef, useState } from 'react'
import { Color } from 'three'

import type { Outline } from '../lib/bodyCard'
import { loadModel } from '../lib/figure/model'
import type { Move } from '../lib/figure/moves'
import { type Orbit, Stage } from '../lib/figure/stage'
import { FIT, MAX_ZOOM, pan, pinch, type Zoom } from '../lib/figureZoom'
import { t } from '../lib/i18n'
import { useMuscleLook } from '../lib/muscleLook'

/** Figur genisligi kadar surukleme kac derece cevirir. */
const TURN = 260
/** Kameranin istenen yere yetisme hizi (1/sn) ve kendi donusunun ust hizi (derece/sn). */
const FOLLOW = 14
const SPIN = 110
const DRAG_FROM = 6
const HOLD_MS = 420
/** Dis hat figur donerken en cok bu kadar sik okunur. */
const TRACE_MS = 80
/** Bu buyutmeden sonra "yakin" sayilir; cimdikteki ufak oynama saymaz. */
const NEAR = 1.1

/** Kameranin gidecegi yer. `gliding`: parmak degil dugme ya da acilis donusu; yavas gider. */
export interface Camera { orbit: Orbit; zoom: Zoom; gliding: boolean }
export const camera = (): Camera => ({ orbit: { around: 0, above: 0 }, zoom: FIT, gliding: false })

/** Kas, renk (#rrggbb), isik (0..1). Sonraki oncekini ezer. */
export type Tint = [muscle: string, hex: string, amount: number]
/** Bir karenin durusu ve yanan kaslari. */
export interface Shot { t: number; mirrored: boolean; tints: Tint[] }

interface Point { x: number; y: number }
interface Gesture { fingers: Point[]; orbit: Orbit; zoom: Zoom; middle: number }

const midY = (f: Point[]): number => f.reduce((sum, p) => sum + p.y, 0) / f.length
const spread = ([a, b]: Point[]): number => Math.max(1, Math.hypot(a!.x - b!.x, a!.y - b!.y))

/**
 * 3D figur: parmakla etrafinda dolasilir, cimdikle ya da basili tutunca yaklasir, dokununca kasi soyler.
 * Yalniz bir sey degisince cizer. Model gelene kadar ve gelmezse `children` gorunur.
 */
export default function StageView({ move, shot, view, label, className, start = 0, halo = false, onTap, onOutline, onNear, onReady, onFail, children }: {
  move: Move
  /** Her karede cagrilir; `passed` onceki kareden beri gecen sure (sn). */
  shot: (passed: number) => Shot
  view: RefObject<Camera>
  label: string
  className: string
  /** Kamera acilista bu aciden yerine doner. */
  start?: number
  /** Yanan kaslarin cevresine isik; siddeti ayardan gelir. */
  halo?: boolean
  /** Dokunulan kas; bosluk ya da klavye ise null. */
  onTap?: (muscle: string | null, x: number, y: number) => void
  /** Verildigi surece figurun dis hatti degistikce cagrilir. */
  onOutline?: (outline: Outline) => void
  /** Figur yaklasinca true, butun gorunuse donunce false. */
  onNear?: (near: boolean) => void
  onReady?: () => void
  onFail?: () => void
  children?: ReactNode
}) {
  const look = useMuscleLook()
  const host = useRef<HTMLDivElement>(null)
  const stage = useRef<Stage | null>(null)
  const [ready, setReady] = useState(false)
  const [attempt, setAttempt] = useState(0)
  // Cizim dongusu React'i beklemeden okur.
  const live = useRef({ shot, look, onOutline, onNear, onReady, onFail })
  live.current = { shot, look, onOutline, onNear, onReady, onFail }
  const shown = useRef({ around: start, above: 0, scale: 1, y: 0 })
  const fingers = useRef(new Map<number, Point>())
  const from = useRef<Gesture | null>(null)
  const moved = useRef(false)
  const focused = useRef(false)
  const holding = useRef(0)

  useEffect(() => {
    const box = host.current!
    const canvas = document.createElement('canvas')
    canvas.className = 'pointer-events-none absolute inset-0 size-full'
    const light = halo ? document.createElement('canvas') : null
    if (light) light.className = 'pointer-events-none absolute inset-0 size-full mix-blend-screen blur-[9px]'
    const color = new Color()
    let frame = 0
    let alive = true
    let last = 0
    let drawn = ''
    let traced = { key: '', at: 0 }
    let near = false

    const follow = (passed: number): void => {
      const v = view.current
      const now = shown.current
      v.orbit = stage.current!.clamp(v.orbit)
      const near = 1 - Math.exp(-FOLLOW * passed)
      const away = v.orbit.around - now.around
      const step = v.gliding ? Math.sign(away) * Math.min(SPIN * passed, Math.abs(away) * 4 * passed) : away * near
      if (Math.abs(away) < 0.1) { now.around = v.orbit.around; v.gliding = false } else now.around += step
      now.above += (v.orbit.above - now.above) * near
      now.scale += (v.zoom.scale - now.scale) * near
      now.y += (v.zoom.y - now.y) * near
    }

    const draw = (now: number): void => {
      frame = requestAnimationFrame(draw)
      const passed = Math.min(0.1, (now - last) / 1000)
      last = now
      const s = stage.current!
      const l = live.current
      follow(passed)
      const close = view.current.zoom.scale > NEAR
      if (close !== near) { near = close; l.onNear?.(close) }
      const { around, above, scale, y } = shown.current
      const { t, mirrored, tints } = l.shot(passed)
      const { clientWidth: width, clientHeight: height } = box
      if (width === 0) return
      const key = JSON.stringify([t, mirrored, tints, l.look, around.toFixed(1), above.toFixed(1), scale.toFixed(3), y.toFixed(1), width, height])
      if (l.onOutline === undefined) traced = { key: '', at: 0 }
      const trace = l.onOutline !== undefined && traced.key !== key && now - traced.at > TRACE_MS
      if (key === drawn && !trace) return
      if (trace) traced = { key, at: now }
      drawn = key
      s.figure.clear()
      for (const [muscle, hex, amount] of tints) s.figure.tint(muscle, color.set(hex), amount)
      s.figure.setLook(l.look.opacity, l.look.glass)
      s.render(t, mirrored, { around, above }, { scale, y }, width, height, light && l.look.glow > 0 ? light : null, trace ? l.onOutline : undefined)
      if (light) light.style.opacity = String(l.look.glow)
    }

    // Ekranda degilken cizmez.
    const seen = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame)
      if (entry!.isIntersecting && stage.current !== null) { last = performance.now(); frame = requestAnimationFrame(draw) }
    })
    loadModel(move.model ?? 'figure', look.body).then((model) => {
      if (!alive) return
      stage.current = new Stage(canvas, model, move)
      box.prepend(...(light ? [light, canvas] : [canvas]))
      seen.observe(box)
      setReady(true)
      live.current.onReady?.()
    }).catch(() => { if (alive) live.current.onFail?.() })
    // Telefon arka planda ekran kartini bosaltinca sahne bastan kurulur.
    const restart = (): void => setAttempt((n) => n + 1)
    canvas.addEventListener('webglcontextrestored', restart)
    // Iki parmak, yakin gorunus ya da basili tutma sirasinda sayfa kaymaz; React'in dinleyicisi pasif, engelleyemez.
    const still = (e: TouchEvent): void => { if (e.touches.length > 1 || focused.current || view.current.zoom.scale > 1) e.preventDefault() }
    box.addEventListener('touchmove', still, { passive: false })
    return () => {
      alive = false
      cancelAnimationFrame(frame)
      window.clearTimeout(holding.current)
      seen.disconnect()
      canvas.removeEventListener('webglcontextrestored', restart)
      box.removeEventListener('touchmove', still)
      stage.current?.dispose()
      stage.current = null
      canvas.remove()
      light?.remove()
      setReady(false)
    }
  }, [move, attempt, halo, view, look.body])

  const begin = (): void => {
    const now = [...fingers.current.values()]
    const { top, height } = host.current!.getBoundingClientRect()
    from.current = now.length === 0 ? null : { fingers: now, orbit: view.current.orbit, zoom: view.current.zoom, middle: top + height / 2 }
  }

  /** Basili tutulan yer sahnenin ortasina gelir ve orada kalir. */
  const focus = (): void => {
    const g = from.current
    if (g === null) return
    const now = [...fingers.current.values()]
    moved.current = true // birakinca liste acilmasin
    focused.current = true
    view.current.zoom = pinch(g.zoom, MAX_ZOOM / g.zoom.scale, midY(now) - g.middle, 0, host.current!.clientHeight)
    begin()
  }

  const drag = (e: React.PointerEvent): void => {
    const g = from.current
    if (g === null || !fingers.current.has(e.pointerId)) return
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const now = [...fingers.current.values()]
    const { clientWidth: width, clientHeight: height } = host.current!
    const dx = now[0]!.x - g.fingers[0]!.x
    const dy = now[0]!.y - g.fingers[0]!.y
    if (Math.hypot(dx, dy) < DRAG_FROM && now.length === 1 && (!moved.current || focused.current)) return
    window.clearTimeout(holding.current)
    focused.current = false
    moved.current = true
    if (now.length > 1) {
      view.current.zoom = pinch(g.zoom, spread(now) / spread(g.fingers), midY(g.fingers) - g.middle, midY(now) - g.middle, height)
      return
    }
    const close = g.zoom.scale > 1
    view.current.orbit = {
      around: g.orbit.around - ((dx / width) * TURN) / g.zoom.scale,
      above: g.orbit.above + (close ? 0 : (dy / width) * TURN),
    }
    if (close) view.current.zoom = pan({ scale: g.zoom.scale, y: g.zoom.y + dy }, height)
  }

  const release = (e: React.PointerEvent): void => {
    window.clearTimeout(holding.current)
    focused.current = false
    if (fingers.current.delete(e.pointerId)) begin()
  }

  return (
    <div
      ref={host}
      role={onTap ? 'button' : 'img'}
      tabIndex={0}
      aria-label={`${label}. ${t('Ok tuşlarıyla etrafında dolaşılır')}`}
      className={`relative touch-pan-y select-none overflow-hidden ${className}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        if (fingers.current.size === 0) moved.current = false
        // Kendi donerken dokununca oldugu yerde durur.
        if (view.current.gliding) view.current = { ...view.current, gliding: false, orbit: { around: shown.current.around, above: shown.current.above } }
        fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
        begin()
        window.clearTimeout(holding.current)
        if (fingers.current.size === 1 && e.button === 0) holding.current = window.setTimeout(focus, HOLD_MS)
      }}
      onPointerMove={drag}
      onPointerUp={release}
      onPointerCancel={release}
      onContextMenu={(e) => e.preventDefault()}
      // Cevirirken parmak asagi kayarsa sayfa yenilemesi baslamasin.
      onTouchMove={(e) => { if (moved.current) e.stopPropagation() }}
      onClick={(e) => {
        if (onTap === undefined || moved.current) return
        const own = e.currentTarget.getBoundingClientRect()
        onTap(stage.current?.pick(e.clientX - own.x, e.clientY - own.y) ?? null, e.clientX, e.clientY)
      }}
      onKeyDown={(e) => {
        const step = { ArrowLeft: [15, 0], ArrowRight: [-15, 0], ArrowUp: [0, 10], ArrowDown: [0, -10] }[e.key]
        const own = e.currentTarget.getBoundingClientRect()
        if (step !== undefined) {
          const { around, above } = view.current.orbit
          view.current.orbit = { around: around + step[0]!, above: above + step[1]! }
        } else if (onTap && (e.key === 'Enter' || e.key === ' ')) onTap(null, own.x + own.width / 2, own.y + own.height / 2)
        else return
        e.preventDefault()
      }}
    >
      {!ready && children}
    </div>
  )
}
