import {
  Box3, type BufferGeometry, CanvasTexture, CylinderGeometry, DirectionalLight, ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  NeutralToneMapping, type Object3D, PerspectiveCamera, Plane, PlaneGeometry, PMREMGenerator, Quaternion, Scene, Shape, SphereGeometry, Vector3, WebGLRenderer,
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

import { Figure, type Model, nearestId } from './model'
import { type Outline, trace } from '../bodyCard'
import type { Zoom } from '../figureZoom'
import type { Prop, Tone } from './gear'
import type { Move } from './moves'
import { flip } from './pose'

const TONES: Record<Tone, { color: number; roughness: number; metalness: number }> = {
  pad: { color: 0x1b1d22, roughness: 0.5, metalness: 0 },
  grip: { color: 0x15171b, roughness: 0.85, metalness: 0 },
  steel: { color: 0x8d9299, roughness: 0.4, metalness: 0.7 },
  iron: { color: 0x3a404c, roughness: 0.5, metalness: 0.6 },
  rope: { color: 0x4b5563, roughness: 0.9, metalness: 0 },
}
const UP = new Vector3(0, 1, 0)
const FOV = 26
/** Kamera zeminin biraz altindan tepeye kadar cikar. */
const [LOWEST, HIGHEST] = [-12, 86]

export interface Orbit { around: number; above: number }
/** Eklem noktalari govdenin kalinligini saymaz (m). */
const MARGIN = 0.1
/** Parmak ince kasi tam tutturamaz: bu kadar pikselin icindeki kas da sayilir. */
const REACH = 14
/** Dis hat bu kadar piksele bir nokta okur (CSS pikseli). */
const TRACE = 4
/** Hale bulanik cizilir, kucuk goruntu yeter. */
const HALO_WIDTH = 160

const paint = (tone: Tone): MeshStandardMaterial => new MeshStandardMaterial(TONES[tone])
/** Duzlemde cizilen ped, kenari yuvarlatilmis; merkezi sifirda. */
function pad(outline: Shape, depth: number): BufferGeometry {
  const edge = depth * 0.4
  return new ExtrudeGeometry(outline, { depth: depth - 2 * edge, bevelThickness: edge, bevelSize: edge, bevelOffset: -edge, bevelSegments: 4, curveSegments: 12 }).center()
}
/** Beli dar sirt pedi. */
function backPad(w: number, h: number, d: number): BufferGeometry {
  const [x, y] = [w / 2, h / 2]
  const s = new Shape().moveTo(-x * 0.6, -y)
  s.lineTo(x * 0.6, -y).quadraticCurveTo(x, -y, x, -y * 0.7).bezierCurveTo(x, -y * 0.1, x * 0.72, 0, x * 0.72, y * 0.35)
  s.bezierCurveTo(x * 0.72, y * 0.6, x * 0.9, y * 0.7, x * 0.85, y * 0.85).quadraticCurveTo(x * 0.8, y, x * 0.5, y).lineTo(-x * 0.5, y)
  s.quadraticCurveTo(-x * 0.8, y, -x * 0.85, y * 0.85).bezierCurveTo(-x * 0.9, y * 0.7, -x * 0.72, y * 0.6, -x * 0.72, y * 0.35)
  s.bezierCurveTo(-x * 0.72, 0, -x, -y * 0.1, -x, -y * 0.7).quadraticCurveTo(-x, -y, -x * 0.6, -y)
  return pad(s, d)
}
/** Onu dar sele; genis yani arkada. */
function saddle(w: number, h: number, d: number): BufferGeometry {
  const [x, z] = [w / 2, d / 2]
  const s = new Shape().moveTo(-x * 0.6, z)
  s.lineTo(x * 0.6, z).quadraticCurveTo(x, z, x, z * 0.5).bezierCurveTo(x, -z * 0.2, x * 0.5, -z * 0.3, x * 0.42, -z * 0.7)
  s.quadraticCurveTo(x * 0.36, -z, 0, -z).quadraticCurveTo(-x * 0.36, -z, -x * 0.42, -z * 0.7).bezierCurveTo(-x * 0.5, -z * 0.3, -x, -z * 0.2, -x, z * 0.5).quadraticCurveTo(-x, z, -x * 0.6, z)
  return pad(s, h).rotateX(-Math.PI / 2)
}

/** Leg press'in ustu kemerli ayak pedi. */
function footPlate(w: number, h: number, d: number): BufferGeometry {
  const [x, y] = [w / 2, h / 2]
  return pad(new Shape().moveTo(-x, -y).lineTo(x, -y).lineTo(x, y * 0.5).quadraticCurveTo(x * 0.6, y, 0, y).quadraticCurveTo(-x * 0.6, y, -x, y * 0.5).lineTo(-x, -y), d)
}

/** Kenari eriyen zemin; figur bosluk ortasinda durmaz. */
function floor(size: number): Mesh {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const p = c.getContext('2d')!
  const fade = p.createRadialGradient(128, 128, 0, 128, 128, 128)
  for (const [at, alpha] of [[0, 0.5], [0.45, 0.32], [1, 0]] as const) fade.addColorStop(at, `rgba(96,112,140,${alpha})`)
  p.fillStyle = fade
  p.fillRect(0, 0, 256, 256)
  const mesh = new Mesh(new PlaneGeometry(size, size), new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, depthWrite: false }))
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = -0.005
  return mesh
}

