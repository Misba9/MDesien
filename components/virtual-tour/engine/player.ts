import { Box3, Line3, Vector3 } from 'three'
import type { MeshBVH } from 'three-mesh-bvh'

export type MoveInput = {
  /** -1..1, forward is positive. */
  forward: number
  /** -1..1, right is positive. */
  strafe: number
  run: boolean
}

const UP = new Vector3(0, 1, 0)
const box = new Box3()
const seg = new Line3()
const triPoint = new Vector3()
const capPoint = new Vector3()
const push = new Vector3()
const target = new Vector3()
const start = new Vector3()
const before = new Vector3()
const normal = new Vector3()
/** Highest lift in one sub-step while standing; stairs need less, since steps are taken gradually. */
const MAX_RISE = 0.06

/**
 * First-person capsule controller. Resolves against a triangle BVH, so it works
 * with any property model. Has no React or DOM dependency, which keeps it testable.
 */
export class Player {
  /** Feet position. */
  readonly position = new Vector3()
  readonly velocity = new Vector3()
  yaw = 0
  pitch = 0
  grounded = false
  private readonly safe = new Vector3()

  private readonly bvh: MeshBVH
  private readonly opts: { radius: number; height: number; gravity: number }

  constructor(bvh: MeshBVH, opts: { radius: number; height: number; gravity: number }) {
    this.bvh = bvh
    this.opts = opts
  }

  place(x: number, y: number, z: number, yaw: number, pitch = 0) {
    this.position.set(x, y, z)
    this.safe.copy(this.position)
    this.velocity.set(0, 0, 0)
    this.yaw = yaw
    this.pitch = pitch
  }

  /** Advance the simulation. `speed` is in metres per second. */
  update(dt: number, input: MoveInput, speed: number) {
    const max = speed * (input.run ? 1.8 : 1)
    const len = Math.hypot(input.forward, input.strafe)
    const k = len > 1 ? 1 / len : 1
    const sin = Math.sin(this.yaw)
    const cos = Math.cos(this.yaw)
    target.set(
      (-sin * input.forward + cos * input.strafe) * k * max,
      0,
      (-cos * input.forward - sin * input.strafe) * k * max,
    )
    // A step takes about a third of a second to build up and a little less to stop.
    const rate = len > 0.01 ? 7 : 9
    const blend = 1 - Math.exp(-rate * dt)
    this.velocity.x += (target.x - this.velocity.x) * blend
    this.velocity.z += (target.z - this.velocity.z) * blend

    // Never travel further than half a radius per sub-step: no tunnelling through walls.
    const travel = Math.max(Math.hypot(this.velocity.x, this.velocity.z), Math.abs(this.velocity.y)) * dt
    const steps = Math.min(12, Math.max(1, Math.ceil(travel / (this.opts.radius * 0.5))))
    for (let i = 0; i < steps; i++) this.step(dt / steps)

    if (this.position.y < this.safe.y - 6) {
      this.position.copy(this.safe)
      this.velocity.set(0, 0, 0)
    } else if (this.grounded) {
      this.safe.copy(this.position)
    }
  }

  private step(dt: number) {
    const { radius: r, height, gravity } = this.opts
    this.velocity.y = this.grounded ? -gravity * dt : this.velocity.y - gravity * dt
    before.copy(this.position)
    this.position.addScaledVector(this.velocity, dt)

    seg.start.copy(this.position).addScaledVector(UP, r)
    seg.end.copy(this.position).addScaledVector(UP, height - r)
    start.copy(seg.start)
    // Corners and narrow gaps touch several surfaces, so repeat until nothing overlaps.
    let overlap = 0
    for (let pass = 0; pass < 5; pass++) {
      overlap = this.resolve(r)
      if (overlap < 1e-4) break
    }

    push.subVectors(seg.start, start)
    // The gap is too narrow, or two surfaces squeeze the visitor upwards: stay put.
    if (overlap > 0.004 || (push.y > MAX_RISE && this.grounded)) {
      // Gravity still applies, so nobody hangs in the air.
      this.position.copy(before)
      const drop = Math.min(0, this.velocity.y * dt)
      if (this.isClear(before.x, before.y + drop - 0.02, before.z, 0.004)) this.position.y += drop
      else this.velocity.y = 0
      this.velocity.x = this.velocity.z = 0
      return
    }
    this.grounded = push.y > Math.abs(dt * this.velocity.y * 0.25)
    const depth = Math.max(0, push.length() - 1e-5)
    push.normalize()
    this.position.addScaledVector(push, depth)
    if (this.grounded) this.velocity.y = 0
    else if (depth > 0) this.velocity.addScaledVector(push, -push.dot(this.velocity))
  }

  /** Push the capsule out of everything it overlaps. Returns the deepest overlap found. */
  private resolve(r: number) {
    let deepest = 0
    box.makeEmpty().expandByPoint(seg.start).expandByPoint(seg.end)
    box.min.addScalar(-r)
    box.max.addScalar(r)
    this.bvh.shapecast({
      intersectsBounds: (b) => b.intersectsBox(box),
      intersectsTriangle: (tri) => {
        const distance = tri.closestPointToSegment(seg, triPoint, capPoint)
        if (distance < r) {
          push.subVectors(capPoint, triPoint)
          if (push.lengthSq() < 1e-12) return false
          deepest = Math.max(deepest, r - distance)
          push.normalize()
          // Walls only push sideways, otherwise the inner edges of their triangles lift
          // visitors up in corners. The top edge of a step still counts as something to climb.
          tri.getNormal(normal)
          if (Math.abs(normal.y) < 0.2 && Math.max(tri.a.y, tri.b.y, tri.c.y) - triPoint.y > 0.001) {
            push.setY(0)
            if (push.lengthSq() < 1e-6) return false
            push.normalize()
          }
          push.multiplyScalar(r - distance)
          seg.start.add(push)
          seg.end.add(push)
        }
        return false
      },
    })
    return deepest
  }

  /** True when a standing visitor fits here without touching anything. */
  isClear(x: number, y: number, z: number, slack = 0) {
    const { radius: r, height } = this.opts
    seg.start.set(x, y + r + 0.02, z)
    seg.end.set(x, y + height - r, z)
    box.makeEmpty().expandByPoint(seg.start).expandByPoint(seg.end)
    box.min.addScalar(-r)
    box.max.addScalar(r)
    let clear = true
    this.bvh.shapecast({
      intersectsBounds: (b) => b.intersectsBox(box),
      intersectsTriangle: (tri) => {
        if (tri.closestPointToSegment(seg, triPoint, capPoint) < r - slack) clear = false
        return !clear
      },
    })
    return clear
  }

  /** Nearest free standing point to (x, z), searching outwards. */
  findClear(x: number, y: number, z: number): [number, number] {
    if (this.isClear(x, y, z)) return [x, z]
    for (let ring = 1; ring <= 12; ring++) {
      for (let a = 0; a < 16; a++) {
        const t = (a / 16) * Math.PI * 2
        const px = x + Math.cos(t) * ring * 0.12
        const pz = z + Math.sin(t) * ring * 0.12
        if (this.isClear(px, y, pz)) return [px, pz]
      }
    }
    return [x, z]
  }
}

