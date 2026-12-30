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
  for (let i = 0; i <= last; i++) {
    const id = ids[i]!
    if (id === 0) continue
    const beside = ids[i - 1] === id ? far[i - 1]! : 0
    const above = ids[i - width] === id ? far[i - width]! : 0
    far[i] = 1 + (beside < above ? beside : above)
  }
  const thickest = new Uint16Array(256)
  for (let i = last; i >= 0; i--) {
    const id = ids[i]!
    if (id === 0) continue
    const beside = ids[i + 1] === id ? far[i + 1]! : 0
    const below = ids[i + width] === id ? far[i + width]! : 0
    const d = Math.min(far[i]!, 1 + (beside < below ? beside : below))
    far[i] = d
    if (d > thickest[id]!) thickest[id] = d
  }
  const cores = new Uint8Array(ids.length)
  for (let i = 0; i <= last; i++) if (far[i] !== 0) cores[i] = Math.round((255 * far[i]!) / thickest[ids[i]!]!)
  return cores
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
const TONE = Uint8Array.from({ length: 256 }, (_, v) => 255 * (v / 255) ** 0.85)
// Golge derin, parlama yumusak: en acik yer bile rengini korur.
const SHADE = Float32Array.from({ length: 256 }, (_, v) => 0.16 + 1.5 * (v / 255) ** 0.8)
const SHINE = Float32Array.from({ length: 256 }, (_, v) => 0.35 * Math.max(0, v / 255 - 0.45))

/**
 * Yanan kaslari boyar: govdenin isigi kalir, rengi degisir. Kasin ortasi ve cok calisan kas koyu, kenari ve az calisan aciktir.
 * Iki kasin sinirinda renk ve opaklik komsu piksellerin ortalamasidir, kenar tirtikli durmaz.
 * Doner: yalniz yanan pikseller - cagiran bunu govdenin ustune koyar ve isimasini bundan uretir.
 */
export function paintLit({ body, ids, cores, width }: Frame, paint: Paint): Uint8ClampedArray<ArrayBuffer> {
  const byId = [undefined, ...regions.map((m) => paint[m])]
  // Kas basina 256 kademe renk: ayni hesap her pikselde yapilmaz.
  const tones = byId.map((p) => p && Uint8Array.from({ length: 768 }, (_, k) =>
    ramp(p.rgb[k % 3]!, (p.amount * (EDGE + ((1 - EDGE) * Math.floor(k / 3)) / 255))),
  ))
  const out = new Uint8ClampedArray(body.length)
  const around = [-width - 1, -width, -width + 1, -1, 0, 1, width - 1, width, width + 1]
  for (let i = 0; i < ids.length; i++) {
    const o = i * 4
    if (body[o + 3] === 0) continue
    const id = ids[i]!
    const tone = tones[id]
    let r = 0
    let g = 0
    let b = 0
    let alpha = 0
    if (ids[i - 1] === id && ids[i + 1] === id && ids[i - width] === id && ids[i + width] === id) {
      if (tone === undefined) continue
      const k = cores[i]! * 3
      r = tone[k]!
      g = tone[k + 1]!
      b = tone[k + 2]!
      alpha = byId[id]!.alpha
    } else {
      let lit = 0
      let seen = 0
      for (let n = 0; n < 9; n++) {
        const j = i + around[n]!
        if ((body[j * 4 + 3] ?? 0) < 128) continue // figurun disi sayilmaz: dis kenar soluklasmasin
        seen++
        const near = tones[ids[j]!]
        if (near === undefined) continue
        lit++
        const k = cores[j]! * 3
        r += near[k]!
        g += near[k + 1]!
        b += near[k + 2]!
        alpha += byId[ids[j]!]!.alpha
      }
      if (lit === 0) continue
      r /= lit
      g /= lit
      b /= lit
      alpha /= seen
    }
    const light = (77 * body[o]! + 151 * body[o + 1]! + 28 * body[o + 2]!) >> 8
    const shade = SHADE[light]!
    const shine = SHINE[light]!
    out[o] = Math.min(255, r * shade) * (1 - shine) + 255 * shine
    out[o + 1] = Math.min(255, g * shade) * (1 - shine) + 255 * shine
    out[o + 2] = Math.min(255, b * shade) * (1 - shine) + 255 * shine
    out[o + 3] = body[o + 3]! * alpha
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
