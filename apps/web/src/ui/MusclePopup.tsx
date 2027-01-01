import { useEffect, useRef } from 'react'

import { useBack } from '../lib/back'
import type { TodoList } from '../lib/muscleTodo'
import { MoveList } from './MoveList'

/**
 * Dokunulan kasin hareketleri: figurun alt kosesinde, dokunulan yerin ters tarafinda yuzer, kasi kapatmaz.
 * Figur cevrilirken acik kalir; figurun (`[data-figure]`) disina dokununca, geri tusuyla ya da carpiyla kapanir.
 */
export function MusclePopup({ title, list, side, onPick, onClose }: {
  title: string
  list: TodoList
  side: 'left' | 'right'
  onPick: (exerciseId: string) => void
  onClose: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  useBack(true, onClose)

  useEffect(() => {
    const outside = (e: PointerEvent): void => {
      const at = e.target as Element
      if (!ref.current!.contains(at) && !at.closest('[data-figure]')) close.current()
    }
    const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape') close.current() }
    window.addEventListener('pointerdown', outside)
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('pointerdown', outside); window.removeEventListener('keydown', onKey) }
  }, [])

  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={title}
      className={`pointer-events-auto absolute bottom-13 max-h-[46%] w-[min(58%,260px)] overflow-y-auto glass-list p-1.5 text-ink ${side === 'left' ? 'left-0' : 'right-0'}`}
    >
      <div className="flex items-center justify-between gap-2 pl-2">
        <p className="min-w-0">
          <span className="block text-sm font-semibold">{title}</span>
          <span className="block text-xs text-ink-dim">{list.when}</span>
        </p>
        <button type="button" aria-label="Listeyi kapat" onClick={onClose} className="grid size-11 shrink-0 place-items-center text-ink-dim">
          <svg viewBox="0 0 24 24" aria-hidden className="size-4" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
      <MoveList items={list.items} onPick={onPick} />
    </div>
  )
}
