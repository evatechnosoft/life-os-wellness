/** Figurun yaninda duran kartin bicimi: vucuda bakan kenar figurun dis hattini izler. */

/** `step` pikselde bir satirda figurun sol ve sag kenari (CSS pikseli); figur o satirda yoksa null. */
export interface Outline { step: number; rows: ([left: number, right: number] | null)[] }
export type Side = 'left' | 'right'

/** Kart vucuttan bu kadar uzak durur ama yazi sigsin diye `LEAST`ten dar olmaz. */
const GAP = 6
const LEAST = 118
const RADIUS = 16
/** Hat bu kadar satir yukari ve asagi yumusatilir. */
const SOFT = 6
/** Kenar yazidan vucuda dogru en cok bu kadar uzar; girintiyi doldurmaz. */
const DEPTH = 14
/** Egri hep ayni sayida nokta: iki bicim arasinda CSS gecisi calissin. */
const POINTS = 40

/** Kucuk bir cizimin saydamligindan dis hat. */
export function trace(rgba: Uint8ClampedArray, width: number, step: number): Outline {
  const rows: Outline['rows'] = []
  for (let at = 3; at < rgba.length; at += width * 4) {
    let [left, right] = [-1, -1]
    for (let x = 0; x < width; x++) if (rgba[at + x * 4]! > 100) { if (left < 0) left = x; right = x }
    rows.push(left < 0 ? null : [left * step, (right + 1) * step])
  }
  return { step, rows }
}

/** Her satirda kartin vucuda bakan kenarinin ne kadar iceri girecegi. `x`: kartin sol kenari. */
export function insets({ rows }: Outline, side: Side, x: number, width: number): number[] {
  const need = rows.map((r) => {
    if (r === null) return 0
    const inside = side === 'right' ? r[1] + GAP - x : x + width - r[0] + GAP
    return Math.max(0, Math.min(width - LEAST, inside))
  })
  const near = (list: number[], i: number, by: number): number[] => list.slice(Math.max(0, i - by), i + by + 1)
  const mean = (list: number[]): number[] => list.map((_, i) => { const n = near(list, i, SOFT); return n.reduce((a, b) => a + b, 0) / n.length })
  // Once cevredeki en genis yer, sonra iki kez ortalama: kosesiz yumusar ama vucuda binmez.
  return mean(mean(need.map((_, i) => Math.max(...near(need, i, 2 * SOFT)))))
}

/** Sakin kenar: `most` (yazinin hizasi) cevresinde hatti izler, derin girintide `DEPTH`te yavasca durur. */
export function calm(list: number[], most: number): number[] {
  return list.map((v) => most - DEPTH * (1 - Math.exp(-Math.max(0, most - v) / DEPTH)))
}

/** `from`-`to` arasindaki en buyuk girinti. */
export function widest(list: number[], step: number, from: number, to: number): number {
  return Math.max(0, ...list.slice(Math.max(0, Math.floor(from / step)), Math.max(0, Math.ceil(to / step) + 1)))
}

/** Kartin SVG yolu; `top` kartin figur icindeki yeri. */
export function cardPath(list: number[], step: number, top: number, width: number, height: number, side: Side): string {
  const edge = (y: number): number => {
    const at = Math.max(0, Math.min(list.length - 1, (top + y) / step))
    const low = Math.floor(at)
    return list[low]! + ((list[low + 1] ?? list[low]!) - list[low]!) * (at - low)
  }
  const p = (x: number, y: number): string => `${(side === 'right' ? x : width - x).toFixed(1)} ${y.toFixed(1)}`
  const [first, last] = [edge(RADIUS), edge(height - RADIUS)]
  const curve = Array.from({ length: POINTS }, (_, i) => {
    const y = height - RADIUS - ((i + 1) / POINTS) * (height - 2 * RADIUS)
    return `L${p(edge(y), y)}`
  })
  return [
    `M${p(first + RADIUS, 0)}`, `L${p(width - RADIUS, 0)}`, `Q${p(width, 0)} ${p(width, RADIUS)}`,
    `L${p(width, height - RADIUS)}`, `Q${p(width, height)} ${p(width - RADIUS, height)}`,
    `L${p(last + RADIUS, height)}`, `Q${p(last, height)} ${p(last, height - RADIUS)}`,
    ...curve, `Q${p(first, 0)} ${p(first + RADIUS, 0)}`, 'Z',
  ].join(' ')
}