const STACK = 14
/** Agirlik kulesi: iki gumus direk, kemerli siyah baslik, ortada pimli agirliklar. */
function buildTower(label?: string): Group {
  const g = new Group()
  const add = (geometry: BufferGeometry, material: MeshStandardMaterial | MeshBasicMaterial, x: number, y: number, z: number, parent: Group = g): Mesh => {
    const mesh = new Mesh(geometry, material)
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }
  const [steel, dark] = [paint('steel'), paint('iron')]
  const shell = new MeshStandardMaterial({ color: 0x4a4f57, roughness: 0.35, metalness: 0.7 })
  for (const s of [-1, 1]) {
    add(new CylinderGeometry(0.042, 0.042, 1.5, 20), steel, s * 0.27, 0.75, 0)
    add(new SphereGeometry(0.042, 20, 10), steel, s * 0.27, 1.5, 0)
    add(new RoundedBoxGeometry(0.155, 1.16, 0.05, 2, 0.01), shell, s * 0.158, 0.6, 0.1)
    add(new CylinderGeometry(0.008, 0.008, 1.2, 8), steel, s * 0.045, 0.6, 0.075)
  }
  add(new RoundedBoxGeometry(0.47, 1.18, 0.05, 2, 0.01), shell, 0, 0.6, -0.12)
  add(new RoundedBoxGeometry(0.47, 0.06, 0.28, 2, 0.02), dark, 0, 0.03, 0)
  const arch = new Shape().moveTo(-0.235, 0).lineTo(0.235, 0).lineTo(0.235, 0.32).quadraticCurveTo(0, 0.46, -0.235, 0.32).lineTo(-0.235, 0)
  add(new ExtrudeGeometry(arch, { depth: 0.24, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2, curveSegments: 20 }), dark, 0, 1.17, -0.12)
  if (label) {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const p = c.getContext('2d')!
    p.fillStyle = '#f2f0ec'
    p.fillRect(0, 0, 128, 128)
    p.fillStyle = '#c2185b'
    p.font = 'bold 84px sans-serif'
    p.textAlign = 'center'
    p.textBaseline = 'middle'
    p.fillText(label, 64, 70)
    add(new PlaneGeometry(0.12, 0.12), new MeshBasicMaterial({ map: new CanvasTexture(c) }), 0, 1.38, 0.132)
  }
  const lifted = new Group()
  lifted.name = 'lift'
  g.add(lifted)
  const plate = new RoundedBoxGeometry(0.13, 0.034, 0.12, 1, 0.004)
  for (let i = 0; i < STACK; i++) add(plate, dark, 0, 0.09 + i * 0.038, 0.06, i < STACK / 2 ? g : lifted)
  add(new CylinderGeometry(0.008, 0.008, 0.07, 10), new MeshStandardMaterial({ color: 0xd8262c, roughness: 0.4 }), 0, 0.09 + (STACK / 2) * 0.038, 0.14, lifted).rotation.x = Math.PI / 2
  add(new CylinderGeometry(0.004, 0.004, 1, 8), paint('rope'), 0, 1.1, 0.06, lifted)
  return g
}

/** Bir hareketin sahnesi: figur, aletler, isik, kamera. Zamani ve aciyi cagiran verir. */
export class Stage {
  readonly figure: Figure
  private readonly scene = new Scene()
  private readonly camera = new PerspectiveCamera(FOV, 1, 0.1, 30)
  private readonly renderer: WebGLRenderer
  private readonly lights = new Group()
  private readonly props: Object3D[] = []
  private tracing: CanvasRenderingContext2D | null = null
  /** Kadraja girmesi gereken noktalar. */
  private readonly points: Vector3[] = []

