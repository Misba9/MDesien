import {
  BackSide, Box3, BufferAttribute, BufferGeometry, Color, CubeCamera, DirectionalLight, DoubleSide, FrontSide, Group, HalfFloatType,
  HemisphereLight, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  Plane, PlaneGeometry, PMREMGenerator, Ray, SphereGeometry, SRGBColorSpace, Texture, TextureLoader, Vector3, WebGLCubeRenderTarget,
  type Material, type Object3D, type Scene, type WebGLRenderer, type WebGLRenderTarget,
} from 'three'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { MeshBVH } from 'three-mesh-bvh'
import type { TourConfig, TourLightingMode, TourRoom } from '@/lib/virtual-tour/types'
import { lightUniforms, patchMaterial, type ProbeUniforms } from './materials'
import { LAMPS, QUALITY, type Lamp, type Quality } from './store'

type Progress = (fraction: number, stage: string) => void

const nextFrame = () => new Promise<void>((r) => setTimeout(r, 0))
const DECODERS = '/decoders/'

/**
 * Owns everything on the GPU for one property: model, lightmaps, sun, backdrop and
 * reflection probes. Created once per viewing and fully released by dispose().
 */
export class Property {
  readonly root = new Group()
  bvh!: MeshBVH
  private materials = new Map<string, MeshStandardMaterial>()
  private originals = new Map<string, { color: Color; roughness: number }>()
  private lightmapped: MeshStandardMaterial[] = []
  private details: { mesh: Mesh; center: Vector3 }[] = []
  private probes = new Map<string, { uniforms: ProbeUniforms; target: WebGLRenderTarget | null; intensity: number }>()
  private modeTextures = new Map<string, Texture>()
  private sun = new DirectionalLight(0xffffff, 0)
  private ambient = new HemisphereLight(0xffffff, 0xcfc4b4, 0)
  private backdrop = new Mesh(
    new SphereGeometry(180, 48, 24),
    new MeshBasicMaterial({ side: BackSide, depthWrite: false, fog: false }),
  )
  private disposed = false
  private ray = new Ray()
  private vertexLit: Mesh[] = []
  private mode: TourLightingMode | null = null
  private lamp: Lamp = 'warm'
  private caps: Mesh[] = []

  constructor(
    private gl: WebGLRenderer,
    private scene: Scene,
    private config: TourConfig,
  ) {}

  /* ---------------------------------------------------------------- load */
  async load(quality: Quality, mode: string, onProgress: Progress, signal: AbortSignal) {
    const { config, gl } = this
    onProgress(0.02, 'Loading the model')
    const draco = new DRACOLoader().setDecoderPath(`${DECODERS}draco/`)
    const ktx2 = new KTX2Loader().setTranscoderPath(`${DECODERS}basis/`).detectSupport(gl)
    const loader = new GLTFLoader().setDRACOLoader(draco).setKTX2Loader(ktx2).setMeshoptDecoder(MeshoptDecoder)
    try {
      const buffer = await download(config.model.src, config.model.bytes, signal, (f) =>
        onProgress(0.02 + f * 0.58, 'Loading the model'),
      )
      onProgress(0.62, 'Unpacking geometry')
      const base = config.model.src.slice(0, config.model.src.lastIndexOf('/') + 1)
      const gltf = await loader.parseAsync(buffer, base)
      this.check(signal)
      this.root.add(gltf.scene)
      gltf.scene.scale.setScalar(config.model.scale ?? 1)
      if (config.model.position) gltf.scene.position.set(...config.model.position)
      gltf.scene.rotation.y = ((config.model.rotationY ?? 0) * Math.PI) / 180
      this.root.updateMatrixWorld(true)
      this.buildCollision()
      this.prepareMeshes(quality)
    } finally {
      draco.dispose()
      ktx2.dispose()
    }

    this.backdrop.name = 'backdrop'
    this.backdrop.renderOrder = -10
    this.root.add(this.backdrop, this.sun, this.sun.target, this.ambient)
    this.scene.add(this.root)
    await this.setMode(mode, quality, (f, s) => onProgress(0.7 + f * 0.28, s), signal)
    onProgress(1, 'Ready')
  }

