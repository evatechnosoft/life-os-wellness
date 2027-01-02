import {
  arcV, bar, barRack, benchFrame, both, box, cable, cableStation, chair, declineBench, dir, dumbbells, ezBar, handles, handleV, inclineBench, latBar, latStation, legChair,
  mix, mixV, onBody, pipe, polar, type Prop, rod, roller, sideTower, tower,
} from './gear'
import { ANKLE, type Foot, type Grips, type Hand, type Pose, type V3 } from './pose'

export interface Move {
  /** Kameranin yeri: onden figurun soluna dogru aci, yukseklik acisi. */
  view: [around: number, above: number]
  /** t = 0 baslangic, 1 bitis. */
  pose: (t: number) => Pose
  props?: (t: number, grips: Grips) => Prop[]
  /** Her tekrarda sag ve sol yer degistirir. */
  alternate?: boolean
  /** Gidip gelmez, doner: t = 1, t = 0 ile ayni durustur. */
  loop?: boolean
  /** Tutulan durus: yalniz nefes kadar oynar. */
  hold?: boolean
  /** Kasin baslangictaki ve bitisteki isigi (0..1); yazilmayan kas DEFAULT_GLOW ile yanar. */
  glow?: Record<string, Glow>
  /** Isigin toplandigi yer: gogsun yalniz ustu ya da alti. */
  zone?: [muscle: string, part: 'upper' | 'lower']
  /** Verilmezse kemikli `figure`. */
  model?: 'body'
}
export type Glow = [start: number, end: number]

/** Ana kas kasildikca parlar, yardimci kas daha soluk izler. */
export const DEFAULT_GLOW: Record<'work' | 'assist' | 'load', Glow> = { work: [0.35, 1], assist: [0.2, 0.75], load: [0.5, 0.5] }

// ---- olcu yardimcilari
export const RAD = Math.PI / 180
export const FORWARD: V3 = [0, 0, 1]
export const BACK: V3 = [0, 0, -1]
export const UP: V3 = [0, 1, 0]
export const DOWN: V3 = [0, -1, 0]
/** Basparmak yonleri (sol el): avuc asagi/one, avuc yukari/kendine. */
export const OVER: V3 = [-1, 0, 0]
export const UNDER: V3 = [1, 0, 0]
/** Avuclar birbirine bakar; `degrees` on kolun yonu. */
export const neutral = (degrees: number): V3 => dir(degrees + 90)

const SHIN = 0.38
export const FOREARM = 0.315
/** Diz sabit, baldir doner: `degrees` baldirin yonu, `point` ayak ucunun uzanmasi. */
export const shank = (knee: V3, degrees: number, point = 0): Pick<Foot, 'at' | 'toe' | 'up'> => ({
  at: polar(knee, SHIN, degrees), toe: dir(degrees + 90 - point), up: dir(degrees + 180 - point),
})
export const flat = (x: number, z: number, y = ANKLE): Foot => ({ at: [x, y, z], knee: [x, 0.2, 1], toe: [x * 0.8, 0, 1] })
/** Ayak ucu `ball`da sabit, topuk kalkar (`rise` derece; eksi: topuk asagi). */
export const onToes = (ball: V3, rise: number): Foot => ({
  at: [ball[0] - 0.035, ball[1] + 0.1 * Math.sin(rise * RAD) + 0.055 * Math.cos(rise * RAD), ball[2] - 0.095 * Math.cos(rise * RAD) + 0.055 * Math.sin(rise * RAD)],
  knee: FORWARD, toe: dir(-rise), up: dir(90 - rise), toes: Math.max(0, rise),
})
export const AT_SIDE: Hand = { at: [0.27, 0.84, 0.05], elbow: BACK, thumb: FORWARD, curl: 0.35 }
export const STAND: V3 = [0, 0.93, 0]
export const FEET = flat(0.11, 0)
/** Bugun sayfasinda duran figur; durusu modelin kendisinden gelir. */
export const STANDING: Move = { view: [0, 3], hold: true, model: 'body', pose: () => ({ at: STAND, foot: FEET, hand: AT_SIDE }) }

// ---- ayni kalibi paylasan hareketler
export const SEAT = 0.475
export const SIT: V3 = [0, 0.62, 0]
export const SITTING = flat(0.13, 0.4)
const THIGH = 0.4342
/** Uyluk pedde yatarken dizin yeri: kalcadan olculur, yoksa bacak uzaninca diz havaya kalkar. */
const seatedKnee = (lean: number): V3 => {
  const [, y, z] = onBody(SIT, -lean, 0, -0.046, 0.017)
  return [0.083, y, z + THIGH]
}
/** Oturan figurun omuz yeri. */
export const seatedShoulder = (lean: number): V3 => onBody(SIT, -lean, 0.165, 0.455, 0.012)

const pulldown = (grip: number, thumb: V3, elbow: V3, low: V3): Move => ({
  view: [146, 10],
  pose: (t) => ({
    at: SIT, tilt: mix(-3, -14, t), head: [mix(-10, -2, t), 0], blades: [mix(8, -5, t), mix(0, -10, t)],
    hand: { at: arcV([grip, 1.62, 0.1], [grip + (grip > 0.3 ? 0.03 : 0.01), 1.42, 0.2], low, t), elbow, thumb }, foot: SITTING,
  }),
  props: (t, g) => {
    const [, y, z] = g.L
    const close = thumb[2] === 1
    const top: V3 = [0, 2.02, 0.12]
    return [...latStation(t, top), cable([0, close ? y + 0.1 : y + 0.035, z], top), ...(close ? handleV(g) : grip > 0.3 ? latBar(y, z, grip) : bar(y, z, grip + 0.16))]
  },
  glow: { biceps: [0.15, 0.8], 'middle back': [0.15, 0.9], shoulders: [0.4, 0.5] },
})

/** Sirtustu ya da egimli sehpada itis; `lean` 90 duz sehpa. */
export const benchPress = (lean: number, narrowEnd: number, tools: (g: Grips) => Prop[], from = 0.4, elbow: V3 = [1, -0.9, 0.45]): Move => {
  const at: V3 = lean === 90 ? [0, 0.555, 0] : [0, 0.6, 0]
  const shoulder = onBody(at, -lean, 0.165, 0.455, 0.012)
  // Genis tutusta kol yana acildigi icin bar daha alcakta biter.
  const top = Math.min(0.56, Math.sqrt(0.36 - (narrowEnd - 0.165) ** 2))
  return {
    view: [58, 14],
    pose: (t) => ({
      at, tilt: -lean, head: [lean === 90 ? 6 : 14, 0], blades: [-4, mix(-14, -4, t)],
      hand: { at: arcV([from, shoulder[1] + 0.2, shoulder[2] + (lean === 90 ? 0.1 : 0.16)], [mix(narrowEnd, from, 0.72), shoulder[1] + 0.41, shoulder[2] + (lean === 90 ? 0.07 : 0.13)], [narrowEnd, shoulder[1] + top, shoulder[2] + (lean === 90 ? 0.02 : 0.08)], t), elbow, thumb: OVER },
      foot: flat(0.24, lean === 90 ? 0.34 : 0.42),
    }),
    props: (_, g) => [...tools(g), ...(lean === 90 ? benchFrame(0.45, -0.85, 0.14) : inclineBench(0.455, lean))],
    glow: { chest: [0.55, 1], shoulders: [0.6, 0.45], triceps: [0.15, 0.95] },
    ...(lean !== 90 && { zone: ['chest', 'upper'] as const }),
  }
}
/** Askili sehpada olimpik bar; `grip` ellerin ortaya uzakligi. */
const barbellPress = (lean: number, grip: number, elbow?: V3): Move => {
  const press = benchPress(lean, grip, ({ L }) => bar(L[1], L[2], 0.95, 0.2), grip, elbow)
  return { ...press, view: lean === 90 ? [48, 36] : [42, 20], props: (t, g) => [...press.props!(t, g), ...(lean === 90 ? barRack(-0.62, 1.02) : barRack(-0.66, 1.2))] }
}

