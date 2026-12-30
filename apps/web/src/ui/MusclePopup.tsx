import { useEffect, useRef } from 'react'

import { useBack } from '../lib/back'
import type { TodoList } from '../lib/muscleTodo'
import { MoveList } from './MoveList'

const WIDTH = 272
const GAP = 14

/**
 * Dokunulan kasin yaninda acilan kucuk liste. Native popover: disari dokununca ve ESC ile
 * kapanmasi tarayicidan gelir, kartin kirpmasina takilmaz.
 */
export function MusclePopup({ title, list, at, onPick, onClose }: {
  title: string
  list: TodoList
  /** Dokunulan nokta, ekran pikseli. */
  at: { x: number; y: number }
  onPick: (exerciseId: string) => void
  onClose: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  useBack(true, onClose)

  useEffect(() => {
    ref.current?.showPopover()
    // Liste ekrana sabit; sayfa kayinca kastan kopuk kalmasin.
    const scrolled = () => close.current()
    window.addEventListener('scroll', scrolled, { once: true })
    return () => window.removeEventListener('scroll', scrolled)
  }, [])

  const left = Math.max(8, Math.min(at.x - WIDTH / 2, window.innerWidth - WIDTH - 8))
  const below = at.y < window.innerHeight / 2
  const room = (below ? window.innerHeight - at.y : at.y) - GAP - 16

  return (
    <div
      ref={ref}
      popover="auto"
      role="dialog"
      aria-label={title}
      onToggle={(e) => e.newState === 'closed' && onClose()}
      style={{
        inset: 'auto',
        left,
        width: WIDTH,
        maxHeight: Math.min(room, 380),
        ...(below ? { top: at.y + GAP } : { bottom: window.innerHeight - at.y + GAP }),
      }}
      className="overflow-y-auto rounded-field border border-edge bg-solid p-2 text-ink shadow-[0_18px_50px_rgba(0,0,0,0.6)]"
    >
      <p className="flex items-baseline justify-between gap-2 px-2 pt-1 pb-1.5">
        <span className="text-sm font-semibold">{title}</span>
        <span className="text-[12px] text-ink-dim">{list.when}</span>
      </p>
      <MoveList items={list.items} onPick={onPick} />
    </div>
  )
}
