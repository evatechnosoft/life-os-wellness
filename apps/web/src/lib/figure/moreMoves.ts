import { arcV, bar, benchFrame, both, box, dir, dumbbell, dumbbells, ezBar, inclineBench, mix, mixV, onBody, pipe, polar, type Prop, rod, roller } from './gear'
import {
  AT_SIDE, BACK, benchPress, curl, DOWN, FEET, flat, FOREARM, FORWARD, type Move, neutral, onToes, OVER, RAD, seatedShoulder, SEAT, shank, SIT, SITTING, STAND, UNDER, UP,
} from './moves'
import { ANKLE, type Foot, type Hand, type Pose, type V3 } from './pose'

/** Ayakta duran figurun omzu, `at` ve `tilt` ile tasinmis. */
const shoulderOf = (at: V3, tilt: number): V3 => onBody(at, tilt, 0.165, 0.455, 0.012)
/** Yere ya da sehpaya dayanan acik el: `at` bilek, parmaklar one. */
const planted = (x: number, y: number, z: number, elbow: V3): Hand => ({ at: [x, y, z], elbow, thumb: [-1, 0, 0], curl: 0, wrist: 84 })
/** Enine duran sehpa. */
const stool = (z: number, top: number, depth = 0.3): Prop[] => [
  box([0, top - 0.05, z], [0.95, 0.1, depth]),
  ...both((s) => [rod([s * 0.36, top - 0.1, z], [s * 0.36, 0.03, z], 0.026, 'steel'), rod([s * 0.36, 0.03, z - 0.18], [s * 0.36, 0.03, z + 0.18], 0.024, 'steel')]),
]

const squatBody = (t: number): Pick<Pose, 'at' | 'tilt' | 'spine' | 'head' | 'foot'> => ({
  at: [0, mix(0.93, 0.5, t), mix(0, -0.25, t)], tilt: mix(0, 36, t), spine: [mix(0, 4, t), 0, 0], head: [mix(0, -26, t), 0],
  foot: { ...flat(0.17, 0), knee: [0.4, 0.2, 1] },
})

/** Ayak parmaklari yerde, govde tek cizgi; omuz ellerin ustunde iner kalkar. */
const TOES: V3 = [0.09, 0.13, -0.83]
const plankFoot: Foot = { ...shank([0.09, 0.2, -0.47], 190, -8), at: TOES, knee: DOWN, toes: 50 }
const plankAt = (tilt: number): V3 => onBody([0, TOES[1], TOES[2]], tilt, 0, 0.86, 0)
const pushUp = (hand: V3, high: number, low: number, props?: Move['props']): Move => ({
  view: [72, 12],
  pose: (t) => {
    const tilt = mix(low, high, t)
    return { at: plankAt(tilt), tilt, head: [-16, 0], blades: [0, mix(-8, 8, t)], hand: planted(hand[0], hand[1], hand[2], [1, 0.3, -0.8]), foot: plankFoot }
  },
  props,
  glow: { chest: [0.55, 1], shoulders: [0.5, 0.5], triceps: [0.15, 0.95], abdominals: [0.5, 0.5] },
})

const PULL_BAR = 2.16
const pullUp = (grip: number, thumb: V3, elbow: V3): Move => ({
  view: [150, 4],
  pose: (t) => {
    const at: V3 = [0, mix(1.05, 1.5, t), mix(0.08, -0.04, t)]
    return {
      at, tilt: mix(0, -10, t), head: [mix(-4, -12, t), 0], blades: [mix(12, -4, t), mix(0, -10, t)],
      hand: { at: [grip, PULL_BAR, 0.1], elbow, thumb },
      foot: { at: [0.07, at[1] - 0.74, at[2] - 0.26], knee: FORWARD, toe: dir(-50), up: dir(40) },
    }
  },
  props: () => [rod([-0.66, PULL_BAR, 0.1], [0.66, PULL_BAR, 0.1], 0.016, 'steel'), ...both((s) => [rod([s * 0.66, 0, 0.1], [s * 0.66, PULL_BAR + 0.06, 0.1], 0.034, 'steel'), rod([s * 0.66, 0.03, -0.35], [s * 0.66, 0.03, 0.55], 0.03, 'steel')])],
  glow: { biceps: [0.2, 0.9], 'middle back': [0.2, 0.9] },
})

