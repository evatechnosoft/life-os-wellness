import {
  Bone, BufferAttribute, BufferGeometry, type Color, Matrix4, MeshStandardMaterial, Skeleton, SkinnedMesh, Vector2, Vector3, Vector4,
} from 'three'

import url from '../../assets/figure/figure.bin?url'
import { EDGE } from '../muscleFrame'
import { type Grips, type Pose, solve, type V3 } from './pose'

/** `export_rig.py` cikisinin basligi. */
interface Head {
  verts: number
  tris: number
  min: V3
  max: V3
  bones: string[]
  muscles: string[]
  joints: Record<string, V3>
}

export interface Model { geometry: BufferGeometry; head: Head }

/** Dosya: baslik boyu, JSON baslik, sonra sirayla yer, yuz yonu, renk + golge, parlaklik + kas no, kemikler, agirliklar, ucgenler. */
export function parseModel(buffer: ArrayBuffer): Model {
  const size = new DataView(buffer).getUint32(0, true)
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size))) as Head
  const n = head.verts
  let at = 4 + size
  const take = <T>(make: new (b: ArrayBuffer, o: number, l: number) => T, bytes: number, count: number): T => {
    const out = new make(buffer, at, count)
    at += bytes * count
    return out
  }
  const packed = take(Uint16Array, 2, n * 4)
  const position = new Float32Array(n * 3)
  for (let i = 0; i < n * 3; i++) {
    const k = i % 3
    position[i] = head.min[k]! + (packed[Math.floor(i / 3) * 4 + k]! / 65535) * (head.max[k]! - head.min[k]!)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(position, 3))
  geometry.setAttribute('normal', new BufferAttribute(take(Int8Array, 1, n * 4), 4, true))
  const look = take(Uint8Array, 1, n * 8)
  const paint = new Uint8Array(n * 4)
  const kind = new Uint8Array(n * 4)
  for (let i = 0; i < n; i++) { paint.set(look.subarray(i * 8, i * 8 + 4), i * 4); kind.set(look.subarray(i * 8 + 4, i * 8 + 8), i * 4) }
  markCores(kind, position, n)
  geometry.setAttribute('aPaint', new BufferAttribute(paint, 4, true))
  geometry.setAttribute('aKind', new BufferAttribute(kind, 4, true))
  geometry.setAttribute('skinIndex', new BufferAttribute(take(Uint8Array, 1, n * 4), 4))
  geometry.setAttribute('skinWeight', new BufferAttribute(take(Uint8Array, 1, n * 4), 4, true))
  geometry.setIndex(new BufferAttribute(n > 65535 ? take(Uint32Array, 4, head.tris * 3) : take(Uint16Array, 2, head.tris * 3), 1))
  return { geometry, head }
}

/** `kind`in bos iki baytina: noktanin kasinin ortasina yakinligi ve kas icindeki yuksekligi (0 alt, 255 ust). Sag ve sol kas ayri sayilir. */
function markCores(kind: Uint8Array, position: Float32Array, n: number): void {
  const group = (i: number): number => kind[i * 4 + 1]! * 2 + (position[i * 3]! < 0 ? 1 : 0)
  const sums = new Float64Array(512 * 7)
  for (let i = 0; i < n; i++) {
    const g = group(i) * 7
    sums[g]!++
    for (let k = 0; k < 3; k++) { const v = position[i * 3 + k]!; sums[g + 1 + k]! += v; sums[g + 4 + k]! += v * v }
  }
  for (let i = 0; i < n; i++) {
    const g = group(i) * 7
    const height = sums[g + 2]! / sums[g]!
    const spread = Math.sqrt(Math.max(1e-6, sums[g + 5]! / sums[g]! - height ** 2))
    kind[i * 4 + 3] = 127.5 + 127.5 * Math.max(-1, Math.min(1, (position[i * 3 + 1]! - height) / (2 * spread)))
    let away = 0
    for (let k = 0; k < 3; k++) {
      const middle = sums[g + 1 + k]! / sums[g]!
      away += (position[i * 3 + k]! - middle) ** 2 / Math.max(1e-6, sums[g + 4 + k]! / sums[g]! - middle ** 2)
    }
    kind[i * 4 + 2] = 255 * Math.exp(-away / 6)
  }
}

let loading: Promise<Model> | null = null
export function loadModel(): Promise<Model> {
  loading ??= fetch(url).then(async (r) => {
    if (!r.ok) throw new Error(`figure ${r.status}`)
    return parseModel(await r.arrayBuffer())
  })
  // Inmeyen model bir sonraki acilista yeniden denensin.
  loading.catch(() => { loading = null })
  return loading
}

const MAX_MUSCLES = 24

