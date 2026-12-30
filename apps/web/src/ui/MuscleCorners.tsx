import { useEffect, useState } from 'react'

import { useBack } from '../lib/back'
import { type Heat, musclesOf, muscleTitle, type Tone } from '../lib/muscleHeat'
import { DOT } from './MuscleFigure'

export interface Corner { tone: Tone; label: string }

/** Figurun alt koselerindeki kas listeleri: dugme yukari ve iceri dogru acilir, secilen kasin hareketleri gelir. */
export function MuscleCorners({ heat, left, right, className, onPick }: {
  heat: Heat
  left: Corner[]
  right: Corner[]
  className: string
  onPick: (muscle: string, x: number, y: number) => void
}) {
  const [open, setOpen] = useState<'left' | 'right' | null>(null)
  const close = (): void => setOpen(null)
  useBack(open !== null, close)
  useEffect(() => {
    if (open === null) return
    const outside = (e: PointerEvent): void => { if (!(e.target as Element).closest('[data-corner]')) setOpen(null) }
    const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape') setOpen(null) }
    window.addEventListener('pointerdown', outside)
    window.addEventListener('keydown', onKey)
    return () => { window.removeEventListener('pointerdown', outside); window.removeEventListener('keydown', onKey) }
  }, [open])

  return (
    <div className={`pointer-events-none absolute inset-x-3 top-0 z-10 flex items-end justify-between ${className}`}>
      {([['left', left], ['right', right]] as const).map(([side, corners]) => {
        const groups = corners.map((c) => ({ ...c, muscles: musclesOf(heat, c.tone) })).filter((c) => c.muscles.length > 0)
        if (groups.length === 0) return <span key={side} />
        return (
          <div key={side} data-corner className="pointer-events-auto relative">
            {open === side && (
              <div className={`absolute bottom-full mb-2 max-h-[52svh] w-44 overflow-y-auto rounded-field border border-edge bg-solid p-1.5 shadow-[0_18px_50px_rgba(0,0,0,0.6)] ${side === 'left' ? 'left-0' : 'right-0'}`}>
                {groups.map((g) => (
                  <section key={g.tone} aria-label={g.label}>
                    {groups.length > 1 && <p className="px-2 pt-1 text-[12px] text-ink-dim">{g.label}</p>}
                    <ul>
                      {g.muscles.map((m) => (
                        <li key={m}>
                          <button type="button" className="flex min-h-11 w-full items-center gap-2 rounded-field px-2 text-left text-sm active:bg-glass-strong"
                            onClick={(e) => { const at = e.currentTarget.getBoundingClientRect(); close(); onPick(m, at.x + at.width / 2, at.y + at.height / 2) }}>
                            <span aria-hidden className={`size-2 shrink-0 rounded-full ${DOT[g.tone]}`} />
                            {muscleTitle(m)}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            )}
            <button type="button" aria-expanded={open === side} onClick={() => setOpen(open === side ? null : side)}
              className="glass-nav flex min-h-11 items-center gap-1.5 rounded-full px-3 text-[12px] text-ink">
              {groups.map((g) => (
                <span key={g.tone} className="flex items-center gap-1.5">
                  <span aria-hidden className={`size-2 rounded-full ${DOT[g.tone]}`} />
                  {g === groups[0] && g.label} <span className="tabular-nums text-ink-dim">{g.muscles.length}</span>
                </span>
              ))}
              <svg viewBox="0 0 24 24" aria-hidden className={`size-3.5 transition-transform motion-reduce:transition-none ${open === side ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round"><path d="M6 15l6-6 6 6" /></svg>
            </button>
          </div>
        )
      })}
    </div>
  )
}
