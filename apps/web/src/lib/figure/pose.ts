import { Matrix4, Quaternion, Vector3 } from 'three'

/** Eksenler: x = figurun solu, y = yukari, z = onu. Olculer metre, acilar derece. */
export type V3 = [x: number, y: number, z: number]

/** Bir kol ya da bacagin ucu nerede, dirsek / diz ne yana bakiyor. */
export interface Hand {
  /** Avucun kavradigi nokta. */
  at: V3
  /** Dirsegin baktigi yon. */
  elbow: V3
  /** Basparmagin baktigi yon: tutusu bu belirler. */
  thumb: V3
  /** 0 acik el, 1 yumruk. */
  curl?: number
  /** Bilegin geriye bukulmesi (derece); verilirse `at` avuc degil bilektir: el yere dayanir. */
  wrist?: number
  /** Yer ve yonler ayakta duran figure gore verilir, govde nereye gitse el onunla gider. */
  onChest?: boolean
}
export interface Foot {
  /** Ayak bilegi; ayak yerdeyken y = ANKLE. */
  at: V3
  knee: V3
  /** Ayak ucunun baktigi yon. */
  toe: V3
  /** Ayak ustunun baktigi yon. */
  up?: V3
  /** Parmak ucunda durusta parmaklarin bukulmesi. */
  toes?: number
}

export interface Pose {
  /** Legen kemiginin yeri. */
  at: V3
  /** Govdenin one egimi; -90 sirtustu (bas -z yonunde), 90 yuzustu. */
  tilt?: number
  turn?: number
  /** Yana yatis; -90 sol yan uzerinde. */
  roll?: number
  /** Belden one bukulme, yana egilme, donme. */
  spine?: V3
  /** Basin one egimi ve donusu. */
  head?: [flex: number, turn: number]
  /** Kurek kemikleri: yukari, one (-: geri). */
  blades?: [up: number, forward: number]
  /** Sol taraf; `right` yoksa sag onun aynasi. */
  hand: Hand
  foot: Foot
  right?: { hand?: Hand; foot?: Foot }
}

export const ANKLE = 0.07
const PALM = 0.075
const PALM_DEPTH = 0.028

type Side = 'L' | 'R'
type Joints = Record<string, V3>
export type Bones = Record<string, Matrix4>
/** Iki avucun kavradigi nokta; aletler buna baglanir. */
export interface Grips { L: V3; R: V3 }

const rad = Math.PI / 180
const vec = (v: V3): Vector3 => new Vector3(...v)
const X = new Vector3(1, 0, 0)
const Y = new Vector3(0, 1, 0)
const Z = new Vector3(0, 0, 1)
const turnBy = (axis: Vector3, degrees: number): Quaternion => new Quaternion().setFromAxisAngle(axis, degrees * rad)
const mirror = (v: V3): V3 => [-v[0], v[1], v[2]]

/** `v`nin `d`ye dik kismi, birim boyda. */
function across(v: Vector3, d: Vector3): Vector3 {
  const out = v.clone().addScaledVector(d, -v.dot(d))
  if (out.lengthSq() < 1e-6) out.copy(Math.abs(d.y) < 0.9 ? Y : Z).addScaledVector(d, -d.dot(Math.abs(d.y) < 0.9 ? Y : Z))
  return out.normalize()
}

const basis = (d: Vector3, f: Vector3): Quaternion =>
  new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(d, f, new Vector3().crossVectors(d, f)))

/** (d0, f0) ciftini (d, f) ciftine goturen donus. */
const swing = (d0: Vector3, f0: Vector3, d: Vector3, f: Vector3): Quaternion =>
  basis(d, across(f, d)).multiply(basis(d0, across(f0, d0)).invert())

/** Iki kemikli kol: ortadaki eklemin yeri. Yetismeyen hedef, uzanilabilen yere cekilir. */
export function bend(root: Vector3, target: Vector3, a: number, b: number, pole: Vector3): { mid: Vector3; end: Vector3 } {
  const line = target.clone().sub(root)
  const reach = Math.min(Math.max(line.length(), Math.abs(a - b) + 1e-3), (a + b) * 0.999)
  const d = line.normalize()
  const along = (a * a - b * b + reach * reach) / (2 * reach)
  const out = Math.sqrt(Math.max(0, a * a - along * along))
  return {
    mid: root.clone().addScaledVector(d, along).addScaledVector(across(pole, d), out),
    end: root.clone().addScaledVector(d, reach),
  }
}