export class Figure {
  readonly mesh: SkinnedMesh
  private readonly look = { value: new Vector2(1, 0) }
  /** Yalniz ustu (+1) ya da alti (-1) yanan kasin numarasi ve yonu. */
  private readonly zone = { value: new Vector2(-1, 0) }
  private readonly tints = Array.from({ length: MAX_MUSCLES }, () => new Vector4(0, 0, 0, 0))

  constructor(private readonly model: Model) {
    const material = new MeshStandardMaterial({ metalness: 0.45 })
    const uTint = { value: this.tints }
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uTint = uTint
      shader.uniforms.uLook = this.look
      shader.uniforms.uZone = this.zone
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
          attribute vec4 aPaint; attribute vec4 aKind; uniform vec4 uTint[${MAX_MUSCLES}]; uniform vec2 uZone;
          varying vec4 vPaint; varying vec4 vTint; varying float vGloss; varying float vCore;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vPaint = aPaint; vGloss = aKind.x; vCore = aKind.z; vTint = uTint[int(aKind.y * 255.0 + 0.5)];
          if (abs(aKind.y * 255.0 - uZone.x) < 0.5) {
            float part = smoothstep(0.35, 0.65, uZone.y > 0.0 ? aKind.w : 1.0 - aKind.w);
            vCore = part; vTint.a *= mix(0.1, 1.0, part);
          }`)
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec4 vPaint; varying vec4 vTint; varying float vGloss; varying float vCore; uniform vec2 uLook;`)
        .replace('#include <color_fragment>', `
          float shade = vPaint.a * vPaint.a;
          float lit = smoothstep(0.0, 0.25, vTint.a);
          float amount = vTint.a * mix(${EDGE}, 1.0, vCore);
          vec3 tone = amount < 0.5 ? 0.72 * mix(vTint.rgb, vec3(1.0), 0.1 * (1.0 - 2.0 * amount)) : vTint.rgb * mix(0.72, 0.26, 2.0 * amount - 1.0);
          float own = lit * uLook.x;
          diffuseColor.rgb = mix(vPaint.rgb * vPaint.rgb * 1.5, tone, own) * mix(0.12, 1.0, max(shade, uLook.y * (1.0 - lit)));
          float rim = 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition)));
          diffuseColor.a = mix(1.0, max(own, 0.2 + 0.8 * rim * rim), uLook.y);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = max(1.0 - vGloss * 0.95, mix(0.42, 0.3, uLook.y * (1.0 - lit)));')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * (1.0 - lit);')
    }
    this.mesh = new SkinnedMesh(model.geometry, material)
    this.mesh.frustumCulled = false
    const bones = model.head.bones.map(() => {
      const bone = new Bone()
      bone.matrixAutoUpdate = false
      return bone
    })
    this.mesh.add(...bones)
    // Durus matrisleri dinlenme yerini zaten cikarir, baglama matrisi birimdir.
    this.mesh.bind(new Skeleton(bones, bones.map(() => new Matrix4())), new Matrix4())
  }

  pose(pose: Pose): Grips {
    const { bones: solved, grips } = solve(pose, this.model.head.joints)
    this.model.head.bones.forEach((name, i) => {
      const bone = this.mesh.skeleton.bones[i]!
      bone.matrix.copy(solved[name]!)
      bone.matrixWorldNeedsUpdate = true
    })
    return grips
  }

  /** Eklemlerin son yerleri; kadraj bundan cikar. */
  places(): Vector3[] {
    const top = this.model.head.bones.indexOf('head')
    const crown = new Vector3(0, 1.74, 0).applyMatrix4(this.mesh.skeleton.bones[top]!.matrix)
    return [crown, ...this.model.head.bones.map((name, i) => {
      const at = this.model.head.joints[name.replace('H', '').replace('twist', 'fore').replace('hand', 'wrist').replace('fing2', 'finger2').replace(/^fing(?=[LR])/, 'knuckle')]!
      return new Vector3(...at).applyMatrix4(this.mesh.skeleton.bones[i]!.matrix)
    })]
  }

  /** Mat ya da cam govde, kas renginin opakligi. */
  setLook(opacity: number, glass: boolean): void {
    this.look.value.set(opacity, glass ? 1 : 0)
    const material = this.mesh.material as MeshStandardMaterial
    if (material.transparent !== glass) { material.transparent = glass; material.needsUpdate = true }
  }

  /** Kasin yalniz `upper` ya da `lower` yarisi tam yanar. */
  setZone(muscle: string, part: 'upper' | 'lower'): void {
    this.zone.value.set(this.model.head.muscles.indexOf(muscle) + 1, part === 'upper' ? 1 : -1)
  }

  tint(muscle: string, color: Color, amount: number): void {
    const i = this.model.head.muscles.indexOf(muscle)
    if (i >= 0) this.tints[i + 1]!.set(color.r, color.g, color.b, amount)
  }
}
