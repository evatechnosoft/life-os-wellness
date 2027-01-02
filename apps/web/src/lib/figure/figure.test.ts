import { readFileSync } from 'node:fs'
import { Vector3 } from 'three'
import { describe, expect, it } from 'vitest'

import catalog from '../../data/exercises.json'
import { type Model, nearestId, parseModel } from './model'
import { MORE_MOVES } from './moreMoves'
import { MOVES } from './moves'
import { flip, type Pose, solve, type V3 } from './pose'
import { clockAt, repAt } from './rep'

const read = (name: string): Model => {
  const file = readFileSync(new URL(`../../assets/figure/${name}.bin`, import.meta.url))
  return parseModel(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer)
}
const model = read('figure')
const body = read('body')
const woman = read('figure-woman')
const bodyWoman = read('body-woman')
const joints = model.head.joints
const TIMES = [0, 0.25, 0.5, 0.75, 1]
const gap = (a: V3, b: V3): number => new Vector3(...a).distanceTo(new Vector3(...b))

describe('model', () => {
  it('ucgenler ve kemik numaralari dosyanin icinde kalir', () => {
    const { geometry, head } = model
    expect(Math.max(...(geometry.index!.array as Uint16Array).slice(0, 60000))).toBeLessThan(head.verts)
    expect(geometry.index!.count).toBe(head.tris * 3)
    expect(geometry.attributes.skinIndex!.array.every((b) => b < head.bones.length)).toBe(true)
  })

  it.each([['hareketli', model], ['duran', body], ['hareketli kadin', woman], ['duran kadin', bodyWoman]])('%s figurde her kasin lifleri var ve sirasi tabloda', (_, { geometry, head }) => {
    const kind = geometry.attributes.aKind!.array
    const mix = geometry.attributes.aMix!.array
    const striped = head.muscles.map(() => 0)
    for (let i = 0; i < head.verts; i++) {
      expect(mix[i * 4 + 2]).toBeLessThanOrEqual(head.fibres.length)
      if (mix[i * 4 + 2]! > 0 && kind[i * 4 + 1]! > 0) striped[kind[i * 4 + 1]! - 1]!++
    }
    expect(Math.min(...striped)).toBeGreaterThan(20)
  })

  it('gogsun ustu ve alti ayrilir: yukaridaki nokta daha yuksek sayi tasir', () => {
    const kind = model.geometry.attributes.aKind!.array
    const at = model.geometry.attributes.position!.array
    const chest = model.head.muscles.indexOf('chest') + 1
    const points = Array.from({ length: model.head.verts }, (_, i) => i).filter((i) => kind[i * 4 + 1] === chest && at[i * 3]! > 0)
    points.sort((a, b) => at[a * 3 + 1]! - at[b * 3 + 1]!)
    expect(kind[points[0]! * 4 + 3]).toBeLessThan(60)
    expect(kind[points.at(-1)! * 4 + 3]).toBeGreaterThan(195)
  })

  it('dokunma ortaya en yakin kasi bulur; kenarda karisan renk ve bosluk kas degildir', () => {
    const size = 9
    const pixels = new Uint8Array(size * size * 4)
    const put = (x: number, y: number, v: number): void => { pixels[(y * size + x) * 4] = v }
    expect(nearestId(pixels, size)).toBe(0)
    put(4, 4, 47)
    put(6, 4, 30)
    put(1, 4, 120)
    expect(nearestId(pixels, size)).toBe(3)
  })

  it('Bugun figuru: butun kaslar var, ayaklar yerde, dosya tam okunur', () => {
    const { geometry, head } = body
    expect(head.muscles).toEqual(model.head.muscles)
    const kinds = new Set(Array.from({ length: head.verts }, (_, i) => geometry.attributes.aKind!.array[i * 4 + 1]))
    expect(kinds.size).toBe(head.muscles.length + 1)
    expect(head.min[1]).toBeCloseTo(0, 1)
    expect(geometry.index!.count).toBe(head.tris * 3)
    expect(Math.max(...(geometry.index!.array as Uint16Array).slice(-60000))).toBe(head.verts - 1)
  })

  it('kadin figuru ayni kemik ve kaslari tasir; kol, bacak ve boy ayni uzunlukta, omuz dar', () => {
    expect(woman.head.bones).toEqual(model.head.bones)
    expect([woman.head.muscles, bodyWoman.head.muscles]).toEqual([model.head.muscles, model.head.muscles])
    expect(bodyWoman.head.max[1]).toBeCloseTo(body.head.max[1], 2)
    const [w, m] = [woman.head.joints, joints]
    for (const [a, b] of [['armL', 'foreL'], ['foreL', 'wristL'], ['thighL', 'shinL'], ['shinL', 'footL']] as const) expect(gap(w[a]!, w[b]!)).toBeCloseTo(gap(m[a]!, m[b]!), 2)
    expect(w.armL![0]).toBeLessThan(m.armL![0])
  })

  it('zone yalniz modelde olan kasi gosterir', () => {
    for (const { zone } of Object.values({ ...MOVES, ...MORE_MOVES })) if (zone) expect(model.head.muscles).toContain(zone[0])
  })

  it('calisan ve yardimci her kas modelde var', () => {
    const muscles = new Set(catalog.exercises.flatMap((e) => [...e.primary, ...e.secondary]))
    expect([...muscles].filter((m) => !model.head.muscles.includes(m))).toEqual([])
  })
})

