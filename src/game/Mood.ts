import { Color, DirectionalLight, HemisphereLight, PCFShadowMap, Vector3 } from 'three'
import type { Scene, WebGLRenderer } from 'three'
import type { Mood as Id } from '../world/Terrain'

interface Mood { sun: number; power: number; from: [number, number, number]; sky: number; earth: number; fill: number; back: number; leaves: number; glow: number; haze: string }
/** The four kinds of light. `from` is where the sun is; `haze` tints the edges of the picture (style.css). */
const MOODS: Record<Id, Mood> = {
  noon: { sun: 0xfff0d2, power: 3.4, from: [-0.62, 0.95, -0.4], sky: 0xcfd6e8, earth: 0x9a7a5a, fill: 1.45, back: 0xe7c48a, leaves: 0, glow: 0, haze: '#e8b26a' },
  dusk: { sun: 0xffb27a, power: 3, from: [-0.95, 0.5, -0.3], sky: 0xc69ab4, earth: 0x7a5a64, fill: 1.3, back: 0xd98a62, leaves: 0, glow: 0, haze: '#d4684a' },
  canyon: { sun: 0xf4ead8, power: 3.2, from: [0.4, 1.2, -0.5], sky: 0xa9c0d0, earth: 0x8a6048, fill: 1.4, back: 0xc79068, leaves: 0, glow: 0, haze: '#b9693f' },
  night: { sun: 0x7f9fe0, power: 1.15, from: [-0.5, 1.1, -0.5], sky: 0x5a72a8, earth: 0x2f3458, fill: 1.35, back: 0x16243a, leaves: 0, glow: 1, haze: '#0a1330' },
  christmas: { sun: 0xfff0e0, power: 2.6, from: [0.66, 0.95, -0.42], sky: 0xc9d6f5, earth: 0x8c93b8, fill: 1.7, back: 0xc9d2ea, leaves: 0, glow: 0.6, haze: '#3a4f8c' },
}

export class Light {
  private sun = new DirectionalLight()
  private sky = new HemisphereLight()
  private from = new Vector3()
  private scene: Scene
  current: Mood = MOODS.noon
  constructor(scene: Scene, renderer: WebGLRenderer) {
    this.scene = scene
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap
    this.sun.castShadow = true; this.sun.shadow.mapSize.setScalar(2048)
    this.sun.shadow.normalBias = 0.05; this.sun.shadow.bias = -0.0004; this.sun.shadow.radius = 1
    this.sun.shadow.camera.near = 1; this.sun.shadow.camera.far = 170
    scene.add(this.sun, this.sun.target, this.sky)
  }
  set(id: Id) {
    const m = this.current = MOODS[id]
    this.sun.color.set(m.sun); this.sun.intensity = m.power; this.from.set(...m.from).normalize()
    this.sky.color.set(m.sky); this.sky.groundColor.set(m.earth); this.sky.intensity = m.fill
    this.scene.background = new Color(m.back)
    document.documentElement.style.setProperty('--haze', m.haze); document.body.dataset.mood = id
    return m
  }
  /** Keeps the shadows sharp by covering only what can be seen. Moves in whole texels so edges don't crawl. */
  follow(focus: Vector3, reach: number) {
    const c = this.sun.shadow.camera, size = Math.ceil(reach / 4) * 4, texel = size * 2 / 2048
    if (c.right !== size) { c.right = c.top = size; c.left = c.bottom = -size; c.updateProjectionMatrix() }
    this.sun.target.position.set(Math.round(focus.x / texel) * texel, 0, Math.round(focus.z / texel) * texel)
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.from, 85)
  }
}