/** Gogus presinde kollarin asildigi boru (m). */
const HANG = 1.66
/** Oturarak makinede itis: kulplar `from`dan `to`ya gider; kollar `above` ise tepeden sarkar, degilse arkadan gelir. */
const machinePress = (lean: number, from: V3, middle: V3, to: V3, elbow: V3, above: boolean, glow: Move['glow'], zone?: Move['zone']): Move => ({
  view: [52, 10],
  pose: (t) => ({
    at: SIT, tilt: -lean, head: [lean, 0], blades: [0, mix(-12, 0, t)],
    hand: { at: arcV(from, middle, to, t), elbow, thumb: OVER }, foot: SITTING,
  }),
  props: (t, g) => {
    const post = -0.3 - lean * 0.01
    return [
      ...handles(g, OVER), ...chair(SEAT, 0, lean), tower([-0.74, 0, -0.25], 90, t), ...pipe([[-0.6, 0.12, -0.3], [0, 0.12, -0.3]], 0.03),
      ...both((s) => {
        const [x, y, z] = s === 1 ? g.L : g.R
        const end: V3 = [x + s * 0.09, y, z]
        if (!above) return pipe([[s * 0.3, 0.62, -0.42], [s * 0.45, 0.72, -0.34], [s * 0.47, y - 0.08, z - 0.12], end])
        const top: V3 = [s * 0.17, HANG, post + 0.15]
        const [, by, bz] = mixV(end, top, 0.36)
        const bend: V3 = [x + s * 0.17, by, bz]
        return [...pipe([top, bend, [x + s * 0.12, y - 0.03, z], end]), rod(mixV(top, bend, 0.38), [s * 0.04, 1.36, post - 0.06], 0.012, 'steel'), rod(top, [s * 0.21, HANG, post + 0.15], 0.046, 'iron')]
      }),
      ...(above
        ? [...pipe([[0, 0.12, post - 0.12], [0, 1.1, post - 0.04], [0, HANG, post + 0.13]], 0.045), rod([-0.17, HANG, post + 0.15], [0.17, HANG, post + 0.15], 0.042, 'steel')]
        : [rod([-0.32, 0.62, -0.42], [0.32, 0.62, -0.42], 0.035, 'steel')]),
    ]
  },
  glow,
  ...(zone && { zone }),
})

const PULLEY_HIGH: V3 = [0, 2.02, 0.42]
const HIGH = (t: number): Prop[] => cableStation(PULLEY_HIGH, 180, t)
/** Dirsekler yanda sabit, ustten asagi itis. */
const pushdown = (rope: boolean): Move => ({
  view: [58, 8],
  pose: (t) => {
    const a = mix(28, -82, t)
    return {
      at: STAND, tilt: 6, head: [4, 0], foot: FEET,
      hand: { at: polar([rope ? mix(0.12, 0.2, t) : 0.19, 1.15, 0.09], FOREARM, a), elbow: [0.15, -0.3, -1], thumb: rope ? neutral(a) : OVER },
    }
  },
  props: (t, { L, R }) => {
    const top: V3 = [0, Math.max(L[1] + 0.16, 1.02), 0.42]
    return rope
      ? [cable(PULLEY_HIGH, top), rod(top, L, 0.012, 'rope'), rod(top, R, 0.012, 'rope'), ...HIGH(t)]
      : [cable(PULLEY_HIGH, [0, L[1], L[2]]), ...bar(L[1], L[2], 0.28), ...HIGH(t)]
  },
})

export const curl = (thumb: (a: number) => V3, tools: (g: Grips, a: number) => Prop[]): Move => ({
  view: [44, 6],
  pose: (t) => {
    const a = mix(-82, 58, t)
    return { at: STAND, foot: FEET, hand: { at: polar([0.21, 1.12, 0.03], FOREARM, a), elbow: [0.05, -1, -0.2], thumb: thumb(a) } }
  },
  props: (t, g) => tools(g, mix(-82, 58, t)),
})

/** Pupit: ust kollar yuvarlak pedde, elde EZ bar (Paramount sehpa). */
const preacher: Move = {
  view: [62, 12],
  pose: (t) => ({
    at: SIT, tilt: 8, head: [8, 0], foot: SITTING,
    hand: { at: polar([0.17, 0.87, 0.22], FOREARM, mix(-38, 80, t)), elbow: [0, -1, 0.2], thumb: UNDER },
  }),
  props: (_, { L }) => [
    { kind: 'saddle', at: [0, SEAT - 0.035, 0], size: [0.36, 0.07, 0.34], tone: 'pad' }, ...pipe([[0, SEAT - 0.08, 0], [0, 0.04, 0], [0, 0.04, 0.45]], 0.03),
    box([0, 0.845, 0.165], [0.56, 0.09, 0.36], 'pad', 48), rod([-0.28, 0.93, 0.03], [0.28, 0.93, 0.03], 0.06, 'pad'),
    ...pipe([[0, 0.78, 0.2], [0, 0.04, 0.32]], 0.032), rod([-0.24, 0.03, 0.45], [0.24, 0.03, 0.45], 0.026, 'steel'), rod([-0.2, 0.03, -0.12], [0.2, 0.03, -0.12], 0.026, 'steel'),
    ...ezBar(L[1], L[2], L[0], 0.42),
  ],
}

/** Oturarak dizleri acma / kapama: kule onde, dizde ped. */
const hipMachine = (from: number, to: number, outside: boolean): Move => ({
  view: [50, 26],
  pose: (t) => {
    const open = mix(from, to, t) * RAD
    const knee: V3 = [0.083 + 0.43 * Math.sin(open), 0.56, 0.02 + 0.43 * Math.cos(open)]
    return {
      at: SIT, tilt: -18, head: [14, 0], hand: { at: [0.25, 0.54, 0.0], elbow: [0.5, 0, -1], thumb: FORWARD },
      foot: { at: [knee[0] + 0.03, 0.2, knee[2] + 0.06], knee: [Math.sin(open), 0.8, Math.cos(open)], toe: [Math.sin(open), 0.1, Math.cos(open)] },
    }
  },
  props: (t) => {
    const open = mix(from, to, t) * RAD
    return [
      ...legChair(SEAT, -0.04, 18), tower([0, 0, 1.2], 180, t), ...pipe([[0, 0.12, 1.05], [0, 0.12, -0.2]], 0.035),
      ...both((s) => {
        const off = outside ? 0.115 : -0.115
        const at = (k: number, o: number, y: number): V3 => [s * (0.083 + k * Math.sin(open) + o * Math.cos(open)), y, 0.02 + k * Math.cos(open) - o * Math.sin(open)]
        return [
          rod(at(0.36, off, 0.46), at(0.36, off, 0.66), 0.05, 'pad'), rod(at(0.36, off * 1.45, 0.48), at(0.36, off * 1.45, 0.64), 0.03, 'steel'),
          ...pipe([at(0.36, off * 1.5, 0.52), at(0.36, off * 1.5, 0.26), [s * 0.08, 0.26, 0.12]], 0.022),
          ...pipe([at(0.36, off * 1.5, 0.26), at(0.52, 0.03, 0.13)], 0.018), rod(at(0.46, 0.03, 0.125), at(0.62, 0.03, 0.125), 0.03, 'iron'),
        ]
      }),
    ]
  },
})

/** Ayakta parmak ucuna yukselme; `ground` basamagin yuksekligi, `low` topugun indigi aci. */
const calfRaise = (ground: number, low: number, hand: (y: number) => Hand, props?: Move['props']): Move => ({
  view: [66, 6],
  pose: (t) => {
    const foot = onToes([0.13, ground + 0.015, 0.09], mix(low, 42, t))
    return { at: [0, foot.at[1] + 0.86, 0.02], foot, hand: hand(foot.at[1] - ANKLE) }
  },
  props,
})

