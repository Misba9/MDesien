'use client'

import { useEffect, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { MathUtils, Vector3, type PerspectiveCamera } from 'three'
import { roomAt, spawnY, type TourConfig } from '@/lib/virtual-tour/types'
import { Player } from '../engine/player'
import { Property } from '../engine/property'
import { live, pixelRatio, QUALITY, useTour, type Quality } from '../engine/store'

const RAD = Math.PI / 180
const REACH = 4.6
/** Height at which the overview cuts the building open. */
const SECTION = 2.3
const dir = new Vector3()
const tmp = new Vector3()

const down = (...codes: string[]) => codes.some((c) => live.keys.has(c))
const smooth = (t: number) => t * t * (3 - 2 * t)

export function TourScene({ config }: { config: TourConfig }) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const setDpr = useThree((s) => s.setDpr)
  const size = useThree((s) => s.size)

  const [property, setProperty] = useState<Property | null>(null)
  const player = useRef<Player | null>(null)
  const applied = useRef<{ mode: string; quality: Quality } | null>(null)
  const t = useRef({ arrive: 0, detail: 0, aim: 0, bob: 0, frames: 0, ms: 0, scale: 1, slow: 0, y: 0, view: { yaw: 0, pitch: 0 } })
  const orbit = useRef({ yaw: 0.5, pitch: 0.95, zoom: 1, time: 0 })

  /* ---------------- load once, release everything on exit ---------------- */
  useEffect(() => {
    const abort = new AbortController()
    const p = new Property(gl, scene, config)
    const { set, mode, quality } = useTour.getState()
    gl.shadowMap.enabled = true
    p.load(quality, mode, (progress, stage) => set({ progress, stage }), abort.signal)
      .then(async () => {
        const { collision, player: start } = config
        const pl = new Player(p.bvh, collision)
        const from = start.arrival ?? start.start
        pl.place(...from.position, from.yaw * RAD, 0)
        player.current = pl
        t.current.view = { yaw: pl.yaw, pitch: 0 }
        camera.position.set(from.position[0], from.position[1] + start.eyeHeight, from.position[2])
        camera.rotation.set(0, pl.yaw, 0, 'YXZ')
        // Compile shaders behind the loading screen so the first steps do not stutter.
        await gl.compileAsync(scene, camera).catch(() => undefined)
        if (abort.signal.aborted) return
        applied.current = { mode, quality }
        p.adapt(roomAt(config.rooms, ...from.position)?.id ?? null)
        t.current.y = from.position[1]
        setProperty(p)
        set({ phase: 'ready' })
      })
      .catch((e: unknown) => {
        if (abort.signal.aborted || (e instanceof DOMException && e.name === 'AbortError')) return
        console.error('[virtual-tour]', e)
        set({ phase: 'error', error: e instanceof Error ? e.message : 'The walkthrough could not be loaded' })
      })
    return () => {
      abort.abort()
      player.current = null
      p.dispose()
    }
  }, [config, gl, scene, camera])

  useEffect(() => {
    if (!property) return
    live.pick = (x, y) => {
      const d = new Vector3(x, y, 0.5).unproject(camera).sub(camera.position).normalize()
      return pickHotspot(config, camera.position, d, property)
    }
    return () => { live.pick = null }
  }, [property, camera, config])

  /* ---------------- quality and lighting ---------------- */
  const quality = useTour((s) => s.quality)
  const mode = useTour((s) => s.mode)
  useEffect(() => {
    t.current.scale = 1
    setDpr(pixelRatio(quality))
  }, [quality, setDpr])

  useEffect(() => {
    if (!property || !applied.current) return
    if (applied.current.mode === mode && applied.current.quality === quality) return
    const { set } = useTour.getState()
    const abort = new AbortController()
    set({ switchingMode: true })
    // Give the fade a moment to cover the switch.
    const timer = setTimeout(() => {
      property
        .setMode(mode, quality, undefined, abort.signal)
        .then(() => { applied.current = { mode, quality } })
        .catch((e: unknown) => {
          if (!abort.signal.aborted && !(e instanceof DOMException && e.name === 'AbortError')) console.error('[virtual-tour]', e)
        })
        .finally(() => { if (!abort.signal.aborted) set({ switchingMode: false }) })
    }, 260)
    return () => { clearTimeout(timer); abort.abort(); set({ switchingMode: false }) }
  }, [property, mode, quality])

  const lamp = useTour((s) => s.lamp)
  useEffect(() => { property?.setLamp(lamp) }, [property, lamp])

  /* ---------------- overview: cut the building open behind a short fade ---------------- */
  const view = useTour((s) => s.view)
  const shown = useRef<'walk' | 'overview'>('walk')
  useEffect(() => {
    if (!property || shown.current === view) return
    const { set } = useTour.getState()
    let alive = true
    set({ fading: true })
    const timer = setTimeout(async () => {
      shown.current = view
      property.setSection(view === 'overview' ? SECTION : null)
      // Seen from afar, a distant near plane keeps thin edges free of flicker.
      camera.near = view === 'overview' ? 1 : 0.04
      camera.updateProjectionMatrix()
      live.look.x = live.look.y = live.zoom = 0
      if (view === 'overview') {
        // Tall screens look along the longer side of the home, so it fills the height.
        orbit.current = { yaw: camera.aspect < 1 ? 1.35 : 0.5, pitch: 0.95, zoom: 1, time: 0 }
        property.adapt(null)
      } else property.adapt(useTour.getState().room)
      // Both variants of every shader stay cached, so only the first switch has to wait.
      await gl.compileAsync(scene, camera).catch(() => undefined)
      if (alive) set({ fading: false })
    }, 240)
    return () => { alive = false; clearTimeout(timer) }
  }, [property, view, gl, scene, camera])

  /* ---------------- finishes ---------------- */
  const finishes = useTour((s) => s.finishes)
  useEffect(() => {
    if (!property) return
    for (const h of config.hotspots ?? []) {
      if (h.finishes) property.setFinish(h.finishes.materials, finishes[h.id] ?? null)
    }
  }, [property, finishes, config])

  /* ---------------- teleport behind a short fade ---------------- */
  const teleport = useTour((s) => s.teleport)
  useEffect(() => {
    const room = teleport && config.rooms.find((r) => r.id === teleport.room)
    if (!room || !player.current) return
    const { set } = useTour.getState()
    set({ fading: true })
    const timer = setTimeout(() => {
      const p = player.current
      if (p) {
        const y = spawnY(room)
        const [x, z] = p.findClear(...([room.spawn.position[0], y, room.spawn.position[1]] as const))
        p.place(x, y, z, room.spawn.yaw * RAD, -3 * RAD)
        t.current.view = { yaw: p.yaw, pitch: p.pitch }
        t.current.y = y
        property?.adapt(room.id)
        live.look.x = live.look.y = 0
      }
      // Coming from the overview, its own fade ends once the ceiling is back.
      if (shown.current === 'walk') set({ fading: false, phase: 'exploring' })
    }, 230)
    return () => clearTimeout(timer)
  }, [teleport, config, property])

  /* ---------------- field of view: wider on tall phone screens ---------------- */
  useEffect(() => {
    const fov = config.player.fov ?? 64
    const aspect = size.width / Math.max(1, size.height)
    camera.fov = aspect < 1 ? Math.min(82, fov + (1 - aspect) * 34) : fov
    camera.near = shown.current === 'overview' ? 1 : 0.04
    camera.far = 400
    camera.updateProjectionMatrix()
  }, [camera, size, config])

  useFrame((_, rawDt) => {
    const p = player.current
    if (!p || !property) return
    const s = useTour.getState()
    const dt = Math.min(rawDt, 0.05)
    const c = t.current

    if (shown.current === 'overview') {
      overview(dt)
      adapt(rawDt, s.quality)
      return
    }
    if (s.phase === 'arriving') {
      arrive(p, dt)
    } else if (s.phase === 'exploring') {
      const k = 0.0021 * s.sensitivity
      p.yaw -= live.look.x * k
      p.pitch = MathUtils.clamp(p.pitch - live.look.y * k, -1.35, 1.35)
      live.look.x = live.look.y = 0
      if (live.turn.x || live.turn.y) {
        p.yaw -= live.turn.x * 1.9 * s.sensitivity * dt
        p.pitch = MathUtils.clamp(p.pitch + live.turn.y * 1.3 * s.sensitivity * dt, -1.35, 1.35)
      }
      const blocked = s.fading || s.switchingMode || s.view === 'overview'
      const forward = (down('KeyW', 'ArrowUp') ? 1 : 0) - (down('KeyS', 'ArrowDown') ? 1 : 0) + live.stick.y
      const strafe = (down('KeyD', 'ArrowRight') ? 1 : 0) - (down('KeyA', 'ArrowLeft') ? 1 : 0) + live.stick.x
      p.update(
        dt,
        blocked
          ? { forward: 0, strafe: 0, run: false }
          : { forward: MathUtils.clamp(forward, -1, 1), strafe: MathUtils.clamp(strafe, -1, 1), run: down('ShiftLeft', 'ShiftRight') },
        config.player.speed * s.speed,
      )
    }

    // Follow the input with a very short lag; this removes mouse jitter.
    const f = 1 - Math.exp(-28 * dt)
    c.view.yaw += (p.yaw - c.view.yaw) * f
    c.view.pitch += (p.pitch - c.view.pitch) * f
    const walking = Math.hypot(p.velocity.x, p.velocity.z)
    c.bob += walking * dt * 5.2
    const sway = reducedMotion() ? 0 : Math.min(1, walking / 1.6)
    // Thresholds and steps lift the camera gradually.
    c.y += (p.position.y - c.y) * (1 - Math.exp(-14 * dt))
    camera.position.set(p.position.x, c.y + config.player.eyeHeight + Math.sin(c.bob) * 0.007 * sway, p.position.z)
    camera.rotation.set(c.view.pitch, c.view.yaw, 0, 'YXZ')

    live.position.x = p.position.x
    live.position.y = p.position.y
    live.position.z = p.position.z
    live.yaw = c.view.yaw

    for (const a of config.animations ?? []) {
      const node = property.node(a.node)
      if (node) node.rotation.y += a.speed * dt
    }

    // Which room are we in? Only touches React when it changes.
    const room = roomAt(config.rooms, p.position.x, p.position.y, p.position.z)
    if (room && room.id !== s.room) s.set({ room: room.id, roomInfo: false })
    property.adapt(room?.id ?? s.room, dt)

    c.detail += dt
    if (c.detail > 0.25) {
      c.detail = 0
      property.updateDetail(p.position.x, p.position.z, QUALITY[s.quality].detail)
    }
    c.aim += dt
    if (c.aim > 0.06) { c.aim = 0; updateAim(property); updateVisibility(property) }
    placeMarkers()
    adapt(rawDt, s.quality)
  })

  /** Orbit around the opened building. */
  function overview(dt: number) {
    const o = orbit.current
    const s = useTour.getState()
    o.time += dt
    o.yaw -= live.look.x * 0.0026 * s.sensitivity + live.turn.x * 1.2 * dt
    o.pitch = MathUtils.clamp(o.pitch + live.look.y * 0.0022 * s.sensitivity - live.turn.y * 0.8 * dt, 0.5, 1.5)
    o.zoom = MathUtils.clamp(o.zoom * Math.exp(live.zoom), 0.45, 1.35)
    live.look.x = live.look.y = live.zoom = 0
    let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity]
    for (const r of config.rooms) {
      if (r.hidden) continue
      x0 = Math.min(x0, r.bounds[0]); z0 = Math.min(z0, r.bounds[1]); x1 = Math.max(x1, r.bounds[2]); z1 = Math.max(z1, r.bounds[3])
    }
    const half = Math.tan((camera.fov * RAD) / 2)
    const reach = Math.hypot(x1 - x0, z1 - z0) / 2
    const settle = reducedMotion() ? 1 : 1 - Math.pow(1 - Math.min(1, o.time / 1.8), 3)
    const dist = Math.max(reach / half, (reach * 0.86) / (half * camera.aspect)) * 0.92 * o.zoom * (1.35 - 0.35 * settle)
    const yaw = o.yaw + (1 - settle) * 0.5
    const flat = Math.cos(o.pitch) * dist
    tmp.set((x0 + x1) / 2, 0.6, (z0 + z1) / 2)
    camera.position.set(tmp.x + Math.sin(yaw) * flat, tmp.y + Math.sin(o.pitch) * dist, tmp.z + Math.cos(yaw) * flat)
    camera.lookAt(tmp)
    camera.updateMatrixWorld()
    for (const r of config.rooms) {
      const el = live.labels.get(r.id)
      if (!el) continue
      tmp.set((r.bounds[0] + r.bounds[2]) / 2, 1.2, (r.bounds[1] + r.bounds[3]) / 2).project(camera)
      el.style.transform = `translate3d(${((tmp.x + 1) / 2) * size.width}px, ${((1 - tmp.y) / 2) * size.height}px, 0)`
    }
  }

  function arrive(p: Player, dt: number) {
    const a = config.player.arrival
    const end = config.player.start
    const c = t.current
    c.arrive += dt * (live.skip ? 5 : 1)
    if (!a || reducedMotion()) {
      p.place(...end.position, end.yaw * RAD, (end.pitch ?? 0) * RAD)
      useTour.getState().set({ phase: 'exploring' })
      return
    }
    const door = a.door && property?.node(a.door.node)
    const walk = smooth(MathUtils.clamp((c.arrive - 1.0) / 2.6, 0, 1))
    if (door && a.door) {
      const open = smooth(MathUtils.clamp((c.arrive - 0.25) / 1.3, 0, 1))
      const close = smooth(MathUtils.clamp((c.arrive - 3.5) / 1.1, 0, 1))
      door.rotation.y = a.door.openAngle * RAD * (open - close)
    }
    tmp.set(...a.position).lerp(dir.set(...end.position), walk)
    p.position.copy(tmp)
    p.velocity.set(0, 0, 0)
    const turn = smooth(MathUtils.clamp((c.arrive - 2.2) / 1.6, 0, 1))
    p.yaw = MathUtils.lerp(a.yaw, end.yaw, turn) * RAD
    p.pitch = (end.pitch ?? 0) * RAD * turn
    if (c.arrive > 4.7) {
      if (door) door.rotation.y = 0
      p.place(...end.position, end.yaw * RAD, (end.pitch ?? 0) * RAD)
      live.look.x = live.look.y = 0
      useTour.getState().set({ phase: 'exploring' })
    }
  }

  /** Find the hotspot object under the crosshair (or the mouse when it is free). */
  function updateAim(prop: Property) {
    const s = useTour.getState()
    live.aim = null
    if (s.phase !== 'exploring' || !s.hotspots || s.panel || s.touch) return
    if (!s.locked && !live.pointer.inside) return
    tmp.set(s.locked ? 0 : live.pointer.x, s.locked ? 0 : live.pointer.y, 0.5).unproject(camera)
    dir.copy(tmp).sub(camera.position).normalize()
    live.aim = pickHotspot(config, camera.position, dir, prop)
  }

  /** A marker shows when its spot is near, in front of the visitor and not behind a wall. */
  function updateVisibility(prop: Property) {
    const s = useTour.getState()
    camera.getWorldDirection(dir)
    for (const h of config.hotspots ?? []) {
      const el = live.markers.get(h.id)
      if (!el) continue
      tmp.set(...h.position).sub(camera.position)
      const d = tmp.length()
      tmp.divideScalar(d)
      const show = s.phase === 'exploring' && s.hotspots && !s.fading && d < (h.room === s.room ? 9 : REACH) && d > 0.3 && tmp.dot(dir) > 0.5 && prop.distanceToWall(camera.position, tmp, d) > d - (h.room === s.room ? 0.7 : 0.1)
      el.dataset.show = show ? '1' : '0'
      el.dataset.aim = live.aim === h.id ? '1' : '0'
    }
  }

  function placeMarkers() {
    camera.updateMatrixWorld()
    for (const h of config.hotspots ?? []) {
      const el = live.markers.get(h.id)
      if (!el || el.dataset.show !== '1') continue
      tmp.set(...h.position).project(camera)
      el.style.transform = `translate3d(${((tmp.x + 1) / 2) * size.width}px, ${((1 - tmp.y) / 2) * size.height}px, 0)`
    }
  }

  function adapt(dt: number, q: Quality) {
    const c = t.current
    if (dt > 0.25) return // tab was in the background
    c.frames++
    c.ms += dt * 1000
    if (c.ms < 1500) return
    const avg = c.ms / c.frames
    c.frames = 0
    c.ms = 0
    const before = c.scale
    if (avg > 24) c.scale = Math.max(0.55, c.scale * 0.85)
    else if (avg < 14 && c.scale < 1) c.scale = Math.min(1, c.scale * 1.08)
    // Resolution alone is not enough on this device: move to a lighter preset.
    if (avg > 26 && c.scale < 0.66) c.slow++
    else c.slow = 0
    const order: Quality[] = ['low', 'medium', 'high', 'ultra']
    const s = useTour.getState()
    if (c.slow >= 2 && s.autoQuality && q !== 'low' && !s.switchingMode) {
      c.slow = 0
      s.set({ quality: order[order.indexOf(q) - 1] })
      return
    }
    if (c.scale !== before) setDpr(pixelRatio(q) * c.scale)
  }

  return null
}

