import {
  Bone, BufferAttribute, BufferGeometry, type Color, Matrix4, MeshStandardMaterial, Skeleton, SkinnedMesh, Vector3, Vector4,
} from 'three'

import url from '../../assets/figure/figure.bin?url'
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
  geometry.setAttribute('aPaint', new BufferAttribute(paint, 4, true))
  geometry.setAttribute('aKind', new BufferAttribute(kind, 4, true))
  geometry.setAttribute('skinIndex', new BufferAttribute(take(Uint8Array, 1, n * 4), 4))
  geometry.setAttribute('skinWeight', new BufferAttribute(take(Uint8Array, 1, n * 4), 4, true))
  geometry.setIndex(new BufferAttribute(n > 65535 ? take(Uint32Array, 4, head.tris * 3) : take(Uint16Array, 2, head.tris * 3), 1))
  return { geometry, head }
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
  private readonly tints = Array.from({ length: MAX_MUSCLES }, () => new Vector4(0, 0, 0, 0))

  constructor(private readonly model: Model) {
    const material = new MeshStandardMaterial({ metalness: 0.45 })
    const uTint = { value: this.tints }
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uTint = uTint
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
          attribute vec4 aPaint; attribute vec4 aKind; uniform vec4 uTint[${MAX_MUSCLES}];
          varying vec4 vPaint; varying vec4 vTint; varying float vGloss; varying vec3 vRest;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vPaint = aPaint; vGloss = aKind.x; vTint = uTint[int(aKind.y * 255.0 + 0.5)]; vRest = position;`)
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec4 vPaint; varying vec4 vTint; varying float vGloss; varying vec3 vRest;`)
        .replace('#include <color_fragment>', `
          float shade = vPaint.a * vPaint.a;
          float lit = smoothstep(0.0, 0.25, vTint.a);
          vec3 glow = vTint.rgb * (0.25 + 0.75 * vTint.a);
          diffuseColor.rgb = mix(vPaint.rgb * vPaint.rgb * 1.9, glow * 0.8, lit) * mix(0.3, 1.0, shade);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(1.0 - vGloss * 0.95, 0.55, lit);')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * (1.0 - lit);')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += glow * lit * 0.35 * shade;')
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

  tint(muscle: string, color: Color, amount: number): void {
    const i = this.model.head.muscles.indexOf(muscle)
    if (i >= 0) this.tints[i + 1]!.set(color.r, color.g, color.b, amount)
  }
}
