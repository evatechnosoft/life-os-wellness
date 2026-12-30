export const MAX_ZOOM = 2.4

export interface Zoom {
  scale: number
  /** Dikey kayma, piksel; figurun ortasi 0. */
  y: number
}

/** Kolun itilme payi (-1..1) -> donme hizi (derece/sn): az itince ince ayar, sonuna kadar itince hizli. */
export const stickSpeed = (push: number): number => 240 * push * Math.abs(push)

export const FIT: Zoom = { scale: 1, y: 0 }

/** Kayma figurun disina tasmaz: buyumus figurun ustu ve alti cercevenin kenarinda durur. */
export function pan({ scale, y }: Zoom, height: number): Zoom {
  const room = (height * (scale - 1)) / 2
  return { scale, y: Math.min(room, Math.max(-room, y)) }
}

/**
 * Cimdik: `from` ile baslayan hareketin yeni hali. `at` / `to` iki parmagin ortasi (figurun ortasina gore):
 * parmaklarin altindaki kas, parmaklarla birlikte gider.
 */
export function pinch(from: Zoom, factor: number, at: number, to: number, height: number): Zoom {
  const scale = Math.min(MAX_ZOOM, Math.max(1, from.scale * factor))
  return pan({ scale, y: to - ((at - from.y) * scale) / from.scale }, height)
}
