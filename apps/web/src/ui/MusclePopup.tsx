import { useEffect, useRef } from 'react'

import { useBack } from '../lib/back'
import type { TodoList } from '../lib/muscleTodo'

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
      {list.items.length === 0 && <p className="px-2 pb-2 text-sm text-ink-dim">Kütüphanede bu bölgeye özel hareket yok.</p>}
      <ul>
        {list.items.map(({ ex, done, want, assist }) => {
          const finished = want > 0 && done >= want
          return (
            <li key={ex.id}>
              <button type="button" onClick={() => onPick(ex.id)}
                className="flex min-h-12 w-full items-center gap-3 rounded-field px-2 py-1.5 text-left active:bg-glass-strong">
                <span aria-hidden className={`flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] ${finished ? 'bg-work text-solid' : 'border border-edge'}`}>
                  {finished && '✓'}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-sm leading-tight ${finished ? 'text-ink-dim' : ''}`}>{ex.name}</span>
                  <span className="block text-[12px] text-ink-dim tabular-nums">
                    {want > 0 ? (done > 0 ? `${done}/${want} set` : `${want} set`) : ex.equipment_tr}
                    {assist && ' · yardımcı'}
                  </span>
                </span>
                {ex.video && <svg aria-hidden viewBox="0 0 24 24" className="size-4 shrink-0 fill-current text-ink-dim"><path d="M7 4.5v15l12.5-7.5z" /></svg>}
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
