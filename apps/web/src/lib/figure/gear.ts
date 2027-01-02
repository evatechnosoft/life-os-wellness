import type { Grips, V3 } from './pose'

export type Tone = 'pad' | 'steel' | 'iron' | 'rope' | 'grip'
/** Alet parcasi. `rod`/`ball` tekrar boyunca boy degistirir; digerleri oldugu gibi tasinir. */
export type Prop =
  | { kind: 'rod'; from: V3; to: V3; r: number; tone: Tone }
  | { kind: 'ball'; at: V3; r: number; tone: Tone }
  /** `back` beli dar sirt pedi, `saddle` onu dar sele, `plate` ustu kemerli ayak pedi. */
  | { kind: 'box' | 'back' | 'saddle' | 'plate'; at: V3; size: V3; tilt?: number; tone: Tone }
  /** Agirlik kulesi: `turn` 0 one bakar, 90 figurun soluna; `lift` 0..1 kalkan agirlik; `label` salondaki numara. */
  | { kind: 'tower'; at: V3; turn: number; lift: number; label?: string }

const RAD = Math.PI / 180
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t
export const mixV = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
/** Uc duruslu yol: `middle`dan t = 0.5'te gecer, arada kirilmaz. */
export const arcV = (a: V3, middle: V3, b: V3, t: number): V3 =>
  [0, 1, 2].map((i) => {
    const bend = 2 * middle[i]! - (a[i]! + b[i]!) / 2
    return (1 - t) * (1 - t) * a[i]! + 2 * t * (1 - t) * bend + t * t * b[i]!
  }) as V3
/** Yandan bakista yon: 0 = one, 90 = yukari, 180 = arkaya. */
export const dir = (degrees: number): V3 => [0, Math.sin(degrees * RAD), Math.cos(degrees * RAD)]
export const polar = ([x, y, z]: V3, length: number, degrees: number): V3 => {
  const [, dy, dz] = dir(degrees)
  return [x, y + length * dy, z + length * dz]
}
/** Govdeye gore nokta: legenden yukari `up`, one `front`. */
export const onBody = (at: V3, tilt: number, x: number, up: number, front: number): V3 => {
  const [c, s] = [Math.cos(tilt * RAD), Math.sin(tilt * RAD)]
  return [at[0] + x, at[1] + up * c - front * s, at[2] + up * s + front * c]
}
const FORWARD: V3 = [0, 0, 1]

// ---- temel parcalar
export const rod = (from: V3, to: V3, r: number, tone: Tone): Prop => ({ kind: 'rod', from, to, r, tone })
export const box = (at: V3, size: V3, tone: Tone = 'pad', tilt = 0): Prop => ({ kind: 'box', at, size, tone, tilt })
/** Kivrik boru: koseleri yuvarlak. */
export const pipe = (points: V3[], r = 0.026, tone: Tone = 'steel'): Prop[] =>
  points.flatMap((p, i): Prop[] => [...(i > 0 ? [rod(points[i - 1]!, p, r, tone)] : []), { kind: 'ball', at: p, r, tone }])
export const both = (part: (side: 1 | -1) => Prop[]): Prop[] => [...part(1), ...part(-1)]
export const roller = (y: number, z: number, half = 0.2): Prop[] => [
  rod([-half - 0.03, y, z], [half + 0.03, y, z], 0.014, 'steel'), rod([-half, y, z], [-0.02, y, z], 0.052, 'pad'), rod([0.02, y, z], [half, y, z], 0.052, 'pad'),
]
export const cable = (from: V3, to: V3): Prop => rod(from, to, 0.005, 'rope')
/** Yatay bar; `plates` agirlik yaricapi. */
export const bar = (y: number, z: number, half: number, plates = 0): Prop[] => [
  rod([-half, y, z], [half, y, z], 0.014, 'steel'),
  ...(plates > 0 ? both((s) => [rod([s * (half - 0.11), y, z], [s * (half - 0.05), y, z], plates, 'iron')]) : []),
]
/** EZ bar: tutus yerinde kirik, uclarda sabit agirlik. */
export const ezBar = (y: number, z: number, grip: number, half = 0.46): Prop[] => [
  ...both((s) => [
    ...pipe([[0, y - 0.012, z], [s * (grip - 0.09), y - 0.012, z], [s * grip, y, z], [s * (grip + 0.09), y + 0.012, z], [s * half, y, z]], 0.014),
    rod([s * (half - 0.09), y, z], [s * (half - 0.01), y, z], 0.085, 'iron'),
  ]),
]
export const dumbbell = (at: V3, axis: V3): Prop[] => {
  const l = Math.hypot(...axis)
  const p = (k: number): V3 => [at[0] + (axis[0] / l) * k, at[1] + (axis[1] / l) * k, at[2] + (axis[2] / l) * k]
  return [rod(p(-0.09), p(0.09), 0.014, 'steel'), ...both((s) => [rod(p(s * 0.07), p(s * 0.14), 0.056, 'iron'), rod(p(s * 0.14), p(s * 0.146), 0.03, 'steel')])]
}
/** Iki elde dambil; `axis` basparmagin yonuyle ayni cizgidedir. */
export const dumbbells = (g: Grips, axis: V3): Prop[] => [...dumbbell(g.L, axis), ...dumbbell(g.R, [-axis[0], axis[1], axis[2]])]
/** Siyah kauculuk kulplar. */
export const handles = (g: Grips, axis: V3): Prop[] => both((s) => {
  const p = s === 1 ? g.L : g.R
  const at = (k: number): V3 => [p[0] + s * axis[0] * k, p[1] + axis[1] * k, p[2] + axis[2] * k]
  return [rod(at(-0.075), at(0.075), 0.018, 'grip'), rod(at(0.075), at(0.085), 0.02, 'steel')]
})
/** Kablo makarasi ve onu tasiyan kol. */
export const pulley = ([x, y, z]: V3): Prop[] => [rod([x - 0.013, y, z], [x + 0.013, y, z], 0.05, 'iron'), rod([x - 0.02, y, z], [x + 0.02, y, z], 0.014, 'steel')]