  private check(signal?: AbortSignal) {
    if (this.disposed || signal?.aborted) throw new DOMException('Walkthrough closed', 'AbortError')
  }

  private roomOf(object: Object3D): TourRoom | undefined {
    for (let o: Object3D | null = object; o; o = o.parent) {
      const id = o.userData.room as string | undefined
      if (id) return this.config.rooms.find((r) => r.id === id)
    }
    const c = new Box3().setFromObject(object).getCenter(new Vector3())
    let best: TourRoom | undefined
    let bestD = Infinity
    for (const r of this.config.rooms) {
      const [x0, z0, x1, z1] = r.bounds
      const y0 = r.floor ?? 0
      const y1 = y0 + (r.height ?? 2.8)
      const d = Math.hypot(Math.max(x0 - c.x, 0, c.x - x1), Math.max(y0 - c.y, 0, c.y - y1), Math.max(z0 - c.z, 0, c.z - z1))
      if (d < bestD) { bestD = d; best = r }
    }
    return best
  }

  private prepareMeshes(quality: Quality) {
    const aniso = Math.min(QUALITY[quality].anisotropy, this.gl.capabilities.getMaxAnisotropy())
    const colliderName = this.config.collision.node
    const remove: Object3D[] = []
    const sources = new Set<Material>()
    this.root.traverse((o) => {
      if (colliderName && o.name === colliderName) { remove.push(o); return }
      const mesh = o as Mesh
      if (!mesh.isMesh) return
      const source = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as MeshStandardMaterial
      if (!source.isMeshStandardMaterial) return
      sources.add(source)
      const room = this.roomOf(mesh)
      const baked = Boolean(mesh.geometry.attributes.uv1)
      const vertexLit = Object.keys(this.config.lighting.modes).every((id) => mesh.geometry.attributes[`_light_${id}`])
      if (vertexLit) this.vertexLit.push(mesh)
      const key = `${source.uuid}|${room?.id ?? ''}|${baked ? 1 : vertexLit ? 2 : 0}`
      let m = this.materials.get(key)
      if (!m) {
        m = source.clone()
        m.name = source.name
        for (const t of [m.map, m.normalMap, m.roughnessMap, m.metalnessMap]) if (t) t.anisotropy = aniso
        m.defines = { ...m.defines, ...(vertexLit && { TOUR_VERTEX_LIGHT: '' }), ...(m.side !== DoubleSide && !m.transparent && { TOUR_SOLID: '' }) }
        if (room) patchMaterial(m, this.probe(room).uniforms)
        m.userData.room = room?.id
        // Both wall faces cast shadows; back faces alone let sun leak into corners.
        m.shadowSide = DoubleSide
        if (baked) this.lightmapped.push(m)
        this.materials.set(key, m)
        if (!this.originals.has(source.name)) {
          this.originals.set(source.name, { color: source.color.clone(), roughness: source.roughness })
        }
      }
      mesh.material = m
      mesh.receiveShadow = !m.transparent
      mesh.castShadow = !m.transparent && m.emissiveIntensity <= 1
      let moving = false
      for (const a of this.config.animations ?? []) if (this.isInside(mesh, a.node)) moving = true
      if (moving) mesh.castShadow = false
      else { mesh.matrixAutoUpdate = false; mesh.updateMatrix() }
      if (mesh.parent?.userData.detail || mesh.userData.detail) {
        this.details.push({ mesh, center: new Box3().setFromObject(mesh).getCenter(new Vector3()) })
      }
    })
    remove.forEach((o) => {
      o.traverse((c) => (c as Mesh).geometry?.dispose())
      o.removeFromParent()
    })
    sources.forEach((s) => s.dispose())
  }

  private isInside(o: Object3D, name: string) {
    for (let p: Object3D | null = o; p; p = p.parent) if (p.name === name) return true
    return false
  }

