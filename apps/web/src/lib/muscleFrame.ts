import regions from '../data/muscleRegions.json'
import { ramp } from './muscleLook'

/** Kac acida cekildi; 0 = on, yarisi = arka. */
export const FRAMES = 36
export const BACK = FRAMES / 2

/** Bir acinin iki goruntusu: govde (RGBA) ve ayni kadrajda kas numaralari (0 = kas yok). */
export interface Frame {
  width: number
  height: number
  body: Uint8ClampedArray
  ids: Uint8Array
  /** Pikselin kendi kasinin icindeki yeri: kenarda 0, en ortada 255. */
  cores: Uint8Array
}

/** Kas adi -> renk (0..255), opaklik ve ne kadar calistigi (0..1). */
export type Paint = Record<string, { rgb: [number, number, number]; alpha: number; amount: number }>

/** Her pikselin kasinin kenarina uzakligi, o kasin en kalin yerine oranla. */
export function readCores(ids: Uint8Array, width: number): Uint8Array {
  const far = new Uint16Array(ids.length)
  const last = ids.length - 1
  const sweep = (from: number, step: 1 | -1): void => {
    for (let i = from; i >= 0 && i <= last; i += step) {
      const id = ids[i]!
      if (id === 0) continue
      const [beside, beyond] = [i - step, i - step * width]
      far[i] = 1 + Math.min(
        step === 1 ? 65534 : far[i]! - 1,
        ids[beside] === id ? far[beside]! : 0,
        ids[beyond] === id ? far[beyond]! : 0,
      )
    }
  }
  sweep(0, 1)
  sweep(last, -1)
  const thickest = new Uint16Array(256)
  for (let i = 0; i <= last; i++) thickest[ids[i]!] = Math.max(thickest[ids[i]!]!, far[i]!)
  return Uint8Array.from(far, (d, i) => (d === 0 ? 0 : Math.round((255 * d) / thickest[ids[i]!]!)))
}

/** Numara goruntusunde kaslar 10'ar arayla kodlu (`render_spin.py`). */
export function readIds(rgba: Uint8ClampedArray): Uint8Array {
  const ids = new Uint8Array(rgba.length / 4)
  for (let i = 0; i < ids.length; i++) ids[i] = Math.round(rgba[i * 4]! / 10)
  return ids
}

/** Kasin kenari, ortasinin yogunlugunun bu oranindadir. */
export const EDGE = 0.35
const ICE = [176, 208, 240]
const TONE = Uint8Array.from({ length: 256 }, (_, v) => 255 * (v / 255) ** 0.72)

/**
 * Yanan kaslari boyar: govdenin isigi kalir, rengi degisir. Kasin ortasi ve cok calisan kas koyu, kenari ve az calisan aciktir.
 * Doner: yalniz yanan pikseller - cagiran bunu govdenin ustune koyar ve isimasini bundan uretir.
 */
export function paintLit({ body, ids, cores }: Frame, paint: Paint): Uint8ClampedArray<ArrayBuffer> {
  const byId = [undefined, ...regions.map((m) => paint[m])]
  const out = new Uint8ClampedArray(body.length)
  for (let i = 0; i < ids.length; i++) {
    const p = byId[ids[i]!]
    if (p === undefined) continue
    const o = i * 4
    const light = 0.22 + (0.3 * body[o]! + 0.59 * body[o + 1]! + 0.11 * body[o + 2]!) / 243
    const amount = p.amount * (EDGE + ((1 - EDGE) * cores[i]!) / 255)
    for (let c = 0; c < 3; c++) {
      const v = ramp(p.rgb[c]!, amount)
      out[o + c] = light < 0.5 ? v * 2 * light : 255 - (255 - v) * 2 * (1 - light)
    }
    out[o + 3] = body[o + 3]! * p.alpha
  }
  return out
}

/** Govdeyi hareket eden figurun acik celik tonuna getirir; camda buz mavisine doner, golgeler saydamlasir. */
export function paintBody({ body }: Frame, glass: boolean): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(body.length)
  for (let o = 0; o < body.length; o += 4) {
    const light = Math.max(body[o]!, body[o + 1]!, body[o + 2]!) / 255
    for (let c = 0; c < 3; c++) out[o + c] = glass ? 0.35 * TONE[body[o + c]!]! + 0.65 * ICE[c]! : TONE[body[o + c]!]!
    out[o + 3] = body[o + 3]! * (glass ? 0.08 + 0.85 * light ** 1.6 : 1)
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