// ---- salondaki makinelerin ortak parcalari (docs/assets/gym)
export const tower = (at: V3, turn: number, lift: number, label?: string): Prop => ({ kind: 'tower', at, turn, lift, label })
/** Figurun sag yanindaki kule: kamera soldan baktigi icin arkada kalir. */
export const sideTower = (lift: number, z = -0.1, label?: string): Prop => tower([-0.86, 0, z], 0, lift, label)

/** Life Fitness koltugu: sele, beli dar sirt pedi, bas pedi, gumus direk. */
export const chair = (top: number, z: number, lean: number, head = true): Prop[] => {
  const on = (up: number, front: number): V3 => onBody([0, top + 0.14, z], -lean, 0, up, front)
  return [
    { kind: 'saddle', at: [0, top - 0.035, z + 0.05], size: [0.42, 0.07, 0.42], tone: 'pad' },
    { kind: 'back', at: on(0.22, -0.16), size: [0.32, 0.56, 0.06], tilt: -lean, tone: 'pad' },
    ...(head ? [box(on(0.63, -0.155), [0.24, 0.22, 0.055], 'pad', -lean)] : []),
    ...pipe([[0, 0.05, z + 0.1], [0, top - 0.09, z + 0.02]], 0.035),
    ...pipe([on(head ? 0.66 : 0.4, -0.215), on(-0.1, -0.215), [0, 0.05, z - 0.3], [0, 0.05, z + 0.16]], 0.032),
  ]
}
/** Bacak makinelerinin koltugu: uzun ped, iki yanda gumus ayak. */
export const legChair = (top: number, z: number, lean: number): Prop[] => [
  box([0, top - 0.04, z + 0.12], [0.4, 0.08, 0.54]),
  { kind: 'back', at: onBody([0, top + 0.14, z], -lean, 0, 0.26, -0.165), size: [0.34, 0.68, 0.06], tilt: -lean, tone: 'pad' },
  ...both((s) => [
    ...pipe([[s * 0.17, 0.02, z + 0.26], [s * 0.15, top - 0.1, z + 0.16], [s * 0.15, top - 0.1, z - 0.2], [s * 0.17, 0.02, z - 0.34]], 0.028),
    rod([s * 0.21, top + 0.02, z - 0.06], [s * 0.21, top + 0.02, z + 0.1], 0.018, 'grip'),
    ...pipe([[s * 0.21, top + 0.02, z - 0.06], [s * 0.19, top - 0.09, z - 0.06]], 0.012),
  ]),
]
/** Ayarli sehpa: `lean` sirtin yatikligi; 90 duz. */
export const benchFrame = (top: number, from: number, to: number): Prop[] => [
  box([0, top - 0.04, (from + to) / 2], [0.29, 0.075, to - from]),
  rod([0, top - 0.1, from + 0.08], [0, top - 0.1, to - 0.08], 0.024, 'steel'),
  ...[from + 0.12, to - 0.12].flatMap((z) => [rod([0, top - 0.1, z], [0, 0.03, z], 0.026, 'steel'), rod([-0.24, 0.03, z], [0.24, 0.03, z], 0.024, 'steel')]),
]
export const inclineBench = (top: number, lean: number): Prop[] => {
  const on = (up: number, front: number): V3 => onBody([0, top + 0.14, 0], -lean, 0, up, front)
  return [
    box([0, top - 0.04, 0.1], [0.29, 0.075, 0.34]), box(on(0.31, -0.165), [0.29, 0.8, 0.075], 'pad', -lean),
    ...pipe([[0, top - 0.09, 0.2], [0, 0.04, 0.3], [0, 0.04, -0.75]], 0.026), ...pipe([on(0.4, -0.21), [0, 0.04, -0.55]], 0.022),
    ...[0.3, -0.75].map((z) => rod([-0.24, 0.03, z], [0.24, 0.03, z], 0.024, 'steel')),
  ]
}
/** Askili bar sehpasinin direkleri: `z` bas tarafi, `hook` barin asildigi yukseklik. */
export const barRack = (z: number, hook: number): Prop[] => [
  ...both((s) => [
    ...pipe([[s * 0.56, 0.03, z + 0.14], [s * 0.56, hook + 0.16, z - 0.06]], 0.036), ...pipe([[s * 0.56, 0.03, z - 0.42], [s * 0.56, 0.72, z - 0.28], [s * 0.56, 0.86, z]], 0.028),
    ...[0, -0.14, -0.28].map((y) => box([s * 0.56, hook + y, z + 0.03], [0.03, 0.03, 0.1], 'steel')), rod([s * 0.56, 0.03, z + 0.14], [s * 0.56, 0.03, z - 0.42], 0.026, 'steel'),
    rod([s * 0.58, 0.36, z - 0.33], [s * 0.72, 0.36, z - 0.33], 0.016, 'steel'), rod([s * 0.61, 0.36, z - 0.33], [s * 0.68, 0.36, z - 0.33], 0.19, 'iron'),
  ]),
  ...[0.2, 0.38].map((y) => rod([-0.56, y, z + 0.1], [0.56, y, z + 0.1], 0.026, 'steel')),
]
/** Ters egim sehpasi: bas asagida, ayak bilekleri rulolarin altinda; `on` govdeye gore nokta. */
export const declineBench = (on: (up: number, front: number) => V3, tilt: number, ankle: V3): Prop[] => [
  box(on(0.36, -0.165), [0.29, 0.78, 0.075], 'pad', tilt), box(on(-0.17, -0.165), [0.29, 0.26, 0.075], 'pad', tilt),
  ...pipe([on(0.5, -0.23), on(-0.32, -0.23), [0, ankle[1] + 0.03, ankle[2] + 0.02], [0, 0.04, ankle[2] - 0.06]], 0.034),
  ...pipe([on(0.5, -0.23), [0, 0.04, on(0.5, 0)[2] + 0.04]], 0.034),
  ...[ankle[2] - 0.06, on(0.5, 0)[2] + 0.04].map((z) => rod([-0.26, 0.03, z], [0.26, 0.03, z], 0.028, 'steel')), ...roller(ankle[1] + 0.09, ankle[2] + 0.07, 0.24),
]
/** Kablo istasyonu: iki gumus direk, arada kule; `at` makaranin yeri, `face` bakis yonu. */
export const cableStation = (at: V3, face: number, lift: number): Prop[] => {
  const back = (k: number, side: number): V3 => {
    const [s, c] = [Math.sin(face * RAD), Math.cos(face * RAD)]
    return [at[0] - s * k + c * side, 0, at[2] - c * k - s * side]
  }
  const up = ([x, , z]: V3, y: number): V3 => [x, y, z]
  const post = back(0.09, 0)
  return [
    ...pulley(at), rod(up(post, 0), up(post, 2.1), 0.034, 'steel'), rod(up(post, at[1] - 0.09), up(post, at[1] + 0.09), 0.045, 'iron'),
    rod(up(post, at[1]), at, 0.016, 'steel'), tower(back(0.36, 0), face, lift),
    ...pipe([up(post, 2.1), up(back(0.4, 0), 2.1), up(back(0.4, 0), 1.5)], 0.03),
  ]
}
/** Lat istasyonu: kule onde, kol basin ustune uzanir, dizlerin ustunde rulolar. */
export const latStation = (lift: number, top: V3): Prop[] => [
  tower([0, 0, 0.86], 180, lift),
  ...both((s) => [rod([s * 0.13, 0, 0.62], [s * 0.13, 2.05, 0.62], 0.032, 'steel'), ...pipe([[s * 0.13, 2.05, 0.62], [s * 0.03, top[1] + 0.07, top[2]]], 0.026)]),
  ...pulley(top), ...pulley([0, 2.02, 0.56]),
  { kind: 'saddle', at: [0, 0.44, 0.05], size: [0.38, 0.07, 0.42], tone: 'pad' },
  ...pipe([[0, 0.4, 0.05], [0, 0.32, 0.14], [0, 0.32, 0.6]], 0.034), ...pipe([[0, 0.32, 0.1], [0, 0.04, -0.3]], 0.034), rod([-0.2, 0.03, -0.3], [0.2, 0.03, -0.3], 0.026, 'steel'),
  ...roller(0.69, 0.27, 0.25), ...pipe([[0, 0.69, 0.27], [0, 0.72, 0.4], [0, 0.5, 0.6]], 0.022),
]
/** Lat bari: uclari asagi kirik, tutus yerleri siyah; iki elden gecer. */
export const latBar = (y: number, z: number, grip: number): Prop[] => both((s) => [
  ...pipe([[0, y + 0.035, z], [s * (grip - 0.12), y + 0.035, z]], 0.014),
  ...pipe([[s * (grip - 0.12), y + 0.035, z], [s * (grip + 0.13), y - 0.038, z]], 0.019, 'grip'),
])
export const handleV = (g: Grips): Prop[] => [...handles(g, FORWARD), ...both((s) => {
  const p = s === 1 ? g.L : g.R
  return pipe([[p[0], p[1], p[2] + 0.08], [0, p[1] + 0.1, p[2]], [p[0], p[1], p[2] - 0.08]], 0.01)
})]
