import type { Heat } from '../lib/muscleHeat'

export type View = 'front' | 'back'

/** `front-chest.webp`: ayni kadrajda saydam katman. Goruntusu olmayan kas cizilmez. */
const LAYERS = Object.fromEntries(
  Object.entries(import.meta.glob<string>('../assets/muscles/*.webp', { eager: true, query: '?url', import: 'default' })).map(
    ([path, url]) => [path.split('/').at(-1)!.replace('.webp', ''), url],
  ),
)

/** Kas figuru: govde + yanan kas katmanlari. Boyu kapsayici verir; anlatimi cagiran yazar. */
export function MuscleFigure({ heat, view, className = '' }: { heat: Heat; view: View; className?: string }) {
  return (
    <div aria-hidden className={`relative aspect-[462/1100] ${className}`}>
      <img src={LAYERS[`${view}-body`]} alt="" draggable={false} className="absolute inset-0 size-full" />
      {Object.entries(heat).map(([muscle, level]) => {
        const src = LAYERS[`${view}-${muscle.replaceAll(' ', '-')}`]
        return src && level > 0 ? (
          <img key={muscle} src={src} alt="" draggable={false} className="muscle-lit absolute inset-0 size-full" style={{ opacity: level }} />
        ) : null
      })}
    </div>
  )
}
