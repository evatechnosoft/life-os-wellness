import {
  Bone, BufferAttribute, BufferGeometry, type Color, DataTexture, FloatType, Matrix4, MeshStandardMaterial, RGBAFormat, Skeleton, SkinnedMesh, Vector2, Vector3, Vector4,
} from 'three'

import bodyWomanUrl from '../../assets/figure/body-woman.bin?url'
import bodyUrl from '../../assets/figure/body.bin?url'
import figureWomanUrl from '../../assets/figure/figure-woman.bin?url'
import figureUrl from '../../assets/figure/figure.bin?url'
import { EDGE } from '../muscleFrame'
import type { FigureBody } from '../muscleLook'
import { type Grips, type Pose, solve, type V3 } from './pose'

/** `export_rig.py` / `export_body.py` cikisinin basligi. `bones` bossa model durur, bukulmez. */
interface Head {
  verts: number
  tris: number
  min: V3
  max: V3
  bones: string[]
  muscles: string[]
  joints: Record<string, V3>
  /** Her kas parcasi (sol taraf): liflerinin yoneldigi nokta, ona olagan uzaklik, kasin ince yonu (yassi kasta boyu 1'e yakin). */
  fibres: [number, number, number, number, number, number, number][]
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
  const normal = take(Int8Array, 1, n * 4)
  geometry.setAttribute('normal', new BufferAttribute(normal, 4, true))
  const look = take(Uint8Array, 1, n * 8)
  const paint = new Uint8Array(n * 4)
  const kind = new Uint8Array(n * 4)
  // Sinirdaki noktanin ikinci kasi ve onun payi (0..0,5): renkler birbirine yumusak gecer. Ucuncu bayt: `fibres` sirasi (0 = lif yok).
  const mix = new Uint8Array(n * 4)
  for (let i = 0; i < n; i++) {
    paint.set(look.subarray(i * 8, i * 8 + 4), i * 4)
    kind.set(look.subarray(i * 8 + 4, i * 8 + 6), i * 4)
    mix.set(look.subarray(i * 8 + 6, i * 8 + 8), i * 4)
    mix[i * 4 + 2] = normal[i * 4 + 3]!
  }
  markCores(kind, position, n)
  geometry.setAttribute('aPaint', new BufferAttribute(paint, 4, true))
  geometry.setAttribute('aKind', new BufferAttribute(kind, 4, true))
  geometry.setAttribute('aMix', new BufferAttribute(mix, 4, true))
  const still = head.bones.length === 0
  geometry.setAttribute('skinIndex', new BufferAttribute(still ? new Uint8Array(n * 4) : take(Uint8Array, 1, n * 4), 4))
  geometry.setAttribute('skinWeight', new BufferAttribute(still ? new Uint8Array(n * 4).map((_, i) => (i % 4 === 0 ? 255 : 0)) : take(Uint8Array, 1, n * 4), 4, true))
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

/** `figure` hareket eder; `body` Bugun'de duran figur: kaslari tek puruzsuz yuzey, kemigi yok. */
export type ModelName = 'figure' | 'body'
const URLS: Record<FigureBody, Record<ModelName, string>> = {
  man: { figure: figureUrl, body: bodyUrl },
  woman: { figure: figureWomanUrl, body: bodyWomanUrl },
}
const loading = new Map<string, Promise<Model>>()
export function loadModel(name: ModelName, body: FigureBody): Promise<Model> {
  const url = URLS[body][name]
  const model = loading.get(url) ?? fetch(url).then(async (r) => {
    if (!r.ok) throw new Error(`figure ${r.status}`)
    return parseModel(await r.arrayBuffer())
  })
  loading.set(url, model)
  // Inmeyen model bir sonraki acilista yeniden denensin.
  model.catch(() => loading.delete(url))
  return model
}

const MAX_MUSCLES = 24
/** Dokunma cizimindeki kas numaralarinin arasi: kenarda karisan renk baska kas sanilmaz. */
const ID_STEP = 10

/** Kare bir okumada ortaya en yakin kasin numarasi; hic kas yoksa 0. */
export function nearestId(rgba: Uint8Array, size: number): number {
  const middle = (size - 1) / 2
  let best = 0
  let near = middle * middle + 1
  for (let i = 0; i < size * size; i++) {
    const id = rgba[i * 4]! / ID_STEP
    const d = (i % size - middle) ** 2 + (Math.floor(i / size) - middle) ** 2
    if (id > 0 && Number.isInteger(id) && d < near) { best = id; near = d }
  }
  return best
}

/**
 * Kas lifleri: gurultu yalniz lifin enine degisir, boyunca neredeyse sabittir; cizgiler bundan cikar.
 * Uzaktan bakinca piksele sigmayan ince lifler soner, yerini kalin demetler alir. Iki kasin arasindaki ucgende koordinat sicrar, orada da soner.
 */
const FIBRES = `
  float hash(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float noise(vec3 p) {
    vec3 i = floor(p); vec3 f = p - i; f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
  }
  /** x: -1 oluk, +1 sirt. y: gorunme payi. */
  vec2 fibres() {
    float pixel = length(fwidth(vRest));
    float jump = length(fwidth(vFibre)) / max(pixel, 1e-6);
    float keep = vStriped * (1.0 - smoothstep(1.6, 3.0, jump));
    if (keep < 0.01) return vec2(0.0);
    // Figur kucukken 5 mm'lik demetlerin yerini 12 mm'likler alir.
    float small = smoothstep(0.35, 0.9, pixel * 190.0);
    float bundle = (mix(noise(vFibre * 190.0), noise(vFibre * 85.0), small) * 2.0 - 1.0) * (1.0 - smoothstep(0.5, 1.1, pixel * 85.0));
    float fine = (noise(vFibre * 620.0 + 7.0) * 2.0 - 1.0) * (1.0 - smoothstep(0.35, 0.9, pixel * 620.0));
    return vec2(0.65 * bundle + 0.35 * fine, keep);
  }`

export class Figure {
  readonly mesh: SkinnedMesh
  private readonly fibres: DataTexture
  private readonly look = { value: new Vector2(1, 0) }
  /** Yalniz ustu (+1) ya da alti (-1) yanan kasin numarasi ve yonu. */
  private readonly zone = { value: new Vector2(-1, 0) }
  /** 0 normal, 1 yalniz yanan kaslarin duz rengi (hale), 2 kas numarasi (dokunma). */
  readonly pass = { value: 0 }
  private readonly tints = Array.from({ length: MAX_MUSCLES }, () => new Vector4(0, 0, 0, 0))