describe('hareketler', () => {
  it('katalogdaki her hareketin figuru var, fazlasi yok', () => {
    expect(Object.keys(MOVES).sort()).toEqual(catalog.exercises.map((e) => e.id).sort())
  })

  const bodies = [['erkek', joints], ['kadin', woman.head.joints]] as const
  it.each(Object.entries({ ...MOVES, ...MORE_MOVES }).flatMap(([id, move]) => bodies.map(([who, own]) => [id, who, move, own] as const)))('%s, %s: eller yerine yetisir, aletler sayidir, ayak yere batmaz', (_, __, move, own) => {
    for (const t of TIMES) {
      const pose = move.pose(t)
      const { bones, grips } = solve(pose, own)
      for (const m of Object.values(bones)) expect(m.elements.every(Number.isFinite)).toBe(true)
      // Goguse bagli ve yere dayanan elin yeri baska olcude verilir.
      if (!pose.hand.onChest && pose.hand.wrist === undefined) expect(gap(grips.L, pose.hand.at)).toBeLessThan(0.06)
      for (const side of ['L', 'R']) {
        const ankle = new Vector3(...own[`foot${side}`]!).applyMatrix4(bones[`foot${side}`]!)
        expect(ankle.y).toBeGreaterThan(0.03)
      }
      expect(JSON.stringify(move.props?.(t, grips) ?? [])).not.toContain('null')
    }
  })

  it.each(['Leg_Extensions', 'Seated_Leg_Curl'])('%s: uyluk pedde kalir, yalniz baldir doner', (id) => {
    const knee = (t: number): Vector3 => new Vector3(...joints.shinL!).applyMatrix4(solve(MOVES[id]!.pose(t), joints).bones.shinL!)
    for (const t of TIMES) expect(knee(t).distanceTo(knee(0))).toBeLessThan(0.005)
  })

  it.each(['Hammer_Curls', 'EZ-Bar_Curl'])('%s: dirsek govdenin yaninda kalir', (id) => {
    const elbow = (t: number): Vector3 => new Vector3(...joints.foreL!).applyMatrix4(solve(MOVES[id]!.pose(t), joints).bones.foreL!)
    for (const t of TIMES) expect(elbow(t).distanceTo(elbow(0))).toBeLessThan(0.05)
  })

  it('dongu basladigi durusta biter', () => {
    for (const move of Object.values({ ...MOVES, ...MORE_MOVES }).filter((m) => m.loop)) {
      const [a, b] = [solve(move.pose(0), joints), solve(move.pose(1), joints)]
      expect(gap(a.grips.L, b.grips.L)).toBeLessThan(1e-6)
      expect(b.bones.footL!.elements[13]).toBeCloseTo(a.bones.footL!.elements[13]!, 6)
    }
  })

  it('ayna: sol elin yaptigini sag el yapar', () => {
    const pose: Pose = MOVES.Dead_Bug!.pose(1)
    const [a, b] = [solve(pose, joints).grips, solve(flip(pose), joints).grips]
    expect(gap(b.R, [-a.L[0], a.L[1], a.L[2]])).toBeLessThan(0.01)
  })
})

describe('repAt', () => {
  it('baslar, sona varir, geri doner', () => {
    expect(repAt(0, {}).t).toBe(0)
    expect(repAt(1.7, {}).t).toBe(1)
    expect(repAt(4.3, {}).t).toBe(0)
  })
  it('kare kare atlamaz', () => {
    for (let s = 0; s < 9; s += 1 / 60) expect(Math.abs(repAt(s + 1 / 60, {}).t - repAt(s, {}).t)).toBeLessThan(0.03)
  })
  it('elle birakilan yerden devam eder, yan degismez', () => {
    for (const move of [{ alternate: true }, { loop: true }, { hold: true }]) for (const t of [0, 0.3, 0.5, 0.9]) {
      const clock = 5
      const next = repAt(clockAt(t, clock, move), move)
      expect(next.t).toBeCloseTo(t, 6)
      expect(next.mirrored).toBe(repAt(clock, move).mirrored)
    }
  })
  it('alternate her tekrarda yan degistirir', () => {
    expect([0, 4.6, 9.1].map((s) => repAt(s, { alternate: true }).mirrored)).toEqual([false, true, false])
  })
})