  constructor(canvas: HTMLCanvasElement, private readonly model: Model, private readonly move: Move) {
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true })
    this.renderer.toneMapping = NeutralToneMapping
    this.renderer.toneMappingExposure = 1.1
    // Yerde yatanin sacinin zeminin altinda kalan kismi gorunmez.
    this.renderer.clippingPlanes = [new Plane(UP, 0.02)]
    const room = new PMREMGenerator(this.renderer)
    this.scene.environment = room.fromScene(new RoomEnvironment(), 0.04).texture
    room.dispose()
    // Duran figur buyuk: ana isik yandan ve ustten gelir, kaslar golgesiyle ayrilir.
    const main = move.model === 'body' ? [0xfff2e4, 2.3, -2.6, 3.2, 1.7] as const : [0xfff2e4, 2.6, -1.6, 2.6, 3] as const
    this.scene.environmentIntensity = move.model === 'body' ? 0.4 : 0.55
    for (const [color, power, x, y, z] of [main, [0xbfdcff, 3.4, -2.6, 1.6, -2.4], [0xbfdcff, 3.4, 2.6, 1.6, -2.4]] as const) {
      const light = new DirectionalLight(color, power)
      light.position.set(x, y, z)
      this.lights.add(light)
    }
    this.scene.add(this.lights)
    this.figure = new Figure(model)
    if (move.zone) this.figure.setZone(...move.zone)
    // Ayakta duran figurun zemini kucuk: kartin kenarinda kesilmesin.
    this.scene.add(this.figure.mesh, floor(move.model === 'body' ? 1 : 3))
    this.frame()
  }

  /** Kadraj: iki uctaki durus da aletleriyle sigar. */
  private frame(): void {
    const props: Prop[] = []
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const pose = this.move.pose(t)
      const grips = this.figure.pose(pose)
      this.points.push(...this.figure.places())
      props.push(...(this.move.props?.(t, grips) ?? []))
      if (this.move.alternate) {
        this.figure.pose(flip(pose))
        this.points.push(...this.figure.places())
      }
    }
    // Aletin figure yakin kismi sigar; kule ve direk kenardan tasabilir.
    const near = new Box3().setFromPoints(this.points).expandByScalar(0.16)
    for (const p of props) {
      if (p.kind === 'tower' || p.tone === 'rope') continue
      for (const at of p.kind === 'rod' ? [p.from, p.to] : [p.at]) this.points.push(new Vector3(...at).clamp(near.min, near.max))
    }
  }

  private place(props: Prop[]): void {
    props.forEach((p, i) => {
      const mesh = (this.props[i] ??= this.build(p))
      if (p.kind !== 'rod') {
        mesh.position.set(...p.at)
        if (p.kind === 'ball') mesh.scale.setScalar(p.r)
        else if (p.kind === 'tower') {
          mesh.rotation.y = (p.turn * Math.PI) / 180
          mesh.getObjectByName('lift')!.position.y = 0.05 + 0.34 * p.lift
        } else mesh.rotation.x = ((p.tilt ?? 0) * Math.PI) / 180
        return
      }
      const a = new Vector3(...p.from)
      const line = new Vector3(...p.to).sub(a)
      mesh.scale.set(p.r, line.length(), p.r)
      mesh.position.copy(a).addScaledVector(line, 0.5)
      mesh.quaternion.copy(new Quaternion().setFromUnitVectors(UP, line.normalize()))
    })
  }

  private build(p: Prop): Object3D {
    const mesh = p.kind === 'tower' ? buildTower(p.label) : new Mesh(
      p.kind === 'rod' ? new CylinderGeometry(1, 1, 1, 24)
        : p.kind === 'ball' ? new SphereGeometry(1, 20, 12)
          : p.kind === 'back' ? backPad(...p.size)
            : p.kind === 'saddle' ? saddle(...p.size)
            : p.kind === 'plate' ? footPlate(...p.size)
              : new RoundedBoxGeometry(...p.size, 3, Math.min(...p.size) * (p.tone === 'pad' ? 0.42 : 0.2)),
      paint(p.tone),
    )
    this.scene.add(mesh)
    return mesh
  }

  /** Yalniz figur, baska boyayla (`Figure.pass`). Isiklar durur: sayilari degisirse boya yeniden derlenir. */
  private only(pass: 1 | 2): void {
    const others = this.scene.children.filter((o) => o !== this.figure.mesh && o !== this.lights && o.visible)
    for (const o of others) o.visible = false
    this.figure.pass.value = pass
    this.renderer.render(this.scene, this.camera)
    this.figure.pass.value = 0
    for (const o of others) o.visible = true
  }

  /** Son cizilen karede o noktadaki kas (CSS pikseli); kas yoksa null. */
  pick(x: number, y: number): string | null {
    const canvas = this.renderer.domElement
    const ratio = this.renderer.getPixelRatio()
    const size = 2 * Math.round(REACH * ratio) + 1
    const pixels = new Uint8Array(size * size * 4)
    const gl = this.renderer.getContext()
    this.only(2)
    gl.readPixels(Math.round(x * ratio) - (size >> 1), canvas.height - Math.round(y * ratio) - (size >> 1), size, size, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
    this.renderer.render(this.scene, this.camera)
    return this.model.head.muscles[nearestId(pixels, size) - 1] ?? null
  }

  /** Figurun dis hatti; figur `render`da cizilmeden hemen once cagrilir, cizimi o siler. */
  private outline(width: number, height: number): Outline {
    const small = (this.tracing ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })!)
    small.canvas.width = Math.ceil(width / TRACE)
    small.canvas.height = Math.ceil(height / TRACE)
    this.only(2)
    small.drawImage(this.renderer.domElement, 0, 0, width / TRACE, height / TRACE)
    return trace(small.getImageData(0, 0, small.canvas.width, small.canvas.height).data, small.canvas.width, TRACE)
  }

  /** `orbit`: kameranin parmakla eklenen donusu ve yuksekligi (derece). `halo` verilirse yanan kaslar oraya duz renkle de cizilir. `traced` istenirse dis hatti alir. */
  render(t: number, mirrored: boolean, orbit: Orbit, zoom: Zoom, width: number, height: number, halo: HTMLCanvasElement | null = null, traced?: (outline: Outline) => void): void {
    const pose = this.move.pose(t)
    const grips = this.figure.pose(mirrored ? flip(pose) : pose)
    if (this.move.props) this.place(this.move.props(t, grips))
    const around = ((this.move.view[0] + orbit.around) * Math.PI) / 180
    const above = ((this.move.view[1] + orbit.above) * Math.PI) / 180
    const aspect = width / height
    const toCamera = new Vector3(Math.sin(around) * Math.cos(above), Math.sin(above), Math.cos(around) * Math.cos(above))
    const right = new Vector3(Math.cos(around), 0, -Math.sin(around))
    const upward = new Vector3().crossVectors(toCamera, right)
    const span = (axis: Vector3): [middle: number, half: number] => {
      const along = this.points.map((p) => p.dot(axis))
      const [low, high] = [Math.min(...along), Math.max(...along)]
      return [(low + high) / 2, (high - low) / 2 + MARGIN]
    }
    const [[x, wide], [y, tall], [z, deep]] = [span(right), span(upward), span(toCamera)]
    const half = Math.tan((FOV * Math.PI) / 360)
    const far = Math.max(tall / half, wide / half / aspect) + deep * 0.6
    const center = right.multiplyScalar(x).addScaledVector(upward, y).addScaledVector(toCamera, z)
    this.camera.aspect = aspect
    this.camera.position.copy(center).addScaledVector(toCamera, far)
    this.camera.lookAt(center)
    this.camera.zoom = zoom.scale
    this.camera.setViewOffset(width, height, 0, -zoom.y, width, height)
    this.camera.updateProjectionMatrix()
    this.lights.rotation.y = around
    const ratio = Math.min(2, window.devicePixelRatio)
    const canvas = this.renderer.domElement
    if (canvas.width !== Math.floor(width * ratio) || canvas.height !== Math.floor(height * ratio)) {
      this.renderer.setPixelRatio(ratio)
      this.renderer.setSize(width, height, false)
    }
    if (halo) {
      halo.width = HALO_WIDTH
      halo.height = Math.round((HALO_WIDTH * height) / width)
      this.only(1)
      halo.getContext('2d')!.drawImage(canvas, 0, 0, halo.width, halo.height)
    }
    traced?.(this.outline(width, height))
    this.renderer.render(this.scene, this.camera)
  }

  /** Sinirin otesinde biriken surukleme, geri donuste bos kalmasin. */
  clamp({ around, above }: Orbit): Orbit {
    const own = this.move.view[1]
    return { around, above: Math.min(HIGHEST - own, Math.max(LOWEST - own, above)) }
  }

  dispose(): void {
    this.scene.traverse((o) => {
      if (!(o instanceof Mesh) || o === this.figure.mesh) return
      const { geometry, material } = o as Mesh<BufferGeometry, MeshStandardMaterial>
      geometry.dispose()
      material.map?.dispose()
      material.dispose()
    })
    this.scene.environment?.dispose()
    this.renderer.dispose()
    // Tarayici ayni anda sinirli sayida WebGL baglami tutar.
    this.renderer.forceContextLoss()
  }
}