/** Elde dambil, govdenin yaninda asili kol. */
const carry = (at: V3): Hand => ({ ...AT_SIDE, at: [0.28, at[1] - 0.09, at[2] + 0.05], curl: 1 })
/** Dort ayak durusu: eller omuz, dizler kalca altinda. */
const FOURS: Pick<Pose, 'at' | 'tilt' | 'head'> = { at: [0, 0.5, -0.24], tilt: 82, head: [-14, 0] }
const KNEEL: Foot = { ...shank([0.1, 0.055, -0.24], 180, 80), knee: FORWARD }
const FLOOR_HAND = planted(0.17, 0.055, 0.2, [0.2, 0, -1])
/** Dort ayakta arkaya uzanan bacak (sol). */
const kickLeg = (t: number, high: number): Foot => ({
  at: arcV(KNEEL.at, [0.095, 0.24, -0.86], [0.09, high, -1.04], t), knee: mixV(FORWARD, [0, -1, 0.3], t),
  toe: dir(mix(190, 228, t)), up: dir(mix(280, 318, t)),
})
const mirrorFoot = (f: Foot): Foot => {
  const m = (v: V3): V3 => [-v[0], v[1], v[2]]
  return { ...f, at: m(f.at), knee: m(f.knee), toe: m(f.toe), up: f.up && m(f.up) }
}
const SUPINE: V3 = [0, 0.115, 0]
const PALMS_DOWN: Hand = { at: [0.3, 0.045, 0.06], elbow: [1, 0, -0.2], thumb: [-1, 0, 0], curl: 0.05 }
const rowAt: V3 = [0, 0.86, -0.24]

