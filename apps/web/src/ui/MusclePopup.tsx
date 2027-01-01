import { type RefObject, useEffect, useRef } from 'react'

import { useBack } from '../lib/back'
import { cardPath, insets, type Outline, type Side, widest } from '../lib/bodyCard'
import type { TodoList } from '../lib/muscleTodo'
import { MoveList } from './MoveList'

/**
 * Dokunulan kasin hareketleri: figurun alt kosesinde, dokunulan yerin ters tarafinda yuzer.
 * Vucuda bakan kenari ve satirlari figurun dis hattini izler (`follow`); 3D figur yoksa duz kart kalir.
 * Figur cevrilirken acik kalir; figurun (`[data-figure]`) disina dokununca, geri tusuyla ya da carpiyla kapanir.
 */
export function MusclePopup({ title, list, side, follow, onPick, onClose }: {
  title: string
  list: TodoList
  side: Side
  follow: RefObject<(outline: Outline) => void>
  onPick: (exerciseId: string) => void
  onClose: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  useBack(true, onClose)
  const scroller = useRef<HTMLDivElement>(null)
  const edge = useRef<SVGPathElement>(null)
  const outline = useRef<Outline | null>(null)

  const shape = (): void => {
    const o = outline.current
    if (o === null) return
    const card = ref.current!
    const body = scroller.current!
    const list = insets(o, side, card.offsetLeft + (card.offsetParent as HTMLElement).offsetLeft, card.offsetWidth)
    const rows = card.querySelectorAll<HTMLElement>('[data-row], li')
    // Satir daralinca kart uzar ve yukari kayar; ikinci tur yeni yerine gore duzeltir.
    // Satirin kendi ic boslugu zaten var, kaydirma alaninin payi dusulur.
    const inner = body.offsetLeft + Number.parseFloat(getComputedStyle(body).paddingLeft)
    for (let turn = 0; turn < 2; turn++) {
      const top = card.offsetTop - body.scrollTop
      for (const row of rows) {
        const y = top + row.offsetTop
        row.style[side === 'right' ? 'paddingLeft' : 'paddingRight'] = `${Math.max(0, widest(list, o.step, y, y + row.offsetHeight) - inner)}px`
      }
    }
    const path = `path("${cardPath(list, o.step, card.offsetTop, card.offsetWidth, card.offsetHeight, side)}")`
    card.style.clipPath = path
    card.dataset.shaped = ''
    edge.current!.style.setProperty('d', path)
  }
  useEffect(() => {
    follow.current = (o) => { outline.current = o; shape() }
    shape()
  })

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
      className={`pointer-events-auto absolute bottom-13 flex max-h-[46%] w-42 flex-col glass-list text-ink transition-[clip-path] duration-100 ease-linear motion-reduce:transition-none ${side === 'left' ? '-left-2' : '-right-2'}`}
    >
      <svg aria-hidden className="pointer-events-none absolute -inset-px size-[calc(100%+2px)]">
        <path ref={edge} className="fill-none stroke-edge stroke-2 transition-[d] duration-100 ease-linear motion-reduce:transition-none" />
      </svg>
      <div ref={scroller} onScroll={shape} className="overflow-y-auto p-1.5">
      <div data-row className="flex items-center justify-between">
        <p className="min-w-0 pl-2">
          <span className="block text-sm font-semibold">{title}</span>
          <span className="block text-xs text-ink-dim">{list.when}</span>
        </p>
        <button type="button" aria-label="Listeyi kapat" onClick={onClose} className="-mr-1.5 grid size-11 shrink-0 place-items-center text-ink-dim">
          <svg viewBox="0 0 24 24" aria-hidden className="size-4" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
      <MoveList items={list.items} onPick={onPick} />
      </div>
    </div>
  )
}