  /** Merge collision triangles (or every mesh when no collider is supplied) into one BVH. */
  private buildCollision() {
    const name = this.config.collision.node
    const source = (name && this.root.getObjectByName(name)) || this.root
    const chunks: Float32Array[] = []
    let total = 0
    const v = new Vector3()
    source.traverse((o) => {
      const mesh = o as Mesh
      if (!mesh.isMesh) return
      const pos = mesh.geometry.attributes.position
      const index = mesh.geometry.index
      const n = index ? index.count : pos.count
      const out = new Float32Array(n * 3)
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(pos, index ? index.getX(i) : i).applyMatrix4(mesh.matrixWorld)
        out.set([v.x, v.y, v.z], i * 3)
      }
      chunks.push(out)
      total += out.length
    })
    if (!total) throw new Error('The model contains no geometry')
    const all = new Float32Array(total)
    let o = 0
    for (const c of chunks) { all.set(c, o); o += c.length }
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(all, 3))
    this.bvh = new MeshBVH(geometry)
  }

  private probe(room: TourRoom) {
    let p = this.probes.get(room.id)
    if (!p) {
      const [x0, z0, x1, z1] = room.bounds
      const h = room.height ?? 2.8
      const y = room.floor ?? 0
      p = {
        uniforms: {
          tourProbePos: { value: new Vector3((x0 + x1) / 2, y + h * 0.52, (z0 + z1) / 2) },
          tourBoxMin: { value: new Vector3(x0, y, z0) },
          tourBoxMax: { value: new Vector3(x1, y + h, z1) },
        },
        target: null,
        intensity: 1,
      }
      this.probes.set(room.id, p)
    }
    return p
  }

  /* ------------------------------------------------------------ lighting */
  private async texture(url: string, lightmap: boolean) {
    const cached = this.modeTextures.get(url)
    if (cached) return cached
    const t = await new TextureLoader().loadAsync(url)
    t.colorSpace = SRGBColorSpace
    t.minFilter = t.magFilter = LinearFilter
    t.generateMipmaps = false
    if (lightmap) { t.flipY = false; t.channel = 1 }
    this.modeTextures.set(url, t)
    return t
  }

  /** Switch between lighting setups (for example day and evening). */
  async setMode(id: string, quality: Quality, onProgress?: Progress, signal?: AbortSignal) {
    const mode = this.config.lighting.modes[id]
    if (!mode) throw new Error(`Unknown lighting mode "${id}"`)
    onProgress?.(0, 'Setting the light')
    const size = QUALITY[quality].maps
    const mapUrl = (size === 'low' ? mode.lightmapLow : size === 'high' ? mode.lightmapHigh : undefined) ?? mode.lightmap
    const skyUrl = (size === 'high' ? undefined : mode.backdropLow) ?? mode.backdrop
    const [map, sky] = await Promise.all([
      mapUrl ? this.texture(mapUrl, true) : null,
      skyUrl ? this.texture(skyUrl, false) : null,
    ])
    this.check(signal)

    const range = (this.config.lighting.lightmapRange ?? 1) * Math.PI
    for (const m of this.lightmapped) {
      const had = Boolean(m.lightMap)
      m.lightMap = map
      m.lightMapIntensity = range
      if (had !== Boolean(map)) m.needsUpdate = true
    }
    lightUniforms.tourRange.value = range
    for (const mesh of this.vertexLit) mesh.geometry.setAttribute('tourLight', mesh.geometry.attributes[`_light_${id}`])
    // Free the maps of the previous quality level or lighting mode.
    for (const [url, t] of this.modeTextures) if (t !== map && t !== sky) { t.dispose(); this.modeTextures.delete(url) }
    const aniso = Math.min(QUALITY[quality].anisotropy, this.gl.capabilities.getMaxAnisotropy())
    for (const m of this.materials.values()) for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t && t.anisotropy !== aniso) { t.anisotropy = aniso; t.needsUpdate = true }
    const bm = this.backdrop.material
    if (Boolean(bm.map) !== Boolean(sky)) bm.needsUpdate = true
    bm.map = sky
    bm.color.set(sky ? 0xffffff : 0xdfe8ee).multiplyScalar(mode.backdropIntensity ?? 1)
    this.mode = mode
    lightUniforms.tourTint.value.set(1, 1, 1)
    this.ambient.intensity = map ? 0 : (mode.ambient ?? 1.2)

    if (mode.sun && mode.sun.intensity > 0) {
      this.sun.visible = true
      this.sun.color.set(mode.sun.color)
      this.sun.intensity = mode.sun.intensity
      this.fitShadow(new Vector3(...mode.sun.direction).normalize(), QUALITY[quality].shadow)
    } else {
      this.sun.visible = false
    }
    await this.captureProbes(QUALITY[quality].probe, onProgress, signal)
    this.setLamp(this.lamp)
  }

  private fitShadow(dir: Vector3, size: number) {
    const b = new Box3()
    for (const r of this.config.rooms) {
      b.expandByPoint(new Vector3(r.bounds[0], r.floor ?? 0, r.bounds[1]))
      b.expandByPoint(new Vector3(r.bounds[2], (r.floor ?? 0) + (r.height ?? 2.8) + 0.4, r.bounds[3]))
    }
    const center = b.getCenter(new Vector3())
    const radius = b.getSize(new Vector3()).length() / 2 + 0.5
    this.sun.position.copy(center).addScaledVector(dir, radius + 4)
    this.sun.target.position.copy(center)
    this.sun.updateMatrixWorld()
    this.sun.target.updateMatrixWorld()
    const s = this.sun.shadow
    this.sun.castShadow = true
    const cam = s.camera
    cam.left = cam.bottom = -radius
    cam.right = cam.top = radius
    cam.near = 1
    cam.far = radius * 2 + 8
    cam.updateProjectionMatrix()
    if (s.mapSize.x !== size) {
      s.mapSize.set(size, size)
      s.map?.dispose()
      s.map = null
    }
    s.bias = -0.0004
    s.normalBias = 0.012
    s.radius = 1.6
    // Nothing that casts a shadow moves, so render the shadow map once.
    s.autoUpdate = false
    s.needsUpdate = true
  }

  /** Render a small reflection cube in every room, one room per frame. */
  private async captureProbes(size: number, onProgress?: Progress, signal?: AbortSignal) {
    const { gl, scene } = this
    this.details.forEach((d) => (d.mesh.visible = true))
    for (const [id] of this.probes) this.assignProbe(id, null)
    const pmrem = new PMREMGenerator(gl)
    const cube = new WebGLCubeRenderTarget(size, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter })
    const camera = new CubeCamera(0.05, 400, cube)
    const targets = new Map<string, WebGLRenderTarget>()
    try {
      let i = 0
      for (const [id, p] of this.probes) {
        this.check(signal)
        camera.position.copy(p.uniforms.tourProbePos.value)
        camera.updateMatrixWorld(true)
        camera.update(gl, scene)
        targets.set(id, pmrem.fromCubemap(cube.texture))
        onProgress?.(++i / this.probes.size, 'Setting the light')
        await nextFrame()
      }
      this.check(signal)
    } catch (e) {
      targets.forEach((t) => t.dispose())
      throw e
    } finally {
      cube.dispose()
      pmrem.dispose()
    }
    for (const [id, t] of targets) {
      const p = this.probes.get(id)!
      p.target?.dispose()
      p.target = t
      this.assignProbe(id, t.texture)
    }
  }

  private assignProbe(room: string, texture: Texture | null) {
    for (const m of this.materials.values()) {
      if (m.userData.room !== room) continue
      if (Boolean(m.envMap) !== Boolean(texture)) m.needsUpdate = true
      m.envMap = texture
      m.envMapIntensity = 1
    }
  }

  /* ------------------------------------------------------------- runtime */
  /** Change the lamp colour in modes lit by lamps. */
  setLamp(lamp: Lamp) {
    this.lamp = lamp
    lightUniforms.tourTint.value.set(...(this.mode?.lamps ? LAMPS[lamp].tint : LAMPS.warm.tint))
  }

  /** Ease the exposure towards the current room, as eyes adapt. Without `dt` it changes at once. */
  adapt(room: string | null, dt?: number) {
    const goal = (this.mode?.exposure ?? 1) * ((room && this.mode?.roomExposure?.[room]) || 1)
    const now = this.gl.toneMappingExposure
    this.gl.toneMappingExposure = dt === undefined ? goal : now + (goal - now) * (1 - Math.exp(-1.7 * dt))
  }

  /** Cut the building open at `height` to look in from above, or close it again with null. */
  setSection(height: number | null) {
    const open = height !== null
    this.gl.clippingPlanes = open ? [new Plane(new Vector3(0, -1, 0), height)] : []
    this.backdrop.visible = !open
    for (const m of this.materials.values()) {
      if (m.defines?.TOUR_SOLID === undefined) continue
      m.side = open ? DoubleSide : FrontSide
      m.needsUpdate = true
    }
    if (open && !this.caps.length) {
      const material = new MeshBasicMaterial({ color: 0x3d3027 })
      for (const [x0, z0, x1, z1] of this.config.floorplan?.walls ?? []) {
        const cap = new Mesh(new PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), material)
        cap.position.set((x0 + x1) / 2, height - 0.0015, (z0 + z1) / 2)
        this.caps.push(cap)
        this.root.add(cap)
      }
    }
    this.caps.forEach((c) => (c.visible = open))
    // A sliced ceiling fan would leave its hub floating.
    for (const a of this.config.animations ?? []) {
      const node = this.node(a.node)
      if (node) node.visible = !open
    }
    if (open) this.details.forEach((d) => (d.mesh.visible = true))
  }

  /** Hide small props that are too far away to notice. */
  updateDetail(x: number, z: number, distance: number) {
    for (const d of this.details) {
      d.mesh.visible = Math.hypot(d.center.x - x, d.center.z - z) < distance
    }
  }

  setFinish(names: string[], finish: { color: string; roughness?: number } | null) {
    for (const m of this.materials.values()) {
      if (!names.includes(m.name)) continue
      const o = this.originals.get(m.name)!
      if (finish) m.color.set(finish.color)
      else m.color.copy(o.color)
      m.roughness = finish?.roughness ?? o.roughness
    }
  }

  node(name: string) {
    return this.root.getObjectByName(name)
  }

  /** Distance to the first solid surface along a ray, or Infinity. */
  distanceToWall(origin: Vector3, direction: Vector3, max: number) {
    this.ray.set(origin, direction)
    // Single-sided test would miss faces seen from within furniture volumes.
    const hit = this.bvh.raycastFirst(this.ray, 2, 0, max)
    return hit ? hit.distance : Infinity
  }

  dispose() {
    this.disposed = true
    const textures = new Set<Texture>(this.modeTextures.values())
    this.root.traverse((o) => (o as Mesh).geometry?.dispose())
    for (const m of this.materials.values()) {
      for (const t of [m.map, m.normalMap, m.roughnessMap, m.metalnessMap, m.emissiveMap, m.aoMap]) if (t) textures.add(t)
      m.dispose()
    }
    this.gl.clippingPlanes = []
    ;(this.caps[0]?.material as Material | undefined)?.dispose()
    this.backdrop.material.dispose()
    textures.forEach((t) => {
      t.dispose()
      const image = t.image as { close?: () => void } | undefined
      image?.close?.()
    })
    this.probes.forEach((p) => p.target?.dispose())
    this.sun.dispose()
    this.bvh?.geometry.dispose()
    this.scene.remove(this.root)
    this.materials.clear()
    this.modeTextures.clear()
    this.details = []
    this.lightmapped = []
    this.vertexLit = []
    this.caps = []
  }
}

async function download(url: string, bytes: number | undefined, signal: AbortSignal, onProgress: (f: number) => void) {
  const res = await fetch(url, { signal })
  if (!res.ok) throw new Error(`The 3D model could not be downloaded (${res.status})`)
  const total = bytes ?? (res.headers.get('content-encoding') ? 0 : Number(res.headers.get('content-length')))
  if (!res.body || !total) {
    const all = await res.arrayBuffer()
    onProgress(1)
    return all
  }
  const reader = res.body.getReader()
  const parts: Uint8Array[] = []
  let loaded = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    parts.push(value)
    loaded += value.length
    onProgress(Math.min(1, loaded / total))
  }
  const out = new Uint8Array(loaded)
  let o = 0
  for (const p of parts) { out.set(p, o); o += p.length }
  return out.buffer
}