/** Leg press: ayak pedi sabit, koltuk egik rayda geriye kayar; `s` kaydigi yol (m). */
const RAIL = 165
const carriage = (s: number): V3 => polar([0, 0.66, 0.16], s, RAIL)
/** Duz bacakta (`reach`) koltugun rayda durdugu yer. */
const slideFor = (ankle: V3, reach: number): number => {
  const [, dy, dz] = dir(RAIL)
  const [y, z] = [ankle[1] - 0.66, ankle[2] - 0.2]
  const along = y * dy + z * dz
  return along + Math.sqrt(along * along - y * y - z * z + reach * reach)
}
const LEG_PRESS_LEAN = 36
const legPressBody = (s: number): Omit<Pose, 'foot'> => {
  const at = carriage(s)
  return { at, tilt: -LEG_PRESS_LEAN, head: [16, 0], hand: { at: [0.27, at[1] - 0.09, at[2] + 0.06], elbow: [0.6, 0, -1], thumb: FORWARD } }
}
const legPress = (s: number, lift: number): Prop[] => {
  const at = carriage(s)
  const on = (up: number, front: number): V3 => onBody(at, -LEG_PRESS_LEAN, 0, up, front)
  const by = (x: number, y: number, z: number): V3 => [x, at[1] + y, at[2] + z]
  return [
    { kind: 'plate', at: [0, 0.9, 0.66], size: [0.52, 0.52, 0.06], tilt: -6, tone: 'iron' }, box([0, 0.3, 0.56], [0.34, 0.03, 0.22], 'iron'),
    box(by(0, -0.155, 0.08), [0.4, 0.08, 0.42], 'pad', -8), { kind: 'back', at: on(0.27, -0.17), size: [0.36, 0.58, 0.07], tilt: -LEG_PRESS_LEAN, tone: 'pad' },
    box(on(0.7, -0.16), [0.27, 0.22, 0.06], 'pad', -LEG_PRESS_LEAN), ...pipe([on(0.78, -0.23), on(-0.02, -0.23)], 0.032),
    ...both((k) => [
      box(by(k * 0.13, -0.26, -0.08), [0.02, 0.17, 0.44], 'steel', 180 - RAIL), rod(by(k * 0.27, -0.09, -0.02), by(k * 0.27, -0.09, 0.14), 0.018, 'grip'),
      ...pipe([by(k * 0.27, -0.09, -0.02), by(k * 0.18, -0.2, -0.02)], 0.014),
      rod(polar([k * 0.09, 0.36, 0.16], -0.34, RAIL), polar([k * 0.09, 0.36, 0.16], 1.25, RAIL), 0.022, 'steel'),
      ...pipe([[k * 0.2, 0.02, 0.72], [k * 0.2, 0.98, 0.72]], 0.036), ...pipe([[k * 0.2, 0.12, 0.72], [k * 0.2, 0.12, -0.98]], 0.036),
      ...pipe([[k * 0.17, 0.76, -1.0], [k * 0.2, 0.52, -1.12], [k * 0.2, 0.02, -0.94]], 0.036), rod([k * 0.17, 0.76, -1.0], [k * 0.17, 0.79, -0.99], 0.04, 'iron'),
    ]),
    rod([-0.17, 0.68, -1.03], [0.17, 0.68, -1.03], 0.034, 'steel'),
    ...[0.98, 0.36].flatMap((y) => pipe([[0.2, y, 0.72], [-0.5, y, 0.72], [-0.7, y, 0.55], [-0.74, y, 0.1]], 0.03)), tower([-0.74, 0, -0.2], 90, lift),
  ]
}

/** Parmak kokleri pedin alt kenarinda sabit, bilek onun cevresinde doner. */
const CALF_PRESS_ANKLE = (t: number): V3 => polar([0.12, 0.7, 0.62], -0.115, mix(106, 42, t))

/** Avuclar once kendine bakar, dambiller yana acilirken one doner. */
const arnoldTurn = (t: number): number => (0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, t / 0.7))) * Math.PI

/** Life Fitness Signature row: kollar yerdeki milden sallanir, ucunda dik ve yatay iki kulp; `wide` yatay kulp. */
const machineRow = (wide: boolean): Move => ({
  view: [-118, 12],
  pose: (t) => ({
    at: SIT, tilt: 4, blades: [0, mix(12, -18, t)], foot: SITTING,
    hand: wide
      ? { at: arcV([0.33, 1.06, 0.55], [0.39, 1.03, 0.36], [0.42, 1.0, 0.13], t), elbow: [1, -0.3, -0.6], thumb: OVER }
      : { at: arcV([0.2, 1.05, 0.58], [0.25, 0.98, 0.36], [0.25, 0.95, 0.12], t), elbow: [0.4, -0.6, -1], thumb: UP },
  }),
  props: (t, g) => [
    box([0, SEAT - 0.035, 0.0], [0.36, 0.075, 0.42]), { kind: 'back', at: [0, 0.96, 0.215], size: [0.26, 0.38, 0.07], tone: 'pad' },
    ...pipe([[0, 0.94, 0.25], [0, 0.94, 0.9], [0, 0.9, 1.0], [0, 0.8, 1.06], [0, 0.02, 1.14]], 0.036), ...pipe([[0, 0.02, 0.38], [0, 0.94, 0.38]], 0.036),
    ...pipe([[0, 0.12, 0.38], [0, 0.12, 1.12]], 0.036), ...pipe([[0, SEAT - 0.09, 0.05], [0, 0.3, 0.38]], 0.034), rod([0, 0.94, 0.62], [0, 1.03, 0.62], 0.014, 'steel'),
    rod([-0.28, 0.14, 0.72], [0.28, 0.14, 0.72], 0.036, 'steel'), ...pipe([[0, 0.12, 0.8], [0.6, 0.12, 0.8]], 0.03), tower([0.74, 0, 0.8], -90, t),
    ...both((s) => {
      const [x, y, z] = s === 1 ? g.L : g.R
      const end: V3 = wide ? [x - s * 0.1, y, z] : [x, y + 0.1, z]
      const [reach, ahead] = [0.88, z + 0.42 - 0.72]
      const top: V3 = [s * 0.27, 0.14 + Math.sqrt(reach * reach - ahead * ahead), 0.72 + ahead]
      return [
        ...pipe([[s * 0.25, 0.14, 0.72], top, [end[0], end[1], z + 0.08], end], 0.027), rod(top, mixV([s * 0.25, 0.14, 0.72], top, 1.08), 0.032, 'iron'),
        rod(end, [end[0], end[1] - 0.18, z], 0.018, 'grip'), rod(end, [end[0] + s * 0.18, end[1], z], 0.018, 'grip'),
      ]
    }),
  ],
  ...(wide && { glow: { 'middle back': [0.3, 1], shoulders: [0.2, 0.8] } }),
})

