import { useEffect, useRef, useState } from 'react'

import { useBack } from '../lib/back'
import { navLift } from '../lib/navLift'

export interface Petal { id: string; label: string; d: string; active?: boolean; onPick: () => void }

/** Yapraklarin merkeze uzakligi (px) ve yelpazenin acisi (derece): 52 px'lik bes yaprak birbirine degmez. */
const RADIUS = 162
const SPREAD = 76

/** Tek yuzen dugme: basinca kirmizi x olur, yapraklar koseden sola ve yukari acilir. Yazi kutusunun ustune gelirse yukari kayar. */
export function DaisyNav({ petals }: { petals: Petal[] }) {
  const [open, setOpen] = useState(false)
  const [lift, setLift] = useState(0)
  const toggle = useRef<HTMLButtonElement>(null)
  const corner = useRef<HTMLDivElement>(null)
  const close = () => setOpen(false)
  useBack(open, close)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      toggle.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  useEffect(() => {
    let frame = 0
    const measure = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() =>
        setLift(navLift(corner.current!.getBoundingClientRect(), document.querySelector('[data-chat-box]')?.getBoundingClientRect())))
    }
    measure()
    // Sayfa boyu degisince de (sekme, gelen veri) kutu yer degistirir.
    const size = new ResizeObserver(measure)
    size.observe(document.body)
    window.addEventListener('scroll', measure, { passive: true })
    window.addEventListener('resize', measure)
    return () => {
      cancelAnimationFrame(frame)
      size.disconnect()
      window.removeEventListener('scroll', measure)
      window.removeEventListener('resize', measure)
    }
  }, [])

  return (
    <>
      <div aria-hidden onClick={close}
        className={`fixed inset-0 z-10 bg-bg-deep/70 transition-opacity duration-200 ${open ? '' : 'pointer-events-none opacity-0'}`} />
      <nav aria-label="Bölümler" className="pointer-events-none fixed inset-x-0 bottom-0 z-10 mx-auto flex max-w-md justify-end px-4 pb-[max(1rem,var(--safe-bottom))]">
        <div ref={corner} className="size-14">
          <div className="relative size-14 transition-transform duration-200 ease-out motion-reduce:transition-none" style={{ transform: `translateY(${-lift}px)` }}>
            <button
              ref={toggle}
              type="button"
              aria-expanded={open}
              aria-label={open ? 'Menüyü kapat' : 'Menüyü aç'}
              onClick={() => setOpen(!open)}
              className={`pointer-events-auto absolute inset-0 z-10 grid place-items-center rounded-full shadow-[0_8px_24px_rgba(0,0,0,0.45)] transition-colors duration-200 active:scale-95 ${open ? 'bg-[#e5293a] text-white' : 'bg-a1 text-solid'}`}
            >
              <svg viewBox="0 0 24 24" aria-hidden fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round"
                className={`size-7 transition-transform duration-300 ease-out motion-reduce:transition-none ${open ? 'rotate-[135deg]' : ''}`}>
                <path d="M12 5v14M5 12h14" />
              </svg>
            </button>
            <ul inert={!open}>
              {petals.map((p, i) => {
                const angle = (((i / (petals.length - 1) - 0.5) * SPREAD - 45) * Math.PI) / 180
                const at = `translate(${Math.round(RADIUS * Math.sin(angle))}px, ${Math.round(-RADIUS * Math.cos(angle))}px)`
                return (
                  <li key={p.id} className="absolute inset-0.5 transition-[transform,opacity] duration-300 ease-out motion-reduce:transition-none"
                    style={{ transform: open ? at : 'scale(0.3)', opacity: open ? 1 : 0, transitionDelay: open ? `${i * 25}ms` : '0ms' }}>
                    <button type="button" aria-current={p.active ? 'page' : undefined} onClick={() => { close(); p.onPick() }}
                      className={`flex size-13 flex-col items-center justify-center rounded-full ${open ? 'pointer-events-auto' : ''} ${p.active ? 'bg-a1 text-solid' : 'glass-nav text-ink active:bg-glass-strong'}`}>
                      <svg viewBox="0 0 24 24" aria-hidden className="size-[18px]" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                        <path d={p.d} />
                      </svg>
                      <span className="mt-0.5 text-[10px] leading-none font-medium">{p.label}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      </nav>
    </>
  )
}
