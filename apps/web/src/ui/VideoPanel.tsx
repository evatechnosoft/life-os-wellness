import { useEffect, useRef } from 'react'

import type { Exercise } from '../lib/exercises'
import { videoFrame } from './videoDock'

export const VideoIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden className="size-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round">
    <rect x="3" y="6" width="12" height="12" rx="2.5" />
    <path d="m15 10.5 6-3.5v10l-6-3.5" />
  </svg>
)

/** Hareketin videosu, figurun yerinde ve ayni boyda; istenirse kosedeki kucuk pencereye gecer. */
export function VideoPanel({ ex, onClose, onSmall }: { ex: Exercise; onClose: () => void; onSmall: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const frame = videoFrame(ex)
    if (frame === null) return
    frame.className = 'size-full'
    box.current!.append(frame)
    return () => frame.remove()
  }, [ex])
  const button = 'min-h-11 flex-1 rounded-field bg-glass-strong px-3 text-sm'
  return (
    <div>
      <div ref={box} className="aspect-square overflow-hidden rounded-field border border-edge-soft bg-black" />
      <div className="mt-2 flex gap-2">
        <button type="button" onClick={onClose} className={button}>Harekete dön</button>
        <button type="button" onClick={onSmall} className={button}>Küçük pencere</button>
      </div>
    </div>
  )
}
