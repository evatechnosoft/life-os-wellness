import type { Heat } from '../lib/muscleHeat'

export type View = 'front' | 'back'

/** `front-chest.webp`: ayni kadrajda saydam katman. Goruntusu olmayan kas cizilmez. */
const LAYERS = Object.fromEntries(
  Object.entries(import.meta.glob<string>('../assets/muscles/*.webp', { eager: true, query: '?url', import: 'default' })).map(
    ([path, url]) => [path.split('/').at(-1)!.replace('.webp', ''), url],
  ),
)

/** Sirasi gelmeyen kas soluk; tek set bile acikca yanar, plan bitince tam parlar. */
const opacity = (done: number): number => (done === 0 ? 0.3 : 0.65 + 0.35 * done)

/** Kas figuru: govde + yanan kas katmanlari. Boyu kapsayici verir; anlatimi cagiran yazar. */
export function MuscleFigure({ heat, view, className = '' }: { heat: Heat; view: View; className?: string }) {
  return (
    <div aria-hidden className={`relative aspect-[462/1100] ${className}`}>
      <img src={LAYERS[`${view}-body`]} alt="" draggable={false} className="absolute inset-0 size-full" />
      {Object.entries(heat).map(([muscle, { role, done }]) => {
        const src = LAYERS[`${view}-${muscle.replaceAll(' ', '-')}`]
        return src ? (
          <img
            key={muscle}
            src={src}
            alt=""
            draggable={false}
            className={`muscle-lit absolute inset-0 size-full ${role === 'assist' ? 'muscle-assist' : ''}`}
            style={{ opacity: opacity(done) }}
          />
        ) : null
      })}
    </div>
  )
}

/** Renk anahtari; `names` verilirse kaslari da yazar. */
export function MuscleKey({ tone, label, names }: { tone: 'work' | 'wait' | 'assist'; label: string; names?: string[] }) {
  if (names?.length === 0) return null
  const dot = { work: 'bg-muscle', wait: 'bg-muscle/35', assist: 'bg-muscle-assist' }[tone]
  return (
    <p className="flex items-baseline gap-2 text-[12px] leading-snug text-ink-dim">
      <span aria-hidden className={`size-2 shrink-0 rounded-full ${dot}`} />
      <span>
        <span className="text-ink">{label}</span>
        {names && `: ${names.join(', ')}`}
      </span>
    </p>
  )
}