/** Durusu kemiklerin dunya matrislerine cevirir; dinlenme durusunda butun donusler sifirdir. */
export function solve(pose: Pose, joints: Joints): { bones: Bones; grips: Grips } {
  const J = (name: string): Vector3 => vec(joints[name]!)
  const bones: Bones = {}
  const grips: Grips = { L: [0, 0, 0], R: [0, 0, 0] }
  const spot: Record<string, { p: Vector3; q: Quaternion; rest: Vector3 }> = {}
  const put = (name: string, p: Vector3, q: Quaternion, rest: Vector3): void => {
    spot[name] = { p, q, rest }
    bones[name] = new Matrix4().compose(p, q, new Vector3(1, 1, 1)).multiply(new Matrix4().makeTranslation(-rest.x, -rest.y, -rest.z))
  }
  const hang = (parent: string, name: string): Vector3 =>
    J(name).sub(spot[parent]!.rest).applyQuaternion(spot[parent]!.q).add(spot[parent]!.p)

  put('pelvis', vec(pose.at), turnBy(Y, pose.turn ?? 0).multiply(turnBy(X, pose.tilt ?? 0)).multiply(turnBy(Z, pose.roll ?? 0)), J('pelvis'))
  const [flex, side, twist] = pose.spine ?? [0, 0, 0]
  let last = 'pelvis'
  const chain = (name: string, f: number, s: number, t: number): void => {
    const q = spot[last]!.q.clone().multiply(turnBy(Y, t)).multiply(turnBy(Z, s)).multiply(turnBy(X, f))
    put(name, hang(last, name), q, J(name))
    last = name
  }
  chain('spine1', flex * 0.3, side * 0.3, twist * 0.2)
  chain('spine2', flex * 0.4, side * 0.4, twist * 0.4)
  chain('chest', flex * 0.3, side * 0.3, twist * 0.4)
  const [nod, look] = pose.head ?? [0, 0]
  chain('neck', nod * 0.5, 0, look * 0.5)
  chain('head', nod * 0.5, 0, look * 0.5)

  for (const s of ['L', 'R'] as const) {
    arm(s, s === 'L' ? pose.hand : (pose.right?.hand ?? flipHand(pose.hand)))
    leg(s, s === 'L' ? pose.foot : (pose.right?.foot ?? flipFoot(pose.foot)))
  }
  return { bones, grips }

  function arm(s: Side, hand: Hand): void {
    const sx = s === 'L' ? 1 : -1
    const chest = spot.chest!.q
    const clav = hang('chest', `clav${s}`)
    const reach = J(`arm${s}`).sub(J(`clav${s}`))
    const target = vec(hand.at)
    const elbow = vec(hand.elbow)
    const thumb = vec(hand.thumb)
    const palmAway = hand.wrist === undefined ? PALM : 0
    const palmDeep = hand.wrist === undefined ? PALM_DEPTH : 0
    if (hand.onChest) {
      target.applyMatrix4(bones.chest!)
      elbow.applyQuaternion(chest)
      thumb.applyQuaternion(chest)
    }
    const upperRest = J(`fore${s}`).sub(J(`arm${s}`))
    const foreRest = J(`wrist${s}`).sub(J(`fore${s}`))
    const upper = upperRest.length()
    const fore = foreRest.length()

    // Kol kalktikca kurek kemigi de doner; kolun yonu once kurek sabitken bulunur.
    const [up, forward] = pose.blades ?? [0, 0]
    const blade = (lift: number, push: number): Quaternion =>
      chest.clone().multiply(turnBy(Z, sx * lift)).multiply(turnBy(Y, -sx * push))
    const shoulderAt = (q: Quaternion): Vector3 => reach.clone().applyQuaternion(q).add(clav)
    const first = bend(shoulderAt(blade(up, forward)), target, upper, fore + palmAway, elbow)
    const lifted = first.mid.sub(shoulderAt(blade(up, forward))).normalize().applyQuaternion(chest.clone().invert())
    const raise = Math.acos(Math.min(1, Math.max(-1, -lifted.y))) / rad
    const cq = blade(up + Math.max(0, raise - 40) * 0.17, forward + Math.max(0, lifted.z) * 8)
    const shoulder = shoulderAt(cq)
    put(`clav${s}`, clav, cq, J(`clav${s}`))

    // Avuc, on kolun ucundan biraz ileride ve icte: kavranan nokta tam avuca gelsin.
    let joint = bend(shoulder, target, upper, fore + palmAway, elbow)
    let palm = new Vector3()
    for (let i = 0; i < 3; i++) {
      const d = joint.end.clone().sub(joint.mid).normalize()
      palm = new Vector3().crossVectors(d, across(thumb, d)).multiplyScalar(sx)
      joint = bend(shoulder, target.clone().addScaledVector(palm, -palmDeep), upper, fore + palmAway, elbow)
    }
    grips[s] = joint.end.clone().addScaledVector(palm, palmDeep).toArray()
    const d1 = joint.mid.clone().sub(shoulder).normalize()
    const d2 = joint.end.clone().sub(joint.mid).normalize()
    const straight = d1.dot(d2) > 0.995
    const fold = straight ? elbow.clone().negate() : d2.clone().sub(d1)
    const aq = swing(upperRest.clone().normalize(), Z, d1, fold)
    const fq = swing(foreRest.clone().normalize(), Z, d2, straight ? fold : d2.clone().sub(d1))
    put(`armH${s}`, shoulder, cq.clone().slerp(aq, 0.5), J(`arm${s}`))
    put(`arm${s}`, shoulder, aq, J(`arm${s}`))
    put(`foreH${s}`, joint.mid, aq.clone().slerp(fq, 0.5), J(`fore${s}`))
    put(`fore${s}`, joint.mid, fq, J(`fore${s}`))

    // Dinlenmede basparmak disa bakar; on kol donerek onu istenen yone getirir.
    const out = across(X.clone().multiplyScalar(sx).applyQuaternion(fq), d2)
    const front = new Vector3().crossVectors(d2, out).multiplyScalar(sx)
    const want = across(thumb, d2)
    let angle = Math.atan2(want.dot(front), want.dot(out)) / rad
    if (angle < -100) angle += 360
    const roll = (part: number): Quaternion => turnBy(d2, sx * angle * part).multiply(fq)
    put(`twist${s}`, joint.mid, roll(0.6), J(`fore${s}`))
    const hq = roll(1)
    const wrist = foreRest.clone().applyQuaternion(hq).add(joint.mid)
    hq.multiply(turnBy(X, hand.wrist ?? 0))
    put(`hand${s}`, wrist, hq, J(`wrist${s}`))
    const curl = hand.curl ?? 1
    const grip = X.clone().negate()
    put(`fing${s}`, hang(`hand${s}`, `knuckle${s}`), hq.clone().multiply(turnBy(grip, 78 * curl)), J(`knuckle${s}`))
    put(`fing2${s}`, hang(`fing${s}`, `finger2${s}`), hq.clone().multiply(turnBy(grip, 165 * curl)), J(`finger2${s}`))
    put(`thumb${s}`, hang(`hand${s}`, `thumb${s}`),
      hq.clone().multiply(turnBy(Y, -sx * 62 * curl)).multiply(turnBy(grip, 25 * curl)), J(`thumb${s}`))
  }

  function leg(s: Side, foot: Foot): void {
    const hip = hang('pelvis', `thigh${s}`)
    const thighRest = J(`shin${s}`).sub(J(`thigh${s}`))
    const shinRest = J(`foot${s}`).sub(J(`shin${s}`))
    const knee = vec(foot.knee)
    const { mid, end } = bend(hip, vec(foot.at), thighRest.length(), shinRest.length(), knee)
    const d1 = mid.clone().sub(hip).normalize()
    const d2 = end.clone().sub(mid).normalize()
    const back = Z.clone().negate()
    const fold = d1.dot(d2) > 0.995 ? knee.clone().negate() : d2.clone().sub(d1)
    const tq = swing(thighRest.clone().normalize(), back, d1, fold)
    const sq = swing(shinRest.clone().normalize(), back, d2, fold)
    put(`thighH${s}`, hip, spot.pelvis!.q.clone().slerp(tq, 0.5), J(`thigh${s}`))
    put(`thigh${s}`, hip, tq, J(`thigh${s}`))
    put(`shinH${s}`, mid, tq.clone().slerp(sq, 0.5), J(`shin${s}`))
    put(`shin${s}`, mid, sq, J(`shin${s}`))
    const toe = vec(foot.toe).normalize()
    const q = swing(Z, Y, toe, foot.up ? vec(foot.up) : Math.abs(toe.y) > 0.9 ? Z.clone().multiplyScalar(-Math.sign(toe.y)) : Y)
    put(`foot${s}`, end, q, J(`foot${s}`))
    put(`toe${s}`, hang(`foot${s}`, `toe${s}`), q.clone().multiply(turnBy(X, -(foot.toes ?? 0))), J(`toe${s}`))
  }
}

const flipHand = (h: Hand): Hand => ({ ...h, at: mirror(h.at), elbow: mirror(h.elbow), thumb: mirror(h.thumb) })
const flipFoot = (f: Foot): Foot => ({ ...f, at: mirror(f.at), knee: mirror(f.knee), toe: mirror(f.toe), up: f.up && mirror(f.up) })

/** Sagi solu degisir: donusumlu hareketin obur yani. */
export function flip(pose: Pose): Pose {
  return {
    ...pose,
    at: mirror(pose.at),
    turn: -(pose.turn ?? 0),
    roll: -(pose.roll ?? 0),
    spine: pose.spine && [pose.spine[0], -pose.spine[1], -pose.spine[2]],
    head: pose.head && [pose.head[0], -pose.head[1]],
    hand: pose.right?.hand ? flipHand(pose.right.hand) : pose.hand,
    foot: pose.right?.foot ? flipFoot(pose.right.foot) : pose.foot,
    right: { hand: flipHand(pose.hand), foot: flipFoot(pose.foot) },
  }
}