let motionQuery: MediaQueryList | null = null
function reducedMotion() {
  motionQuery ??= window.matchMedia('(prefers-reduced-motion: reduce)')
  return motionQuery.matches
}

/** Nearest hotspot volume hit by a ray and not hidden behind a wall. */
export function pickHotspot(config: TourConfig, origin: Vector3, direction: Vector3, property: Property | null) {
  let best: string | null = null
  let bestT = REACH
  for (const h of config.hotspots ?? []) {
    let hit = Infinity
    if (h.bounds) hit = rayBox(origin, direction, h.bounds[0], h.bounds[1])
    const px = h.position[0] - origin.x
    const py = h.position[1] - origin.y
    const pz = h.position[2] - origin.z
    const along = px * direction.x + py * direction.y + pz * direction.z
    // Markers without a volume (walls, floors) use a small cone.
    if (along > 0 && Math.sqrt(Math.max(0, px * px + py * py + pz * pz - along * along)) < 0.1 + along * 0.03) hit = Math.min(hit, along)
    if (hit < bestT) { bestT = hit; best = h.id }
  }
  const slack = config.hotspots?.find((h) => h.id === best)?.room === useTour.getState().room ? 0.7 : 0.1
  if (best && property && property.distanceToWall(origin, direction, bestT) < bestT - slack) return null
  return best
}

function rayBox(o: Vector3, d: Vector3, min: number[], max: number[]) {
  let lo = 0
  let hi = Infinity
  const O = [o.x, o.y, o.z]
  const D = [d.x, d.y, d.z]
  for (let i = 0; i < 3; i++) {
    const a = (min[i] - O[i]) / D[i]
    const b = (max[i] - O[i]) / D[i]
    lo = Math.max(lo, Math.min(a, b))
    hi = Math.min(hi, Math.max(a, b))
  }
  return hi >= lo ? lo : Infinity
}