/** Magaza surumunun ek hareketleri; `data/moreExercises.ts` ile ayni kimlikler. */
export const MORE_MOVES: Record<string, Move> = {
  Barbell_Squat: {
    view: [50, 8],
    pose: (t) => ({ ...squatBody(t), hand: { at: [0.33, 1.41, -0.09], elbow: [0.2, -1, -0.5], thumb: OVER, onChest: true } }),
    props: (_, { L }) => bar(L[1], L[2], 0.9, 0.2),
    glow: { quadriceps: [0.35, 1], glutes: [0.2, 0.9], hamstrings: [0.2, 0.6] },
  },
  Bodyweight_Squat: {
    view: [50, 8],
    pose: (t) => ({ ...squatBody(t), hand: { at: mixV([0.23, 0.86, 0.1], [0.13, 0.98, 0.58], t), elbow: [0.6, -1, -0.2], thumb: mixV(FORWARD, UP, t), curl: 0.15 } }),
    glow: { quadriceps: [0.35, 1], glutes: [0.2, 0.9], hamstrings: [0.2, 0.6] },
  },
  Barbell_Deadlift: {
    view: [64, 8],
    pose: (t) => {
      const at: V3 = [0, mix(0.6, 0.93, t), mix(-0.3, 0, t)]
      const tilt = mix(60, 0, t)
      const s = shoulderOf(at, tilt)
      return { at, tilt, head: [mix(-24, 0, t), 0], hand: { at: [0.26, s[1] - 0.555, 0.11], elbow: [0.4, 0, -1], thumb: OVER }, foot: FEET }
    },
    props: (_, { L }) => bar(L[1], L[2], 0.8, 0.21),
    glow: { glutes: [0.5, 1], hamstrings: [0.7, 0.8], 'lower back': [0.9, 0.6], quadriceps: [0.8, 0.4] },
  },
  Pushups: pushUp([0.27, 0.055, 0.42], 70, 84),
  'Incline_Push-Up': pushUp([0.27, 0.47, 0.4], 50, 65, () => stool(0.5, 0.42, 0.34)),
  Pullups: pullUp(0.34, OVER, [0.8, -1, 0]),
  'Chin-Up': pullUp(0.17, UNDER, [0.2, -1, 0.4]),
  'Dips_-_Chest_Version': {
    view: [56, 8],
    pose: (t) => {
      const tilt = mix(30, 12, t)
      const [, up, front] = onBody([0, 0, 0], tilt, 0, 0.455, 0)
      const at: V3 = [0, mix(1.33, 1.6, t) - up, -front + 0.05]
      return {
        at, tilt, head: [-8, 0], blades: [mix(6, -6, t), 4], hand: { at: [0.29, 1.06, 0.06], elbow: [0.5, 0.1, -1], thumb: FORWARD },
        foot: { at: [0.06, at[1] - 0.56, at[2] - 0.42], knee: [0, -1, 1], toe: dir(-130), up: dir(-40) },
      }
    },
    props: () => both((s) => [rod([s * 0.29, 1.05, -0.4], [s * 0.29, 1.05, 0.4], 0.02, 'grip'), ...pipe([[s * 0.29, 1.05, 0.4], [s * 0.34, 1.0, 0.46], [s * 0.34, 0.03, 0.46]], 0.028), ...pipe([[s * 0.29, 1.05, -0.4], [s * 0.34, 1.0, -0.46], [s * 0.34, 0.03, -0.46]], 0.028), rod([s * 0.34, 0.03, -0.5], [s * 0.34, 0.03, 0.5], 0.026, 'steel')]),
    zone: ['chest', 'lower'],
    glow: { chest: [0.6, 1], triceps: [0.3, 1] },
  },
  Bench_Dips: {
    view: [70, 8],
    pose: (t) => ({
      at: [0, mix(0.27, 0.54, t), 0.1], tilt: 4, head: [-2, 0], blades: [mix(12, -4, t), 0], hand: planted(0.23, 0.48, -0.1, [0.1, 0.1, -1]),
      foot: { at: [0.1, 0.07, 0.82], knee: UP, toe: dir(60), up: dir(150) },
    }),
    props: () => stool(-0.2, 0.43, 0.32),
    glow: { triceps: [0.35, 1], chest: [0.3, 0.5] },
  },
  Dumbbell_Lunges: {
    view: [62, 8],
    alternate: true,
    pose: (t) => {
      const at: V3 = [0, mix(0.93, 0.53, t), mix(0, 0.33, t)]
      return {
        at, tilt: mix(0, 6, t), hand: carry(at),
        foot: { ...flat(0.11, 0), at: arcV([0.11, ANKLE, 0], [0.11, 0.17, 0.4], [0.11, ANKLE, 0.68], t) },
        right: { foot: { ...onToes([-0.11, 0.015, 0.095], mix(0, 58, t)), knee: FORWARD } },
      }
    },
    props: (_, g) => dumbbells(g, FORWARD),
    glow: { quadriceps: [0.35, 1], glutes: [0.2, 0.9] },
  },
  Dumbbell_Step_Ups: {
    view: [60, 8],
    alternate: true,
    pose: (t) => {
      const at: V3 = [0, mix(0.92, 1.3, t), arcV([0, 0, 0.02], [0, 0, 0.3], [0, 0, 0.45], t)[2]]
      return {
        at, tilt: mix(10, 0, t) + 14 * Math.sin(Math.PI * t), hand: carry(at), foot: flat(0.1, 0.45, 0.37 + ANKLE),
        right: { foot: { ...flat(-0.1, 0), at: arcV([-0.1, ANKLE, 0], [-0.1, 0.42, 0.06], [-0.1, 0.37 + ANKLE, 0.45], t) } },
      }
    },
    props: (_, g) => [...dumbbells(g, FORWARD), box([0, 0.34, 0.5], [0.62, 0.06, 0.42], 'pad'), ...both((s) => [...pipe([[s * 0.28, 0.02, 0.28], [s * 0.26, 0.3, 0.34]], 0.022), ...pipe([[s * 0.28, 0.02, 0.72], [s * 0.26, 0.3, 0.66]], 0.022)])],
    glow: { quadriceps: [0.6, 1], glutes: [0.4, 0.9] },
  },
  Bulgarian_Split_Squat: {
    view: [64, 8],
    pose: (t) => {
      const at: V3 = [0, mix(0.86, 0.54, t), mix(-0.04, -0.08, t)]
      return { at, tilt: mix(6, 16, t), head: [mix(-4, -12, t), 0], hand: carry(at), foot: flat(0.11, 0.3), right: { foot: { at: [-0.1, 0.49, -0.64], knee: [0, -1, 0.6], toe: dir(196), up: dir(286) } } }
    },
    props: (_, g) => [...dumbbells(g, FORWARD), ...stool(-0.74, 0.43, 0.32)],
    glow: { quadriceps: [0.4, 1], glutes: [0.25, 0.95] },
  },
  Standing_Military_Press: {
    view: [40, 8],
    pose: (t) => ({ at: STAND, tilt: -3, foot: flat(0.13, 0), head: [mix(-6, 4, t), 0], hand: { at: arcV([0.26, 1.4, 0.18], [0.26, 1.7, 0.16], [0.25, 2.03, 0.02], t), elbow: [0.35, -1, 0.4], thumb: OVER } }),
    props: (_, { L }) => bar(L[1], L[2], 0.82, 0.17),
    glow: { shoulders: [0.5, 1], triceps: [0.15, 0.95] },
  },
  Dumbbell_Shoulder_Press: {
    view: [34, 8],
    pose: (t) => {
      const [x, y, z] = seatedShoulder(8)
      return { at: SIT, tilt: -8, head: [6, 0], foot: SITTING, hand: { at: arcV([x + 0.19, y + 0.08, z + 0.09], [x + 0.2, y + 0.36, z + 0.08], [x + 0.03, y + 0.64, z + 0.05], t), elbow: [1, -0.7, 0.2], thumb: OVER } }
    },
    props: (_, g) => [...dumbbells(g, OVER), ...inclineBench(SEAT, 8)],
    glow: { shoulders: [0.5, 1], triceps: [0.15, 0.95] },
  },
  Bent_Over_Barbell_Row: {
    view: [66, 10],
    pose: (t) => ({
      at: rowAt, tilt: 62, head: [-22, 0], blades: [0, mix(12, -18, t)], foot: flat(0.13, 0),
      hand: { at: arcV([0.3, 0.52, 0.16], [0.31, 0.62, 0.1], [0.31, 0.74, 0.03], t), elbow: [0.5, 0.4, -1], thumb: OVER },
    }),
    props: (_, { L }) => bar(L[1], L[2], 0.8, 0.2),
    glow: { 'middle back': [0.3, 1], lats: [0.25, 0.95], biceps: [0.15, 0.8], 'lower back': [0.6, 0.6] },
  },
  'One-Arm_Dumbbell_Row': {
    view: [60, 14],
    pose: (t) => ({
      at: [0.03, 0.88, -0.25], tilt: 72, head: [-20, 0], blades: [0, mix(10, -12, t)], foot: flat(0.27, -0.16),
      hand: { at: arcV([0.22, 0.47, 0.2], [0.23, 0.64, 0.12], [0.24, 0.82, -0.08], t), elbow: [0.25, 0.5, -1], thumb: FORWARD },
      right: { hand: { ...planted(0.13, 0.49, 0.24, [1, 0, -0.4]), at: [-0.13, 0.49, 0.24], elbow: [-1, 0, -0.4], thumb: [1, 0, 0] }, foot: { ...shank([-0.08, 0.505, -0.27], 180, 80), knee: FORWARD } },
    }),
    props: (_, { L }) => [...dumbbell(L, FORWARD), ...benchFrame(0.45, -0.72, 0.5)],
    glow: { lats: [0.25, 1], 'middle back': [0.25, 0.9], biceps: [0.15, 0.8] },
  },
  Front_Dumbbell_Raise: {
    view: [52, 8],
    pose: (t) => {
      const a = mix(10, 90, t) * RAD
      return { at: STAND, foot: FEET, tilt: -2, hand: { at: [0.18, 1.385 - 0.56 * Math.cos(a), 0.03 + 0.56 * Math.sin(a)], elbow: [0.6, -0.4, -0.4], thumb: OVER } }
    },
    props: (_, g) => dumbbells(g, OVER),
    glow: { shoulders: [0.3, 1] },
  },
  Dumbbell_Flyes: (() => {
    const press = benchPress(90, 0.2, (g) => dumbbells(g, BACK))
    return {
      ...press, view: [36, 30],
      pose: (t) => {
        const a = mix(8, 82, t) * RAD
        return { ...press.pose(t), hand: { at: [0.165 + 0.54 * Math.cos(a) - 0.05 * t, 0.6 + 0.53 * Math.sin(a), -0.43], elbow: [0.7, -1, 0], thumb: BACK } }
      },
      glow: { chest: [0.6, 1], shoulders: [0.5, 0.4], biceps: [0.4, 0.3] },
    } satisfies Move
  })(),
  Dumbbell_Bicep_Curl: curl(() => UNDER, (g) => dumbbells(g, UNDER)),
  Standing_Dumbbell_Triceps_Extension: {
    view: [60, 8],
    pose: (t) => {
      const a = mix(220, 86, t)
      return { at: STAND, foot: FEET, head: [2, 0], blades: [6, 0], hand: { at: polar([0.15, 1.68, 0.06], FOREARM, a), elbow: [0.3, 0.5, 1], thumb: neutral(a) } }
    },
    props: (t, g) => dumbbells(g, neutral(mix(220, 86, t))),
    glow: { triceps: [0.35, 1] },
  },
  'EZ-Bar_Skullcrusher': (() => {
    const press = benchPress(90, 0.2, () => [])
    return {
      ...press, view: [64, 14],
      pose: (t) => ({ ...press.pose(1), hand: { at: polar([0.17, 0.85, mix(-0.5, -0.46, t)], FOREARM, mix(206, 92, t)), elbow: [0.15, 1, 0.5], thumb: OVER } }),
      props: (_, { L }) => [...ezBar(L[1], L[2], L[0]), ...benchFrame(0.45, -0.85, 0.14)],
      glow: { triceps: [0.35, 1] },
    } satisfies Move
  })(),
  Tricep_Dumbbell_Kickback: {
    view: [68, 10],
    pose: (t) => {
      const at: V3 = [0, 0.87, -0.2]
      const elbow = polar(shoulderOf(at, 60), 0.27, 200)
      const a = mix(278, 200, t)
      return { at, tilt: 60, head: [-20, 0], foot: FEET, blades: [0, -8], hand: { at: polar([0.21, elbow[1], elbow[2]], FOREARM, a), elbow: [0.1, 1, -0.7], thumb: neutral(a) } }
    },
    props: (t, g) => dumbbells(g, neutral(mix(278, 200, t))),
    glow: { triceps: [0.3, 1] },
  },
  'Palms-Up_Dumbbell_Wrist_Curl': {
    view: [58, 14],
    pose: (t) => ({ at: SIT, tilt: 30, head: [6, 0], foot: SITTING, hand: { at: [0.12, 0.655, 0.47], elbow: [0.2, -1, -0.4], thumb: UNDER, curl: 1, wrist: mix(38, -48, t) } }),
    props: (t, g) => [...dumbbells({ L: polar(polar(g.L, 0.075, mix(-46, 42, t)), 0.03, mix(44, 132, t)), R: polar(polar(g.R, 0.075, mix(-46, 42, t)), 0.03, mix(44, 132, t)) }, UNDER), ...benchFrame(SEAT, -0.3, 0.2)],
    glow: { forearms: [0.35, 1] },
  },
  Farmers_Walk: {
    view: [40, 8],
    loop: true,
    pose: (t) => {
      const step = (phase: number, x: number): Foot => {
        const a = 2 * Math.PI * (t + phase)
        const lift = Math.max(0, -Math.sin(a))
        return { at: [x, ANKLE + 0.1 * lift, 0.2 * Math.cos(a)], knee: [x, 0.2, 1], toe: [x * 0.6, -0.35 * lift, 1] }
      }
      const at: V3 = [0, 0.9 + 0.012 * Math.cos(4 * Math.PI * t + Math.PI), 0]
      return { at, tilt: 2, hand: carry(at), foot: step(0, 0.09), right: { foot: step(0.5, -0.09) } }
    },
    props: (_, g) => dumbbells(g, FORWARD),
    glow: { forearms: [1, 1], traps: [0.7, 0.7], abdominals: [0.5, 0.5] },
  },
  Butt_Lift_Bridge: {
    view: [72, 10],
    pose: (t) => {
      const tilt = mix(-90, -117, t)
      return { at: onBody([0, -0.03 * t, -0.4], tilt, 0, -0.4, 0.115), tilt, spine: [14 * t, 0, 0], head: [mix(4, 26, t), 0], hand: PALMS_DOWN, foot: { ...flat(0.13, 0.42), knee: [0.1, 1, 0.3] } }
    },
    glow: { glutes: [0.3, 1], hamstrings: [0.25, 0.8] },
  },
  Glute_Kickback: {
    view: [72, 10],
    alternate: true,
    pose: (t) => ({ ...FOURS, hand: FLOOR_HAND, foot: kickLeg(t, 0.62), right: { foot: mirrorFoot(KNEEL) } }),
    glow: { glutes: [0.25, 1], hamstrings: [0.2, 0.7] },
  },
  Hyperextensions_Back_Extensions: {
    view: [72, 8],
    pose: (t) => ({
      at: [0, 0.88, 0], tilt: mix(112, 46, t), spine: [mix(22, 0, t), 0, 0], head: [mix(4, -4, t), 0],
      hand: { at: [-0.1, 1.31, 0.17], elbow: [0.5, -1, 0.5], thumb: UP, curl: 0.2, onChest: true }, right: { hand: { at: [0.1, 1.23, 0.2], elbow: [-0.5, -1, 0.5], thumb: UP, curl: 0.2, onChest: true } },
      foot: { at: [0.1, 0.27, -0.55], knee: [0, -1, 1], toe: dir(-44), up: dir(46) },
    }),
    props: () => {
      const on = (x: number, up: number, front: number): V3 => onBody([0, 0.88, 0], 46, x, up, front)
      return [
        ...both((s) => [box(on(s * 0.1, -0.13, 0.17), [0.17, 0.24, 0.08], 'pad', 46)]), ...roller(on(0, -0.66, -0.1)[1], on(0, -0.66, -0.1)[2], 0.22),
        ...pipe([on(0, -0.1, 0.22), [0, 0.5, 0.06], [0, 0.04, -0.1]], 0.034), ...pipe([[0, 0.5, 0.06], on(0, -0.86, 0.05)], 0.03), box([0, 0.17, -0.5], [0.46, 0.03, 0.26], 'iron', 46),
        ...pipe([on(0, -0.66, -0.1), [0.26, 0.3, -0.56], [0.26, 0.14, -0.42]], 0.016), rod([0, 0.04, -0.75], [0, 0.04, 0.45], 0.03, 'steel'), ...[-0.75, 0.45].map((z) => rod([-0.28, 0.03, z], [0.28, 0.03, z], 0.028, 'steel')), rod([0, 0.04, -0.6], on(0, -0.84, 0.05), 0.026, 'steel'),
      ]
    },
    glow: { 'lower back': [0.3, 1], glutes: [0.25, 0.9], hamstrings: [0.3, 0.7] },
  },
  Superman: {
    view: [72, 12],
    pose: (t) => ({
      at: SUPINE, tilt: 90, spine: [mix(0, -34, t), 0, 0], head: [mix(-4, -10, t), 0],
      hand: { at: [0.2, mix(0.06, 0.46, t), mix(1.0, 0.88, t)], elbow: [1, 0.2, 0], thumb: UP, curl: 0.1 },
      foot: { at: [0.1, mix(0.08, 0.27, t), -0.84], knee: DOWN, toe: dir(196), up: dir(286) },
    }),
    glow: { 'lower back': [0.25, 1], glutes: [0.25, 0.9] },
  },
  Bird_Dog: {
    view: [72, 12],
    alternate: true,
    pose: (t) => ({
      ...FOURS, foot: KNEEL,
      hand: { at: arcV([0.17, 0.055, 0.2], [0.2, 0.3, 0.6], [0.18, 0.64, 0.7], t), elbow: mixV([0.2, 0, -1], [0.8, -1, 0], t), thumb: mixV([-1, 0, 0], [-0.3, 1, 0], t), curl: 0, wrist: mix(84, 4, t) },
      right: { hand: { ...FLOOR_HAND, at: [-0.17, 0.055, 0.2], elbow: [-0.2, 0, -1], thumb: [1, 0, 0] }, foot: mirrorFoot(kickLeg(t, 0.54)) },
    }),
    glow: { 'lower back': [0.5, 1], abdominals: [0.5, 0.9], glutes: [0.2, 0.9] },
  },
  Crunches: {
    view: [72, 12],
    pose: (t) => ({
      at: SUPINE, tilt: -90, spine: [mix(0, 46, t), 0, 0], head: [mix(6, 14, t), 0], hand: { at: [0.14, 1.57, 0.07], elbow: [1, -0.5, 0.6], thumb: [0, -1, 0], curl: 0.3, onChest: true },
      foot: { ...flat(0.13, 0.42), knee: [0.1, 1, 0.3] },
    }),
    glow: { abdominals: [0.3, 1] },
  },
  Lying_Leg_Raise: {
    view: [72, 10],
    pose: (t) => {
      const a = mix(8, 86, t)
      return { at: SUPINE, tilt: -90, head: [6, 0], hand: PALMS_DOWN, foot: { at: polar([0.06, 0.132, 0.046], 0.8, a), knee: dir(a + 90), toe: dir(a + 55), up: dir(a + 145) } }
    },
    glow: { abdominals: [0.6, 1], 'hip flexors': [0.5, 0.9] },
  },
  Side_Bridge: {
    view: [0, 8],
    hold: true,
    pose: (t) => ({
      at: [0, mix(0.29, 0.305, t), 0], roll: -76, head: [0, 0],
      hand: { at: [0.47, 0.05, 0.3], elbow: [0, -1, -0.4], thumb: UP, curl: 0.9 },
      foot: { at: [-0.8, 0.075, 0], knee: FORWARD, toe: FORWARD, up: [0.97, 0.24, 0] },
      right: { hand: { at: [0.06, 0.5, 0.02], elbow: [0.2, 1, -0.4], thumb: BACK, curl: 0.3 }, foot: { at: [-0.8, 0.165, 0.02], knee: FORWARD, toe: FORWARD, up: [0.97, 0.24, 0] } },
    }),
    glow: { abdominals: [0.8, 1], shoulders: [0.5, 0.5], abductors: [0.6, 0.6] },
  },
  Mountain_Climbers: {
    view: [72, 12],
    alternate: true,
    pose: (t) => ({
      at: plankAt(70), tilt: 70, head: [-16, 0], blades: [0, 8], hand: planted(0.2, 0.055, 0.42, [1, 0.3, -0.8]),
      foot: { at: arcV(TOES, [0.1, 0.26, -0.5], [0.1, 0.17, -0.03], t), knee: mixV(DOWN, FORWARD, t), toe: dir(mix(-72, -58, t)), up: dir(mix(18, 32, t)), toes: mix(50, 10, t) },
      right: { foot: { ...plankFoot, at: [-TOES[0], TOES[1], TOES[2]] } },
    }),
    glow: { abdominals: [0.5, 1], 'hip flexors': [0.3, 0.9], shoulders: [0.5, 0.5] },
  },
  Hamstring_Stretch: {
    view: [70, 8],
    pose: (t) => ({
      at: [0, mix(0.9, 0.84, t), mix(-0.06, -0.22, t)], tilt: mix(8, 56, t), head: [mix(0, -18, t), 0],
      foot: { at: [0.11, 0.075, 0.38], knee: UP, toe: dir(58), up: dir(148) },
      hand: { at: mixV([0.16, 0.86, 0.16], [0.14, 0.66, 0.24], t), elbow: [0.7, 0.2, -1], thumb: [-0.8, 0, 0.5], curl: 0.2 },
      right: { foot: flat(-0.11, -0.06) },
    }),
    glow: { hamstrings: [0.3, 1] },
  },
  Standing_Quad_Stretch: {
    view: [104, 8],
    hold: true,
    pose: (t) => ({
      at: STAND, tilt: 2, foot: { at: [0.1, mix(0.775, 0.8, t), mix(-0.2, -0.17, t)], knee: DOWN, toe: [0, 1, -0.35], up: [0, -0.35, -1] },
      hand: { at: [0.15, mix(0.87, 0.89, t), mix(-0.25, -0.22, t)], elbow: [0.4, 0, -1], thumb: [-1, 0, 0.3], curl: 0.9 },
      right: { foot: flat(-0.09, 0), hand: { at: [-0.45, 1.06, 0.2], elbow: [-0.3, -1, -0.4], thumb: FORWARD, curl: 0.8 } },
    }),
    props: () => [rod([-0.45, 0, 0.2], [-0.45, 1.04, 0.2], 0.02, 'iron'), rod([-0.45, 1.04, -0.05], [-0.45, 1.04, 0.5], 0.02, 'steel')],
    glow: { quadriceps: [0.8, 1], 'hip flexors': [0.6, 0.7] },
  },
  Childs_Pose: {
    view: [72, 12],
    pose: (t) => ({
      at: [0, mix(0.49, 0.29, t), mix(-0.03, -0.36, t)], tilt: mix(84, 88, t), spine: [mix(0, 12, t), 0, 0], head: [mix(-10, -6, t), 0],
      hand: planted(0.22, 0.055, 0.6, [0.9, 0.3, -0.6]), foot: { ...shank([0.12, 0.055, 0.02], 180, 80), knee: FORWARD },
    }),
    glow: { 'lower back': [0.3, 1], lats: [0.3, 0.8] },
  },
  Standing_Calf_Stretch: {
    view: [76, 8],
    pose: (t) => ({
      at: [0, mix(0.9, 0.86, t), mix(-0.06, 0.08, t)], tilt: mix(6, 14, t), hand: { ...planted(0.18, 1.3, 0.56, [0.5, -1, -0.2]), thumb: [-1, 0.2, 0], wrist: 70 },
      foot: flat(0.11, 0.28), right: { foot: flat(-0.11, -0.42) },
    }),
    props: () => [box([0, 1.0, 0.64], [1.1, 2.0, 0.05], 'iron')],
    glow: { calves: [0.35, 1] },
  },
}