export const MOVES: Record<string, Move> = {
  Ab_Crunch_Machine: {
    view: [66, 8],
    pose: (t) => ({
      at: SIT, tilt: mix(-8, 4, t), spine: [mix(0, 52, t), 0, 0], head: [mix(4, 16, t), 0], foot: SITTING,
      hand: { at: [0.17, 1.5, 0.17], elbow: [0.35, -0.5, 1], thumb: OVER, onChest: true },
    }),
    props: (t, g) => [{ kind: 'saddle', at: [0, SEAT - 0.035, 0.05], size: [0.4, 0.07, 0.42], tone: 'pad' }, ...pipe([[0, SEAT - 0.08, 0.05], [0, 0.05, 0]], 0.035),
      ...pipe([[0, 0.05, 0.2], [0, 0.05, -0.32], [0, 0.95, -0.24], [-0.6, 0.95, -0.24]], 0.032), box([0, 0.8, -0.165], [0.34, 0.17, 0.07], 'pad', -8),
      // Ust ped ve kulplar sirtla birlikte one kivrilir.
      ...(() => {
        const lean = mix(-8, 46, t)
        const hub: V3 = [0, 0.95, -0.24]
        const on = (x: number, up: number, front: number): V3 => onBody(hub, lean, x, up, front)
        return [
          box(on(0, 0.16, 0.07), [0.36, 0.18, 0.07], 'pad', lean), rod(on(-0.3, 0.16, 0.0), on(0.3, 0.16, 0.0), 0.024, 'steel'), rod([-0.36, 0.95, -0.24], [0.36, 0.95, -0.24], 0.035, 'steel'),
          ...both((s) => [
            ...pipe([on(s * 0.3, 0, 0), on(s * 0.3, 0.3, 0), s === 1 ? [g.L[0] + 0.07, g.L[1], g.L[2]] : [g.R[0] - 0.07, g.R[1], g.R[2]]], 0.02),
          ]),
          ...handles(g, OVER),
        ] satisfies Prop[]
      })(),
      sideTower(t, -0.1, '15'), ...roller(0.2, 0.44, 0.2), ...pipe([[0, 0.2, 0.44], [0, 0.3, 0.2], [0, SEAT - 0.1, 0.1]], 0.02)],
  },
  Ankle_Circles: {
    view: [40, 8],
    loop: true,
    pose: (t) => ({
      at: [-0.02, 0.93, 0], hand: { at: [0.42, 1.02, 0.2], elbow: [0.3, -1, -0.4], thumb: FORWARD, curl: 0.8 },
      foot: { at: [0.13, 0.22, 0.24], knee: FORWARD, toe: [0.1 + 0.45 * Math.cos(2 * Math.PI * t), -0.1 + 0.5 * Math.sin(2 * Math.PI * t), 1] },
      right: { hand: { ...AT_SIDE, at: [-0.27, 0.84, 0.05] }, foot: flat(-0.08, 0) },
    }),
    props: () => [rod([0.42, 0, 0.2], [0.42, 1, 0.2], 0.02, 'iron'), rod([0.42, 1, -0.05], [0.42, 1, 0.5], 0.02, 'steel')],
    glow: { calves: [1, 1] },
  },
  Arnold_Dumbbell_Press: {
    view: [32, 8],
    pose: (t) => {
      const [x, y, z] = seatedShoulder(8)
      const turned = arnoldTurn(t)
      return {
        at: SIT, tilt: -8, head: [6, 0], foot: SITTING,
        hand: { at: arcV([x - 0.05, y - 0.02, z + 0.25], [x + 0.21, y + 0.24, z + 0.09], [x + 0.03, y + 0.56, z + 0.05], t), elbow: arcV([0.1, -1, 0.5], [1, -0.7, 0.2], [1, -0.4, 0.1], t), thumb: [Math.cos(turned), 0, -Math.sin(turned)] },
      }
    },
    props: (t, g) => {
      const turned = arnoldTurn(t)
      return [...dumbbells(g, [Math.cos(turned), 0, -Math.sin(turned)]), ...inclineBench(SEAT, 8)]
    },
    glow: { triceps: [0.1, 0.9] },
  },
  Barbell_Hip_Thrust: {
    view: [72, 8],
    pose: (t) => {
      const tilt = mix(-50, -88, t)
      const at = onBody([0, 0.46, -0.45], tilt, 0, -0.4, 0.1)
      return { at, tilt, head: [mix(10, 34, t), 0], hand: { at: onBody(at, tilt, 0.36, -0.03, 0.15), elbow: [1, -0.5, -0.6], thumb: OVER }, foot: { ...flat(0.17, 0.44), knee: [0.2, 1, 0.4] } }
    },
    props: (_, { L }) => [...bar(L[1], L[2], 0.72, 0.2), box([0, 0.38, -0.62], [1.1, 0.1, 0.3]), ...both((s) => [rod([s * 0.4, 0.33, -0.62], [s * 0.4, 0.03, -0.62], 0.028, 'steel'), rod([s * 0.4, 0.03, -0.8], [s * 0.4, 0.03, -0.44], 0.026, 'steel')])],
  },
  Butterfly: {
    view: [26, 16],
    pose: (t) => {
      const [, y, z] = seatedShoulder(4)
      const a = mix(12, 84, t) * RAD
      return {
        at: SIT, tilt: -4, head: [4, 0], foot: SITTING, blades: [0, mix(-14, 8, t)],
        hand: { at: [Math.max(0.05, 0.165 + 0.53 * Math.cos(a) - 0.16 * t), y - 0.03, z + 0.53 * Math.sin(a)], elbow: [1, -0.35, -0.3], thumb: UP },
      }
    },
    // Kollar tepeden doner, kulplar asagi sarkar.
    props: (t, g) => [
      ...handles(g, UP), ...chair(SEAT, 0, 4, false), tower([0, 0, -0.62], 0, t),
      ...pipe([[0, 1.0, -0.4], [0, 1.95, -0.34], [0, 1.95, -0.1]], 0.04), rod([-0.2, 1.95, -0.1], [0.2, 1.95, -0.1], 0.036, 'steel'),
      ...both((s) => {
        const [x, y, z] = s === 1 ? g.L : g.R
        return [rod([s * 0.2, 1.9, -0.1], [s * 0.2, 2.0, -0.1], 0.07, 'iron'), ...pipe([[s * 0.2, 1.93, -0.1], [x + s * 0.03, 1.9, z], [x, y + 0.08, z]], 0.026)]
      }),
    ],
  },
  Cable_Crossover: {
    view: [24, 8],
    pose: (t) => ({
      at: [0, 0.91, 0], tilt: 14, head: [-6, 0], blades: [0, mix(-10, 8, t)],
      hand: { at: arcV([0.66, 1.42, 0.22], [0.5, 1.13, 0.46], [0.05, 1.0, 0.56], t), elbow: [1, 0.1, -0.5], thumb: mixV([0, 1, 0.6], [0, 0.6, 1], t) },
      foot: flat(0.12, 0.2), right: { foot: { ...flat(-0.12, -0.22), toe: [-0.2, 0, 1] } },
    }),
    props: (t, { L, R }) => [
      cable([1.05, 2, -0.1], L), cable([-1.05, 2, -0.1], R), ...handles({ L, R }, [0, 0.8, 0.6]),
      ...both((s) => [...cableStation([s * 1.05, 2, -0.1], -s * 90, t), ...pipe([[s * 1.14, 2.1, -0.1], [s * 0.6, 2.22, -0.1], [0, 2.25, -0.1]], 0.03)]),
    ],
  },
  Cable_Crunch: {
    view: [68, 8],
    pose: (t) => ({
      at: [0, 0.5, -0.02], tilt: mix(6, 26, t), spine: [mix(0, 58, t), 0, 0], head: [mix(6, 22, t), 0],
      hand: { at: [0.1, 1.53, 0.2], elbow: [0.3, -1, 0.8], thumb: [0, 0.4, -1], onChest: true },
      foot: { ...shank([0.1, 0.055, 0.08], 180, 80), knee: FORWARD },
    }),
    props: (t, { L, R }) => {
      const knot: V3 = [0, L[1] + 0.2, L[2] + 0.08]
      return [cable([0, 1.95, 0.5], knot), rod(knot, L, 0.012, 'rope'), rod(knot, R, 0.012, 'rope'), ...cableStation([0, 1.95, 0.5], 180, t), box([0, 0.0, -0.05], [0.5, 0.02, 0.6])]
    },
  },
  Cable_Rope_Overhead_Triceps_Extension: {
    view: [66, 8],
    pose: (t) => {
      const a = mix(218, 82, t)
      return {
        at: [0, 0.91, 0], tilt: 10, head: [2, 0], blades: [6, 0],
        hand: { at: polar([0.15, 1.63, 0.2], FOREARM, a), elbow: [0.25, 0.4, 1], thumb: neutral(a) },
        foot: flat(0.12, 0.26), right: { foot: flat(-0.12, -0.2) },
      }
    },
    props: (t, { L, R }) => {
      const knot: V3 = [0, L[1] - 0.06, L[2] - 0.16]
      return [cable([0, 1.1, -0.9], knot), rod(knot, L, 0.012, 'rope'), rod(knot, R, 0.012, 'rope'), ...cableStation([0, 1.1, -0.9], 0, t)]
    },
  },
  Calf_Press_On_The_Leg_Press_Machine: {
    view: [72, 8],
    pose: (t) => {
      const ankle = CALF_PRESS_ANKLE(t)
      return { ...legPressBody(slideFor(ankle, 0.785)), foot: { at: ankle, knee: UP, toe: dir(mix(112, 48, t)), up: dir(mix(202, 138, t)), toes: mix(0, 45, t) } }
    },
    props: (t) => legPress(slideFor(CALF_PRESS_ANKLE(t), 0.785), t),
  },
  'Barbell_Bench_Press_-_Medium_Grip': barbellPress(90, 0.32),
  'Barbell_Incline_Bench_Press_-_Medium_Grip': barbellPress(55, 0.32),
  'Calf_Raises_-_With_Bands': calfRaise(0, 0,
    (y) => ({ at: [0.24, 1.36 + y, 0.16], elbow: [0.4, -1, -0.1], thumb: [0.4, 0, -1] }),
    (_, { L, R }) => [rod([0.13, 0.01, 0.07], L, 0.011, 'rope'), rod([-0.13, 0.01, 0.07], R, 0.011, 'rope'), rod([-0.13, 0.01, 0.07], [0.13, 0.01, 0.07], 0.011, 'rope')]),
  Cat_Stretch: {
    view: [74, 10],
    pose: (t) => ({
      at: [0, mix(0.5, 0.515, t), -0.24], tilt: mix(94, 62, t), spine: [mix(-24, 46, t), 0, 0], head: [mix(-34, 38, t), 0],
      hand: { at: [0.18, 0.055, 0.2], elbow: [0.2, 0, -1], thumb: [-1, 0, 0], curl: 0, wrist: 88 },
      foot: { ...shank([0.1, 0.055, -0.24], 180, 80), knee: FORWARD },
    }),
    glow: { 'lower back': [0.9, 0.5], 'middle back': [0.2, 0.9], traps: [0.5, 0.6] },
  },
  'Close-Grip_Front_Lat_Pulldown': pulldown(0.1, FORWARD, [0.5, -1, 0.1], [0.1, 1.17, 0.18]),
  Dead_Bug: {
    view: [72, 16],
    alternate: true,
    pose: (t) => ({
      at: [0, 0.115, 0], tilt: -90, head: [8, 0],
      hand: { at: polar([0.17, 0.13, -0.47], 0.585, mix(88, 172, t)), elbow: [1, 0, 0.4], thumb: mixV(BACK, UP, t), curl: 0.15 },
      foot: { at: [0.09, 0.56, 0.42], knee: UP, toe: [0, 0.35, 1], up: [0, 1, -0.35] },
      right: {
        hand: { at: polar([-0.17, 0.13, -0.47], 0.585, 88), elbow: [-1, 0, 0.4], thumb: BACK, curl: 0.15 },
        foot: { at: mixV([-0.09, 0.56, 0.42], [-0.09, 0.2, 0.84], t), knee: UP, toe: [0, mix(0.35, 0.9, t), 1], up: [0, 1, -0.6] },
      },
    }),
    glow: { abdominals: [0.45, 1], 'hip flexors': [0.8, 0.45] },
  },
  'Close-Grip_Barbell_Bench_Press': { ...barbellPress(90, 0.19, [0.25, -0.9, 0.9]), glow: { chest: [0.4, 0.75], shoulders: [0.5, 0.4], triceps: [0.35, 1] } },
  'Wide-Grip_Barbell_Bench_Press': { ...barbellPress(90, 0.44), glow: { chest: [0.65, 1], shoulders: [0.7, 0.55], triceps: [0.1, 0.6] } },
  Decline_Dumbbell_Bench_Press: (() => {
    const [at, lean]: [V3, number] = [[0, 0.74, 0], 108]
    const ankle: V3 = [0.12, 0.47, 0.52]
    const [, y, z] = onBody(at, -lean, 0.165, 0.455, 0.012)
    return {
      view: [118, 26],
      pose: (t) => ({
        at, tilt: -lean, head: [4, 0], blades: [-4, mix(-14, -4, t)], foot: { at: ankle, knee: [0.1, 1, 0.4], toe: [0, -0.35, 1] },
        hand: { at: arcV([0.4, y + 0.17, z + 0.18], [0.34, y + 0.4, z + 0.17], [0.2, y + 0.54, z + 0.14], t), elbow: [1, -0.9, 0.45], thumb: OVER },
      }),
      props: (_, g) => [...dumbbells(g, OVER), ...declineBench((up, front) => onBody(at, -lean, 0, up, front), -lean, ankle)],
      glow: { chest: [0.55, 1], shoulders: [0.5, 0.35], triceps: [0.15, 0.95] }, zone: ['chest', 'lower'],
    } satisfies Move
  })(),
  Dumbbell_Bench_Press: benchPress(90, 0.2, (g) => dumbbells(g, OVER)),
  Dumbbell_Shrug: {
    view: [28, 6],
    pose: (t) => ({ at: STAND, foot: FEET, blades: [mix(-3, 24, t), 0], hand: { ...AT_SIDE, at: [0.26, mix(0.82, 0.885, t), 0.03], curl: 1 } }),
    props: (_, g) => dumbbells(g, FORWARD),
  },
  Dynamic_Chest_Stretch: {
    view: [34, 14],
    pose: (t) => {
      const a = mix(88, -8, t) * RAD
      return {
        at: STAND, foot: FEET, blades: [0, mix(10, -18, t)],
        hand: { at: [0.165 + 0.57 * Math.cos(a) - 0.13 * (1 - t), 1.38, 0.57 * Math.sin(a)], elbow: [0.4, -1, 0], thumb: UP, curl: 0.05 },
      }
    },
    glow: { chest: [0.45, 1], 'middle back': [0.2, 0.8] },
  },
  'EZ-Bar_Curl': curl(() => UNDER, ({ L }) => ezBar(L[1], L[2], L[0])),
  Face_Pull: {
    view: [56, 10],
    pose: (t) => ({
      at: [0, 0.92, 0], tilt: mix(2, -6, t), blades: [0, mix(8, -18, t)], foot: flat(0.13, 0.14), right: { foot: flat(-0.13, -0.16) },
      hand: { at: arcV([0.06, 1.5, 0.56], [0.17, 1.54, 0.36], [0.27, 1.56, 0.14], t), elbow: [1, 0.1, -0.35], thumb: mixV([0, 0.4, -1], [0, 0.5, -1], t) },
    }),
    props: (t, { L, R }) => {
      const knot: V3 = [0, 1.56, Math.max(L[2] + 0.1, 0.34)]
      return [cable([0, 1.7, 1.25], knot), rod(knot, L, 0.012, 'rope'), rod(knot, R, 0.012, 'rope'), ...cableStation([0, 1.7, 1.25], 180, t)]
    },
  },
  Goblet_Squat: {
    view: [48, 8],
    pose: (t) => ({
      at: [0, mix(0.93, 0.5, t), mix(0, -0.22, t)], tilt: mix(0, 30, t), spine: [mix(0, 4, t), 0, 0], head: [mix(0, -24, t), 0],
      hand: { at: [0.055, 1.25, 0.24], elbow: [0.5, -1, 0], thumb: [0, 0.5, -1], onChest: true },
      foot: { ...flat(0.17, 0), knee: [0.4, 0.2, 1] },
    }),
    props: (_, { L }) => [rod([0, L[1] - 0.2, L[2]], [0, L[1] - 0.06, L[2]], 0.085, 'iron'), rod([-0.06, L[1], L[2]], [0.06, L[1], L[2]], 0.015, 'steel')],
    glow: { shoulders: [0.4, 0.4] },
  },
  Hack_Squat: {
    view: [66, 8],
    pose: (t) => {
      const at = onBody([0, 0.32, 0.36], -30, 0, mix(0.8, 0.36, t), -0.17)
      return {
        at, tilt: -30, head: [14, 0], hand: { at: [0.23, 1.42, 0.14], elbow: [0.4, -1, 0.4], thumb: OVER, onChest: true },
        foot: { at: [0.16, 0.32, 0.36], knee: [0.3, 1, 1], toe: [0.15, 0.36, 1], up: [0, 1, -0.36] },
      }
    },
    props: (t) => {
      const at = onBody([0, 0.32, 0.36], -30, 0, mix(0.8, 0.36, t), -0.17)
      return [
        box(onBody(at, -30, 0, 0.27, -0.165), [0.42, 0.85, 0.07], 'pad', -30),
        ...[-1, 1].map((s) => box(onBody(at, -30, s * 0.14, 0.55, 0.02), [0.09, 0.07, 0.24], 'pad', -30)),
        box([0, 0.215, 0.43], [0.7, 0.04, 0.46], 'iron', -20),
        ...[-1, 1].map((s) => rod(onBody([0, 0.32, 0.36], -30, s * 0.3, -0.2, -0.42), onBody([0, 0.32, 0.36], -30, s * 0.3, 1.5, -0.42), 0.02, 'steel')),
      ]
    },
  },
  Hammer_Curls: curl((a) => neutral(a), (g, a) => dumbbells(g, neutral(a))),
  Incline_Dumbbell_Press: benchPress(58, 0.2, (g) => dumbbells(g, OVER)),
  Kneeling_Hip_Flexor: {
    view: [72, 8],
    pose: (t) => ({
      at: [0, mix(0.52, 0.44, t), mix(-0.02, 0.17, t)], tilt: mix(2, -4, t),
      hand: { at: [0.13, mix(0.6, 0.57, t), mix(0.4, 0.5, t)], elbow: [0.6, 0, -1], thumb: [-1, 0, 0.4], curl: 0.2 },
      foot: flat(0.12, 0.47),
      right: {
        hand: { at: [-0.05, mix(0.62, 0.59, t), mix(0.38, 0.48, t)], elbow: [-0.6, 0, -1], thumb: [1, 0, 0.4], curl: 0.2 },
        foot: { ...shank([-0.1, 0.055, -0.13], 180, 80), knee: FORWARD },
      },
    }),
    props: () => [box([-0.05, 0, -0.25], [0.4, 0.02, 0.75])],
    glow: { 'hip flexors': [0.4, 1], quadriceps: [0.3, 0.7] },
  },
  Leg_Extensions: {
    view: [62, 8],
    pose: (t) => ({
      at: SIT, tilt: -12, head: [8, 0], hand: { at: [0.27, 0.5, 0.02], elbow: [0.5, 0, -1], thumb: FORWARD },
      foot: { ...shank(seatedKnee(12), mix(-98, -5, t), 15), knee: UP },
    }),
    props: (t) => {
      const a = mix(-98, -5, t)
      const [, y, z] = seatedKnee(12)
      const pad = polar(polar([0, y, z], 0.32, a), 0.095, a + 90)
      return [
        ...legChair(SEAT, 0.03, 12), sideTower(t, -0.05), ...pipe([[-0.6, 0.12, -0.05], [0, 0.12, -0.05]], 0.03), ...roller(pad[1], pad[2]),
        rod([0.27, y, z], [0.27, pad[1], pad[2]], 0.018, 'steel'), rod([0.2, pad[1], pad[2]], [0.28, pad[1], pad[2]], 0.018, 'steel'),
      ]
    },
  },
  Leg_Press: {
    view: [70, 8],
    pose: (t) => ({ ...legPressBody(0.38 * t), foot: { at: [0.15, 0.86, 0.55], knee: [0.25, 1, 0], toe: dir(96), up: dir(186) } }),
    props: (t) => legPress(0.38 * t, t),
    glow: { quadriceps: [1, 0.45], glutes: [0.9, 0.2] },
  },
  Leverage_Incline_Chest_Press: machinePress(24, [0.36, 1.16, 0.06], [0.32, 1.27, 0.23], [0.2, 1.42, 0.31], [1, -0.7, 0.1], true, { chest: [0.55, 1], shoulders: [0.6, 0.6], triceps: [0.15, 0.95] }, ['chest', 'upper']),
  Leverage_Iso_Row: machineRow(false),
  Leverage_Iso_Row_Wide: machineRow(true),
  Leverage_Shoulder_Press: machinePress(6, [0.3, 1.14, 0.1], [0.33, 1.38, 0.1], [0.22, 1.6, 0.05], [1, -0.7, 0.15], false, { shoulders: [0.5, 1], triceps: [0.15, 0.95] }),
  Lying_Leg_Curls: {
    view: [70, 14],
    pose: (t) => ({
      at: [0, 0.6, 0], tilt: 90, head: [-30, 0], hand: { at: [0.25, 0.4, 0.72], elbow: [1, -0.2, 0], thumb: FORWARD },
      foot: { ...shank([0.085, 0.575, -0.48], mix(182, 72, t), 25), knee: DOWN },
    }),
    props: (t) => {
      const a = mix(182, 72, t)
      const pad = polar(polar([0, 0.575, -0.48], 0.31, a), 0.09, a - 90)
      return [...benchFrame(0.49, -0.44, 0.62), sideTower(t, -0.1), ...pipe([[-0.6, 0.12, -0.1], [0, 0.12, -0.1]], 0.03), ...roller(pad[1], pad[2]), ...handles({ L: [0.25, 0.4, 0.72], R: [-0.25, 0.4, 0.72] }, FORWARD), ...both((s) => pipe([[s * 0.25, 0.4, 0.64], [s * 0.1, 0.4, 0.55]], 0.014)), rod([0.24, 0.55, -0.48], [0.24, pad[1], pad[2]], 0.018, 'steel')]
    },
  },
  Machine_Bench_Press: machinePress(4, [0.38, 1.0, 0.1], [0.34, 1.07, 0.35], [0.22, 1.2, 0.51], [1, -0.35, -0.2], true, { chest: [0.55, 1], shoulders: [0.5, 0.45], triceps: [0.15, 0.95] }),
  // Salon no 7: sirt dayali, dirsekler yandaki pedlerde, kollar dirsekten doner.
  Machine_Bicep_Curl: {
    view: [56, 10],
    pose: (t) => ({
      at: SIT, tilt: -6, head: [6, 0], foot: SITTING,
      hand: { at: polar([0.25, 0.81, 0.08], FOREARM, mix(-34, 82, t)), elbow: [0.1, -1, -0.3], thumb: UNDER },
    }),
    props: (t, g) => [
      ...chair(SEAT, 0, 6), sideTower(t, -0.3, '7'), ...handles(g, OVER), ...pipe([[-0.6, 0.12, -0.3], [0, 0.12, -0.3]], 0.03),
      ...both((s) => {
        const [x, y, z] = s === 1 ? g.L : g.R
        return [
          rod([s * 0.31, 0.81, 0.06], [s * 0.35, 0.81, 0.06], 0.075, 'pad'), rod([s * 0.35, 0.81, 0.08], [s * 0.41, 0.81, 0.08], 0.05, 'iron'),
          ...pipe([[s * 0.1, 1.0, -0.3], [s * 0.36, 1.0, -0.26], [s * 0.42, 0.9, -0.1], [s * 0.41, 0.81, 0.08]], 0.03), ...pipe([[s * 0.4, 0.81, 0.08], [s * 0.4, y, z], [x + s * 0.09, y, z]], 0.02),
        ]
      }),
    ],
    glow: { biceps: [0.35, 1] },
  },
  Machine_Preacher_Curls: preacher,
  // Salon no 8: sirt dayali, kulplar kalcanin yanindan asagi itilir.
  Machine_Triceps_Extension: {
    view: [60, 10],
    pose: (t) => ({
      at: SIT, tilt: -5, head: [6, 0], blades: [mix(6, -4, t), 0], foot: SITTING,
      hand: { at: arcV([0.29, 0.8, 0.13], [0.3, 0.68, 0.14], [0.29, 0.555, 0.08], t), elbow: [0.25, 0.1, -1], thumb: FORWARD },
    }),
    props: (t, g) => [
      ...chair(SEAT, 0, 5), sideTower(t, -0.3, '8'), ...handles(g, FORWARD), ...pipe([[-0.6, 0.12, -0.3], [0, 0.12, -0.3]], 0.03),
      rod([-0.4, 0.62, -0.42], [0.4, 0.62, -0.42], 0.035, 'steel'),
      ...both((s) => {
        const [x, y, z] = s === 1 ? g.L : g.R
        return pipe([[s * 0.4, 0.62, -0.42], [s * 0.42, y, z - 0.12], [x, y, z - 0.09]], 0.026)
      }),
    ],
  },
  Pallof_Press: {
    view: [40, 14],
    pose: (t) => ({
      at: [0, 0.91, 0], foot: flat(0.16, 0), hand: { at: mixV([0.03, 1.23, 0.21], [0.03, 1.3, 0.58], t), elbow: [1, -0.6, -0.2], thumb: UP },
      right: { hand: { at: mixV([-0.03, 1.23, 0.24], [-0.03, 1.3, 0.6], t), elbow: [-1, -0.6, -0.2], thumb: UP } },
    }),
    props: (t, { R }) => [cable([-1.1, 1.25, 0.25], R), ...cableStation([-1.1, 1.25, 0.25], 90, t), rod([0, R[1] - 0.06, R[2]], [0, R[1] + 0.06, R[2]], 0.016, 'steel')],
    glow: { triceps: [0.1, 0.7], chest: [0.3, 0.5] },
  },
  Plank: {
    view: [74, 10],
    hold: true,
    pose: (t) => ({
      at: [0, mix(0.255, 0.265, t), 0], tilt: 84, head: [-14, 0], blades: [0, 8],
      hand: { at: [0.1, 0.05, 0.73], elbow: DOWN, thumb: UP, curl: 0.9 },
      foot: { ...shank([0.09, 0.2, -0.47], 190, -8), at: [0.09, 0.13, -0.83], knee: DOWN, toes: 50 },
    }),
    glow: { abdominals: [0.8, 1] },
  },
  Recumbent_Bike: {
    view: [68, 8],
    loop: true,
    pose: (t) => {
      const pedal = (phase: number, x: number): Foot => ({ at: polar([x, 0.5, 0.4], 0.14, -360 * (t + phase)), knee: UP, toe: [0, 0.75, 1] })
      return {
        at: [0, 0.56, -0.28], tilt: -22, head: [14, 0], hand: { at: [0.28, 0.5, -0.22], elbow: [0.5, 0, -1], thumb: FORWARD },
        foot: pedal(0, 0.1), right: { foot: pedal(0.5, -0.1) },
      }
    },
    props: (t) => {
      const hub: V3 = [0, 0.53, 0.47]
      const end = (phase: number, x: number): V3 => polar([x, hub[1], hub[2]], 0.14, -360 * (t + phase))
      return [
        ...chair(0.415, -0.28, 22, false), rod([-0.05, hub[1], hub[2]], [0.05, hub[1], hub[2]], 0.17, 'iron'), box([0, 0.3, 0.52], [0.13, 0.5, 0.3], 'iron'),
        ...pipe([[0, 0.5, 0.58], [0, 1.0, 0.5]], 0.035), box([0, 1.06, 0.48], [0.3, 0.2, 0.05], 'iron', -20), ...both((s) => [...pipe([[s * 0.28, 0.5, -0.3], [s * 0.2, 0.34, -0.26], [0, 0.34, -0.26]], 0.016), rod([s * 0.28, 0.5, -0.29], [s * 0.28, 0.5, -0.13], 0.018, 'grip')]),
        ...([[0, 0.1], [0.5, -0.1]] as const).flatMap(([p, x]) => [
          rod([x * 0.5, hub[1], hub[2]], end(p, x * 0.5), 0.014, 'steel'), rod([x * 0.5, ...end(p, x).slice(1)] as V3, [x * 1.5, ...end(p, x).slice(1)] as V3, 0.016, 'steel'),
        ]),
        rod([0, 0.36, 0.47], [0, 0.02, 0.47], 0.035, 'iron'), rod([0, 0.02, 0.6], [0, 0.02, -0.5], 0.03, 'iron'),
      ]
    },
    glow: { quadriceps: [0.9, 0.9], hamstrings: [0.5, 0.5], glutes: [0.6, 0.6], calves: [0.5, 0.5] },
  },
  Reverse_Flyes: {
    view: [138, 24],
    pose: (t) => {
      const at: V3 = [0, 0.66, -0.12]
      const shoulder = onBody(at, 58, 0.165, 0.455, 0.012)
      const a = mix(8, 84, t) * RAD
      return {
        at, tilt: 58, head: [-16, 0], blades: [0, mix(12, -16, t)],
        hand: { at: [shoulder[0] + 0.55 * Math.sin(a), shoulder[1] - 0.55 * Math.cos(a), shoulder[2] + 0.04], elbow: [0.2, 0.6, -1], thumb: FORWARD },
        foot: { ...onToes([0.17, 0.015, -0.5], 35), knee: DOWN },
      }
    },
    props: (_, g) => [
      ...dumbbells(g, FORWARD), box(onBody([0, 0.66, -0.12], 58, 0, 0.17, 0.17), [0.3, 0.78, 0.07], 'pad', 58),
      rod(onBody([0, 0.66, -0.12], 58, 0, 0.3, 0.2), [0, 0, 0.35], 0.03, 'iron'), rod(onBody([0, 0.66, -0.12], 58, 0, 0, 0.2), [0, 0, 0], 0.03, 'iron'),
    ],
  },
  Romanian_Deadlift: {
    view: [64, 8],
    pose: (t) => ({
      at: [0, mix(0.93, 0.89, t), mix(0, -0.26, t)], tilt: mix(0, 74, t), head: [mix(0, -26, t), 0],
      hand: { at: arcV([0.25, 0.83, 0.13], [0.25, 0.68, 0.12], [0.25, 0.46, 0.13], t), elbow: [0.4, 0, -1], thumb: OVER }, foot: FEET,
    }),
    props: (_, { L }) => bar(L[1], L[2], 0.7, 0.19),
  },
  Seated_Cable_Rows: {
    view: [112, 12],
    pose: (t) => ({
      at: [0, 0.5, -0.05], tilt: mix(14, -4, t), blades: [0, mix(12, -20, t)], hand: { at: arcV([0.05, 0.86, 0.66], [0.06, 0.77, 0.43], [0.06, 0.74, 0.17], t), elbow: [0.35, -0.5, -1], thumb: UP },
      foot: { at: [0.13, 0.32, 0.66], knee: UP, toe: [0, 1, 0.25], up: [0, 0.25, -1] },
    }),
    props: (t, g) => [
      ...handles(g, UP), rod([-0.06, g.L[1], g.L[2] + 0.04], [0.06, g.L[1], g.L[2] + 0.04], 0.014, 'steel'), cable([0, g.L[1], g.L[2] + 0.04], [0, 0.72, 1.15]), ...cableStation([0, 0.72, 1.15], 180, t),
      ...benchFrame(0.36, -0.3, 0.35), box([0, 0.38, 0.755], [0.5, 0.36, 0.035], 'grip', -14), ...pipe([[0, 0.05, 0.3], [0, 0.05, 1.1]], 0.034), ...both((s) => pipe([[s * 0.2, 0.05, 0.86], [s * 0.2, 0.4, 0.8]], 0.022)),
    ],
  },
  Seated_Calf_Raise: {
    view: [66, 8],
    pose: (t) => ({ at: SIT, tilt: 2, foot: { ...onToes([0.13, 0.11, 0.5], mix(-16, 38, t)), knee: [0, 1, 0.6] }, hand: { at: [0.18, 0.72 + 0.03 * t, 0.42], elbow: [0.5, -0.3, -1], thumb: [-1, 0, 0.3] } }),
    props: (t) => [
      { kind: 'saddle', at: [0, SEAT - 0.035, 0], size: [0.38, 0.07, 0.4], tone: 'pad' }, ...pipe([[0, SEAT - 0.08, 0], [0, 0.04, 0], [0, 0.04, 0.85]], 0.034), box([0, 0.05, 0.53], [0.5, 0.1, 0.12], 'iron'),
      ...roller(mix(0.63, 0.7, t), 0.38, 0.24), rod([0, mix(0.64, 0.72, t), 0.42], [0, 0.5, 0.85], 0.02, 'steel'), rod([0, 0, 0.85], [0, 0.5, 0.85], 0.03, 'iron'),
    ],
  },
  Seated_Leg_Curl: {
    view: [66, 8],
    pose: (t) => ({
      at: SIT, tilt: -14, head: [10, 0], hand: { at: [0.24, 0.7, 0.24], elbow: [0.6, 0, -1], thumb: [-0.6, 0, 1] },
      foot: { ...shank(seatedKnee(14), mix(-5, -104, t), 5), knee: UP },
    }),
    props: (t) => {
      const a = mix(-5, -104, t)
      const [, y, z] = seatedKnee(14)
      const pad = polar(polar([0, y, z], 0.32, a), 0.095, a - 90)
      return [
        ...legChair(SEAT, 0.03, 14), sideTower(t, -0.05), ...pipe([[-0.6, 0.12, -0.05], [0, 0.12, -0.05]], 0.03), ...roller(0.71, 0.33, 0.22), ...pipe([[0.25, 0.71, 0.33], [0.29, 0.62, 0.4], [0.29, 0.5, 0.34]], 0.02), ...roller(pad[1], pad[2]),
        rod([0.27, y, z], [0.27, pad[1], pad[2]], 0.018, 'steel'), rod([0.2, pad[1], pad[2]], [0.28, pad[1], pad[2]], 0.018, 'steel'),
      ]
    },
  },
  Side_Lateral_Raise: {
    view: [18, 8],
    pose: (t) => {
      const a = mix(10, 86, t) * RAD
      return { at: STAND, foot: FEET, tilt: 3, hand: { at: [0.165 + 0.555 * Math.sin(a), 1.385 - 0.555 * Math.cos(a), 0.09], elbow: [0.2, 0.1, -1], thumb: FORWARD } }
    },
    props: (_, g) => dumbbells(g, FORWARD),
  },
  Smith_Machine_Bench_Press: (() => {
    const press = benchPress(90, 0.4, ({ L }) => bar(L[1], L[2], 0.78, 0.19))
    return { ...press, props: (t, g) => [...press.props!(t, g), ...[-1, 1].flatMap((s) => [rod([s * 0.62, 0, g.L[2]], [s * 0.62, 2.0, g.L[2]], 0.016, 'steel'), ...pipe([[s * 0.68, 0.03, g.L[2] + 0.5], [s * 0.68, 0.03, g.L[2] - 0.45], [s * 0.68, 2.02, g.L[2] - 0.08], [0, 2.02, g.L[2] - 0.08]], 0.034)])] } satisfies Move
  })(),
  Split_Squat_with_Dumbbells: {
    view: [62, 8],
    pose: (t) => ({
      at: [0, mix(0.86, 0.56, t), mix(-0.03, -0.02, t)], tilt: 5, hand: { ...AT_SIDE, at: [0.28, mix(0.76, 0.46, t), 0.05], curl: 1 },
      foot: flat(0.11, 0.36), right: { foot: { ...onToes([-0.12, 0.015, -0.42], mix(40, 58, t)), knee: FORWARD } },
    }),
    props: (_, g) => dumbbells(g, FORWARD),
    glow: { quadriceps: [0.4, 1], glutes: [0.2, 0.85] },
  },
  Standing_Cable_Wood_Chop: {
    view: [14, 10],
    pose: (t) => {
      const p = arcV([-0.28, 1.56, 0.38], [0.0, 1.27, 0.5], [0.2, 0.92, 0.42], t)
      return {
        at: [0, mix(0.92, 0.89, t), 0], turn: mix(-14, 16, t), spine: [mix(0, 10, t), 0, mix(-28, 22, t)], foot: flat(0.2, 0),
        hand: { at: [p[0] + 0.03, p[1], p[2]], elbow: [0.6, -1, 0], thumb: [0, 0.5, -1] },
        right: { hand: { at: [p[0] - 0.03, p[1], p[2]], elbow: [-0.6, -1, 0], thumb: [0, 0.5, -1] } },
      }
    },
    props: (t, { L }) => [cable([-1.05, 1.95, 0.15], L), ...cableStation([-1.05, 1.95, 0.15], 90, t)],
  },
  Standing_Dumbbell_Calf_Raise: calfRaise(0.12, -18,
    (y) => ({ at: [0.27, 0.84 + y, 0.05], elbow: BACK, thumb: FORWARD }),
    (_, g) => [...dumbbells(g, FORWARD), box([0, 0.06, 0.2], [0.6, 0.12, 0.26], 'iron')]),
  Standing_Hip_Circles: {
    view: [36, 10],
    loop: true,
    pose: (t) => {
      const [out, up] = [(38 - 38 * Math.cos(2 * Math.PI * t)) * RAD, (-32 + 24 * Math.sin(2 * Math.PI * t)) * RAD]
      const way: V3 = [Math.cos(up) * Math.sin(out), Math.sin(up), Math.cos(up) * Math.cos(out)]
      const knee: V3 = [0.083 + 0.43 * way[0], 0.884 + 0.43 * way[1], 0.43 * way[2]]
      return {
        at: STAND, foot: { at: [knee[0], knee[1] - 0.37, knee[2] - 0.06], knee: way, toe: [way[0], -0.3, way[2]] },
        hand: { ...AT_SIDE, at: [0.23, 1.02, 0.08], elbow: [1, 0, -0.6], thumb: [0, 0, 1] },
        right: { foot: flat(-0.07, 0), hand: { at: [-0.45, 1.02, 0.15], elbow: [-0.3, -1, -0.4], thumb: FORWARD, curl: 0.8 } },
      }
    },
    props: () => [rod([-0.45, 0, 0.15], [-0.45, 1, 0.15], 0.02, 'iron'), rod([-0.45, 1, -0.1], [-0.45, 1, 0.45], 0.02, 'steel')],
    glow: { abductors: [1, 1], adductors: [0.5, 0.5], 'hip flexors': [0.7, 0.7] },
  },
  Thigh_Abductor: hipMachine(8, 44, true),
  Thigh_Adductor: hipMachine(44, 8, false),
  Triceps_Pushdown: pushdown(false),
  'Triceps_Pushdown_-_Rope_Attachment': pushdown(true),
  Underhand_Cable_Pulldowns: pulldown(0.17, UNDER, [0.3, -1, 0.1], [0.17, 1.18, 0.17]),
  'Wide-Grip_Lat_Pulldown': pulldown(0.4, OVER, [0.8, -1, -0.15], [0.4, 1.2, 0.13]),
}