  constructor(private readonly model: Model) {
    const material = new MeshStandardMaterial({ metalness: 0.45 })
    const uTint = { value: this.tints }
    const rows = model.head.fibres.flatMap((f) => [...f, 0])
    this.fibres = new DataTexture(new Float32Array(rows), 2, model.head.fibres.length, RGBAFormat, FloatType)
    this.fibres.needsUpdate = true
    const uFibre = { value: this.fibres }
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uTint = uTint
      shader.uniforms.uFibre = uFibre
      shader.uniforms.uLook = this.look
      shader.uniforms.uZone = this.zone
      shader.uniforms.uPass = this.pass
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
          attribute vec4 aPaint; attribute vec4 aKind; attribute vec4 aMix; uniform vec4 uTint[${MAX_MUSCLES}]; uniform highp sampler2D uFibre; uniform vec2 uZone;
          varying vec3 vRest; varying vec3 vFibre; varying float vStriped;
          varying vec4 vPaint; varying vec4 vTint; varying float vGloss; varying float vCore; flat varying float vMuscle;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vPaint = aPaint; vGloss = aKind.x; vCore = aKind.z; vMuscle = floor(aKind.y * 255.0 + 0.5); vTint = uTint[int(aKind.y * 255.0 + 0.5)];
          int row = int(aMix.z * 255.0 + 0.5);
          vStriped = row > 0 ? 1.0 : 0.0; vRest = position; vFibre = vec3(0.0);
          if (row > 0) {
            vec4 to = texelFetch(uFibre, ivec2(0, row - 1), 0);
            vec3 flat_ = texelFetch(uFibre, ivec2(1, row - 1), 0).xyz;
            vec3 away = vec3(abs(position.x), position.yz) - to.xyz;
            away -= flat_ * dot(away, flat_);
            float far = length(away);
            vFibre = away / max(far, 0.001) * mix(to.w, far, 0.07);
          }
          if (aMix.y > 0.0) {
            vec4 other = uTint[int(aMix.x * 255.0 + 0.5)];
            float a = mix(vTint.a, other.a, aMix.y);
            vTint = vec4(mix(vTint.rgb * vTint.a, other.rgb * other.a, aMix.y) / max(a, 0.001), a);
          }
          if (abs(aKind.y * 255.0 - uZone.x) < 0.5) {
            float part = smoothstep(0.35, 0.65, uZone.y > 0.0 ? aKind.w : 1.0 - aKind.w);
            vCore = part; vTint.a *= mix(0.1, 1.0, part);
          }`)
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec4 vPaint; varying vec4 vTint; varying float vGloss; varying float vCore; flat varying float vMuscle; uniform vec2 uLook; uniform float uPass;
          varying vec3 vRest; varying vec3 vFibre; varying float vStriped;
          ${FIBRES}`)
        .replace('#include <color_fragment>', `
          vec2 fibre = uPass > 0.5 ? vec2(0.0) : fibres();
          float shade = vPaint.a * vPaint.a;
          float lit = smoothstep(0.0, 0.25, vTint.a);
          float amount = vTint.a * mix(${EDGE}, 1.0, vCore);
          vec3 tone = amount < 0.5 ? 0.72 * mix(vTint.rgb, vec3(1.0), 0.1 * (1.0 - 2.0 * amount)) : vTint.rgb * mix(0.72, 0.26, 2.0 * amount - 1.0);
          float own = lit * uLook.x;
          diffuseColor.rgb = mix(vPaint.rgb * vPaint.rgb * 1.5, tone, own) * mix(0.12, 1.0, max(shade, uLook.y * (1.0 - lit))) * (1.0 + 0.7 * fibre.y * min(fibre.x, 0.35));
          float rim = 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition)));
          diffuseColor.a = mix(1.0, max(own, 0.2 + 0.8 * rim * rim), uLook.y);`)
        .replace('#include <normal_fragment_maps>', `
          vec3 sx = dFdx(vViewPosition); vec3 sy = dFdy(vViewPosition);
          vec3 rx = cross(sy, normal); vec3 ry = cross(normal, sx);
          float area = dot(sx, rx);
          normal = normalize(abs(area) * normal + sign(area) * 0.0008 * fibre.y * (dFdx(fibre.x) * rx + dFdy(fibre.x) * ry));`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = max(1.0 - vGloss * 0.95, mix(0.42, 0.3, uLook.y * (1.0 - lit)));')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * (1.0 - lit);')
        .replace('#include <dithering_fragment>', `
          if (uPass > 1.5) gl_FragColor = vec4(vec3(vMuscle * ${ID_STEP}.0 / 255.0), 1.0);
          else if (uPass > 0.5) gl_FragColor = vec4(sqrt(vTint.rgb) * lit, 1.0);`)
    }
    this.mesh = new SkinnedMesh(model.geometry, material)
    this.mesh.frustumCulled = false
    const bones = (model.head.bones.length > 0 ? model.head.bones : ['still']).map(() => {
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
    const { min, max, bones } = this.model.head
    if (bones.length === 0) return [min, max].map((v) => new Vector3(...v))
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

  /** Butun kaslari sondurur. */
  clear(): void {
    for (const t of this.tints) t.set(0, 0, 0, 0)
  }

  tint(muscle: string, color: Color, amount: number): void {
    const i = this.model.head.muscles.indexOf(muscle)
    if (i >= 0) this.tints[i + 1]!.set(color.r, color.g, color.b, amount)
  }
}
