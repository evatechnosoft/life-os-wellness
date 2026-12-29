import regions from '../data/muscleRegions.json'

/** Kac acida cekildi; 0 = on, yarisi = arka. */
export const FRAMES = 36
export const BACK = FRAMES / 2

/** Bir acinin iki goruntusu: govde (RGBA) ve ayni kadrajda kas numaralari (0 = kas yok). */
export interface Frame {
  width: number
  height: number
  body: Uint8ClampedArray
  ids: Uint8Array
}

/** Kas adi -> renk (0..255) ve ne kadar yandigi (0..1). */
export type Paint = Record<string, { rgb: [number, number, number]; alpha: number }>

/** Numara goruntusunde kaslar 10'ar arayla kodlu (`render_spin.py`). */
export function readIds(rgba: Uint8ClampedArray): Uint8Array {
  const ids = new Uint8Array(rgba.length / 4)
  for (let i = 0; i < ids.length; i++) ids[i] = Math.round(rgba[i * 4]! / 10)
  return ids
}

/**
 * Yanan kaslari boyar: govdenin isigi kalir, rengi degisir (koyu yer koyu renk, parlak yer beyaza yakin).
 * Doner: yalniz yanan pikseller - cagiran bunu govdenin ustune koyar ve isimasini bundan uretir.
 */
export function paintLit({ body, ids }: Frame, paint: Paint): Uint8ClampedArray<ArrayBuffer> {
  const byId = [undefined, ...regions.map((m) => paint[m])]
  const out = new Uint8ClampedArray(body.length)
  for (let i = 0; i < ids.length; i++) {
    const p = byId[ids[i]!]
    if (p === undefined) continue
    const o = i * 4
    const light = 0.22 + (0.3 * body[o]! + 0.59 * body[o + 1]! + 0.11 * body[o + 2]!) / 243
    for (let c = 0; c < 3; c++) {
      const v = p.rgb[c]!
      out[o + c] = light < 0.5 ? v * 2 * light : 255 - (255 - v) * 2 * (1 - light)
    }
    out[o + 3] = body[o + 3]! * p.alpha
  }
  return out
}

/** Parmak ince kasi tam tutturamaz: figur eninin bu orani kadar yakinindaki kas da sayilir. */
const REACH = 0.07

/** Dokunulan noktadaki kas; x ve y figurun orani, 0..1. Kafa, el, ayak ve bosluk null. */
export function muscleAt({ ids, width, height }: Frame, x: number, y: number): string | null {
  const cx = Math.floor(x * width)
  const cy = Math.floor(y * height)
  const reach = Math.round(REACH * width)
  let best = 0
  let near = reach * reach + 1
  for (let j = Math.max(0, cy - reach); j <= Math.min(height - 1, cy + reach); j++) {
    for (let i = Math.max(0, cx - reach); i <= Math.min(width - 1, cx + reach); i++) {
      const d = (i - cx) ** 2 + (j - cy) ** 2
      const id = ids[j * width + i]!
      if (id !== 0 && d < near) { best = id; near = d }
    }
  }
  return best === 0 ? null : regions[best - 1]!
}
