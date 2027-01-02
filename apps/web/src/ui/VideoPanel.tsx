import { useEffect, useRef, useSyncExternalStore } from 'react'

import type { Exercise } from '../lib/exercises'
import { t } from '../lib/i18n'
import { videoFrame } from './videoDock'

export const VideoIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden className="size-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round">
    <rect x="3" y="6" width="12" height="12" rx="2.5" />
    <path d="m15 10.5 6-3.5v10l-6-3.5" />
  </svg>
)

const watchNet = (notify: () => void): (() => void) => {
  for (const e of ['online', 'offline']) window.addEventListener(e, notify)
  return () => { for (const e of ['online', 'offline']) window.removeEventListener(e, notify) }
}

/** Hareketin videosu, figurun yerinde ve ayni boyda; istenirse kosedeki kucuk pencereye gecer. */
export function VideoPanel({ ex, onClose, onSmall }: { ex: Exercise; onClose: () => void; onSmall: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  const online = useSyncExternalStore(watchNet, () => navigator.onLine)
  useEffect(() => {
    if (!online) return
    const frame = videoFrame(ex)
    if (frame === null) return
    frame.className = 'size-full'
    box.current!.append(frame)
    return () => frame.remove()
  }, [ex, online])
  const button = 'min-h-11 flex-1 rounded-field bg-glass-strong px-3 text-sm'
  return (
    <div>
      <div ref={box} className="aspect-square overflow-hidden rounded-field border border-edge-soft bg-black">
        {!online && <p className="grid size-full place-items-center p-4 text-center text-sm text-ink-dim">{t('Video için internet gerekir. Bağlantı gelince kendiliğinden açılır.')}</p>}
      </div>
      <div className="mt-2 flex gap-2">
        <button type="button" onClick={onClose} className={button}>{t('Harekete dön')}</button>
        <button type="button" onClick={onSmall} className={button}>{t('Küçük pencere')}</button>
      </div>
    </div>
  )
}
