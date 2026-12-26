/**
 * Small geometry kit for the demo apartment.
 *
 * Everything is stored as "patches": a mesh fragment with its own rectangular
 * lightmap chart. Units are metres, Y is up. The baker packs the charts.
 */
import { Matrix4, Vector2, Vector3, Matrix3, ShapeUtils, CatmullRomCurve3 } from 'three'

let seed = 11
export const rand = (a = 0, b = 1) => {
  seed = (Math.imul(seed, 1103515245) + 12345) >>> 0
  return a + ((seed >>> 8) / 16777216) * (b - a)
}

/* Smooth 3D noise in -1..1, used for creases in cloth. */
const hash3 = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1 }
function noise3(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t) => t * t * t * (t * (t * 6 - 15) + 10), a = f(x - X), b = f(y - Y), c = f(z - Z), L = (p, q, t) => p + (q - p) * t
  const e = (k) => L(L(hash3(X, Y, Z + k), hash3(X + 1, Y, Z + k), a), L(hash3(X, Y + 1, Z + k), hash3(X + 1, Y + 1, Z + k), a), b)
  return L(e(0), e(1), c)
}
/** Soft hills with sharp valleys, like bedding that has been slept in. */
const creases = (x, y, z) => { const w = noise3(x * 2, y * 2, z * 2) * 0.6; return 0.55 * noise3(x * 3.5 + w, y * 3.5, z * 3.5 - w) + 0.45 * (1 - 2 * Math.abs(noise3(x * 7 + w * 2, y * 7, z * 5 + 9))) + 0.16 * noise3(x * 19, y * 19, z * 19) }

export class Builder {
  constructor(materials, models = {}) {
    this.materials = materials
    this.models = models
    this.patches = []
    this.solids = []
    this.colliders = []
    this.lights = []
    this.portals = []
    this.room = 'shell'
    this.detail = false
    this.node = null
    this.stack = [new Matrix4()]
  }
  get m() { return this.stack[this.stack.length - 1] }

  /** Run fn with a translated / Y-rotated / scaled local frame. */
  at(x, y, z, rotY, fn) {
    const m = new Matrix4().makeRotationY(rotY || 0).setPosition(x, y, z)
    this.with(m, fn)
  }
  with(matrix, fn) {
    this.stack.push(this.m.clone().multiply(matrix)); fn(); this.stack.pop()
  }
  inRoom(room, fn) { const p = this.room; this.room = room; fn(); this.room = p }
  /** Small props: placed in separate nodes so the viewer can cull them by distance. */
  props(fn) { const p = this.detail; this.detail = true; fn(); this.detail = p }
  /** Geometry that moves at runtime. Exported under its own node with a pivot. */
  moving(name, pivot, fn) {
    this.node = { name, pivot: new Vector3(...pivot).applyMatrix4(this.m).toArray() }; fn(); this.node = null
  }

  patch({ pos, nrm, uv, lm, idx, w, h, mat, color, solid }) {
    const M = this.m, N = new Matrix3().getNormalMatrix(M)
    const P = new Float32Array(pos.length), Q = new Float32Array(nrm.length), v = new Vector3()
    for (let i = 0; i < pos.length; i += 3) {
      v.set(pos[i], pos[i + 1], pos[i + 2]).applyMatrix4(M); P[i] = v.x; P[i + 1] = v.y; P[i + 2] = v.z
      v.set(nrm[i], nrm[i + 1], nrm[i + 2]).applyMatrix3(N).normalize(); Q[i] = v.x; Q[i + 1] = v.y; Q[i + 2] = v.z
    }
    // Keep triangle winding consistent with the shading normals.
    idx = Array.from(idx)
    for (let i = 0; i < idx.length; i += 3) {
      const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3]
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], wx = P[c] - P[a], wy = P[c + 1] - P[a + 1], wz = P[c + 2] - P[a + 2]
      const nx = Q[a] + Q[b] + Q[c], ny = Q[a + 1] + Q[b + 1] + Q[c + 1], nz = Q[a + 2] + Q[b + 2] + Q[c + 2]
      if ((uy * wz - uz * wy) * nx + (uz * wx - ux * wz) * ny + (ux * wy - uy * wx) * nz < 0) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t }
    }
    if (!this.materials[mat]) throw new Error(`Unknown material ${mat}`)
    this.patches.push({ pos: P, nrm: Q, uv: Float32Array.from(uv), lm: Float32Array.from(lm), idx: Uint32Array.from(idx), w, h, mat, color, solid, vlit: Boolean(this.materials[mat].vlit), room: this.room, detail: this.detail, node: this.node })
  }

  /** Regular grid patch: f(i, j) -> { p, n }, us / vs are normalised chart lines. */
  grid(mat, us, vs, w, h, f, { uv, color, solid, flip } = {}) {
    const pos = [], nrm = [], tex = [], lm = [], idx = [], nu = us.length, nv = vs.length
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const { p, n } = f(us[i], vs[j], i, j)
      pos.push(...p); nrm.push(...n)
      tex.push(...(uv ? uv(us[i], vs[j], p) : [us[i] * w, vs[j] * h]))
      lm.push(us[i], vs[j])
    }
    for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) {
      const a = j * nu + i, b = a + 1, c = a + nu, d = c + 1
      flip ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c)
    }
    this.patch({ pos, nrm, uv: tex, lm, idx, w, h, mat, color, solid })
  }

  /**
   * Axis-aligned box from min to max corner with softly rounded edges.
   * opts: r (edge radius), seg (rounding segments), puff (cushion swell),
   *       wrinkle (depth of cloth creases), grain ('x'|'y'|'z'), world (world-space UVs), skip (faces to omit)
   */
  box(mat, a, b, opts = {}) {
    const def = this.materials[mat] || {}
    const s = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    if (s.some((x) => x <= 0)) throw new Error(`Bad box ${mat} ${a} ${b}`)
    const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]
    const H = s.map((x) => x / 2)
    const r = Math.min(opts.r ?? 0.003, Math.min(...H) * 0.98)
    const seg = r > 0 ? opts.seg ?? 1 : 0
    const puff = opts.puff || 0, wrinkle = opts.wrinkle || 0, wo = wrinkle ? [rand(0, 50), rand(0, 50), rand(0, 50)] : null
    const world = opts.world ?? def.world
    const grain = { x: 0, y: 1, z: 2 }[opts.grain] ?? s.indexOf(Math.max(...s))
    const ou = world ? 0 : rand(0, 7), ov = world ? 0 : rand(0, 7)
    let solid = null
    if (!def.nobake && !this.node && r < 0.02) {
      const v = [new Vector3(...a).applyMatrix4(this.m), new Vector3(...b).applyMatrix4(this.m)]
      const e = this.m.elements
      if (Math.abs(e[0] * e[2]) < 1e-6) {
        solid = this.solids.length
        this.solids.push([Math.min(v[0].x, v[1].x), Math.min(v[0].y, v[1].y), Math.min(v[0].z, v[1].z), Math.max(v[0].x, v[1].x), Math.max(v[0].y, v[1].y), Math.max(v[0].z, v[1].z)])
      }
    }
    const lines = (len) => {
      const L = []
      if (!r) L.push(0, 1)
      else {
        for (let k = 0; k <= seg; k++) L.push((r * (1 - Math.cos((k / seg) * Math.PI / 2)) * 0 + r * (k / seg)) / len)
        const n = wrinkle ? Math.max(4, Math.min(26, Math.round(len / 0.055))) : puff ? 6 : 1
        for (let k = 1; k < n; k++) L.push(r / len + (1 - (2 * r) / len) * (k / n))
        for (let k = seg; k >= 0; k--) L.push(1 - (r * (k / seg)) / len)
      }
      return L
    }
    const faces = [['+x', 0, 1], ['-x', 0, -1], ['+y', 1, 1], ['-y', 1, -1], ['+z', 2, 1], ['-z', 2, -1]]
    for (const [name, ax, sg] of faces) {
      if (opts.skip?.includes(name)) continue
      const ua = ax === 0 ? 2 : 0, va = ax === 1 ? 2 : 1
      const us = lines(s[ua]), vs = lines(s[va])
      // cross(u, v) direction decides winding
      const cross = (ua === 0 && va === 1) ? 1 : (ua === 2 && va === 1) ? -1 : -1
      this.grid(mat, us, vs, s[ua], s[va], (u, v) => {
        const q = [0, 0, 0]
        q[ax] = sg * H[ax]; q[ua] = (u * 2 - 1) * H[ua]; q[va] = (v * 2 - 1) * H[va]
        const inner = q.map((x, i) => Math.min(H[i] - r, Math.max(-(H[i] - r), x)))
        let n = q.map((x, i) => x - inner[i])
        const l = Math.hypot(...n)
        n = l > 1e-9 ? n.map((x) => x / l) : [0, 1, 2].map((i) => (i === ax ? sg : 0))
        let p = r ? inner.map((x, i) => x + n[i] * r) : q
        if (puff) {
          const f = [0, 1, 2].map((i) => 1 - (q[i] / H[i]) ** 2)
          const amt = puff * (ax === 0 ? f[1] * f[2] : ax === 1 ? f[0] * f[2] : f[0] * f[1])
          p = p.map((x, i) => x + (i === ax ? sg * amt : 0))
          const t = [0, 0, 0]; const du = -2 * (q[ua] / H[ua]), dv = -2 * (q[va] / H[va])
          t[ua] = -du * puff * f[va] / H[ua]; t[va] = -dv * puff * f[ua] / H[va]
          n = n.map((x, i) => x + t[i]); const m = Math.hypot(...n); n = n.map((x) => x / m)
        }
        if (wrinkle) {
          const at = (q) => creases(q[0] + wo[0], q[1] + wo[1], q[2] + wo[2]), e = 0.008, h = at(p)
          const gr = [0, 1, 2].map((i) => { const q = [...p]; q[i] += e; return (at(q) - h) / e }), d = gr[0] * n[0] + gr[1] * n[1] + gr[2] * n[2]
          p = p.map((x, i) => x + n[i] * h * wrinkle)
          n = n.map((x, i) => x - wrinkle * (gr[i] - d * n[i])); const m = Math.hypot(...n); n = n.map((x) => x / m)
        }
        return { p: p.map((x, i) => x + c[i]), n }
      }, {
        color: opts.color, solid, flip: cross * sg < 0,
        uv: (u, v, p) => {
          const size = def.size || [1, 1]
          let q = p
          if (world) { const w = new Vector3(...p).applyMatrix4(this.m); q = [w.x, w.y, w.z] }
          let A = q[ua], B = q[va]
          if (grain === ua && !opts.noswap && !world) [A, B] = [B, A]
          if (opts.fit) return [ax === 2 ? (sg > 0 ? u : 1 - u) : (sg > 0 ? 1 - u : u), 1 - v]
          if (def.swap) [A, B] = [B, A]
          return [A / size[0] + ou, (world && va === 1 ? -B : B) / size[1] + ov]
        },
      })
    }
  }

  /** Surface of revolution around Y. profile: [[radius, y], ...] bottom to top. */
  lathe(mat, x, y, z, profile, { seg = 24, color, sy = 1 } = {}) {
    const size = this.materials[mat]?.size || [1, 1], ou = rand(0, 7)
    const L = [0]
    for (let i = 1; i < profile.length; i++) L.push(L[i - 1] + Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]))
    const T = L[L.length - 1], R = Math.max(...profile.map((p) => p[0]))
    const N = profile.map((_, i) => {
      const a = profile[Math.max(0, i - 1)], b = profile[Math.min(profile.length - 1, i + 1)]
      const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1
      return [dy / l, -dx / l]
    })
    const us = Array.from({ length: seg + 1 }, (_, i) => i / seg)
    this.grid(mat, us, L.map((l) => l / T), Math.PI * 2 * R * 0.7, T, (u, v, i, j) => {
      const t = u * Math.PI * 2, [r, h] = profile[j], [nr, ny] = N[j]
      return { p: [x + Math.cos(t) * r, y + h * sy, z + Math.sin(t) * r], n: [Math.cos(t) * nr, ny, Math.sin(t) * nr] }
    }, {
      color, flip: true,
      // Flat tops and bases get straight grain; sides wrap around.
      uv: (u, v, p) => (N[Math.max(0, L.findIndex((l) => l / T >= v - 1e-9))][1] ** 2 > 0.6 ? [(p[0] - x) / size[0] + ou, (p[2] - z) / size[1]] : [(u * Math.PI * 2 * R) / size[0] + ou, (v * T) / size[1]]),
    })
  }
  cyl(mat, x, y, z, r, h, o = {}) {
    const e = Math.min(0.004, r * 0.2, h * 0.2), r2 = o.r2 ?? r
    this.lathe(mat, x, y, z, [[0.0001, 0], [r - e, 0], [r - e, 0], [r, e], [r, e], [r2, h - e], [r2, h - e], [r2 - e, h], [r2 - e, h], [0.0001, h]], o)
  }
  ball(mat, x, y, z, r, o = {}) {
    const n = o.rings || 10
    this.lathe(mat, x, y, z, Array.from({ length: n + 1 }, (_, i) => { const t = (i / n) * Math.PI; return [Math.max(0.0001, Math.sin(t) * r), -Math.cos(t) * r * (o.flat || 1)] }), o)
  }

  tube(mat, pts, r, { seg = 8, steps, color, r2 } = {}) {
    const c = new CatmullRomCurve3(pts.map((p) => new Vector3(...p)))
    const size = this.materials[mat]?.size || [1, 1], ou = rand(0, 7)
    const n = steps || Math.max(6, pts.length * 4), fr = c.computeFrenetFrames(n), len = c.getLength()
    this.grid(mat, Array.from({ length: seg + 1 }, (_, i) => i / seg), Array.from({ length: n + 1 }, (_, i) => i / n), Math.PI * 2 * r, len, (u, v, i, j) => {
      const q = c.getPointAt(v), a = u * Math.PI * 2, R = r + ((r2 ?? r) - r) * v
      const d = fr.normals[j].clone().multiplyScalar(Math.cos(a)).add(fr.binormals[j].clone().multiplyScalar(Math.sin(a)))
      return { p: q.addScaledVector(d, R).toArray(), n: d.toArray() }
    }, { color, uv: (u, v) => [(u * Math.PI * 2 * r) / size[0] + ou, (v * len) / size[1]] })
  }

  /** Scatter cushion standing in the XY plane, centred on x = 0, base at y = 0. `chop` dents the top edge. */
  pillow(mat, w, h, t, { color, chop = 0.05, n = 12 } = {}) {
    const def = this.materials[mat], size = def.size || [1, 1], ou = rand(0, 7), k = rand(0, 40)
    const lines = Array.from({ length: n + 1 }, (_, i) => 0.5 - 0.5 * Math.cos((i / n) * Math.PI) * (0.55 + 0.45 * Math.abs(Math.cos((i / n) * Math.PI))))
    const f = (u, v, sg) => {
      const a = u * 2 - 1, b = v * 2 - 1, ea = 1 - a * a, eb = 1 - b * b
      // Edges pull in between the corners as a filled cover does.
      const x = a * (w / 2) * (1 - 0.075 * eb), y = h / 2 + b * (h / 2) * (1 - 0.075 * ea) - chop * h * Math.exp(-((a / 0.28) ** 2)) * Math.max(0, b) ** 2
      const swell = (ea * eb) ** 0.42, fold = creases(x * 1.6 + k, y * 1.6, sg * 3 + k) * 0.05 * (ea * eb) ** 0.3
      return [x, y, sg * (t / 2) * (swell * (1 - 0.3 * chop * 6 * Math.exp(-((a / 0.24) ** 2)) * Math.max(0, b)) + fold)]
    }
    for (const sg of [1, -1]) this.grid(mat, lines, lines, w, h, (u, v) => {
      const e = 0.012, c = (x) => Math.min(1 - e, Math.max(e, x)), U = c(u), V = c(v)
      const a = f(U + e, V, sg), b = f(U - e, V, sg), p = f(U, V + e, sg), q = f(U, V - e, sg), du = a.map((x, i) => x - b[i]), dv = p.map((x, i) => x - q[i])
      let m = [du[1] * dv[2] - du[2] * dv[1], du[2] * dv[0] - du[0] * dv[2], du[0] * dv[1] - du[1] * dv[0]].map((x) => x * sg); const l = Math.hypot(...m)
      return { p: f(u, v, sg), n: m.map((x) => x / l) }
    }, { color, uv: (u, v) => [(u * w) / size[0] + ou, (v * h) / size[1] + sg * 0.3] })
  }

  /** Place an imported model. Its light is baked per vertex instead of in the lightmap. */
  model(name, x, y, z, { s = 1, rot = 0 } = {}) {
    const parts = this.models[name]; if (!parts) throw new Error(`Unknown model ${name}`)
    this.at(x, y, z, rot, () => { for (const p of parts) this.patch({ pos: p.pos.map((v) => v * s), nrm: p.nrm, uv: p.uv, lm: new Float32Array((p.pos.length / 3) * 2), idx: p.idx, w: 0, h: 0, mat: p.mat }) })
  }


  /** Flat shape (optional holes) extruded along +Z from z0 to z1. pts are [x, y]. */
  plate(mat, pts, holes, z0, z1, { color, edges = true } = {}) {
    const def = this.materials[mat], size = def.size || [1, 1]
    const V = (a) => a.map((p) => new Vector2(p[0], p[1]))
    let outer = V(pts), hs = holes.map(V)
    if (ShapeUtils.isClockWise(outer)) outer.reverse()
    hs.forEach((h) => { if (!ShapeUtils.isClockWise(h)) h.reverse() })
    const tri = ShapeUtils.triangulateShape(outer, hs), all = outer.concat(...hs)
    const xs = all.map((p) => p.x), ys = all.map((p) => p.y)
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
    this.patch({
      mat, color, w: x1 - x0, h: y1 - y0, idx: tri.flat(),
      pos: all.flatMap((p) => [p.x, p.y, z1]), nrm: all.flatMap(() => [0, 0, 1]),
      uv: all.flatMap((p) => [p.x / size[0], -p.y / size[1]]), lm: all.flatMap((p) => [(p.x - x0) / (x1 - x0), (p.y - y0) / (y1 - y0)]),
    })
    if (!edges) return
    for (const loop of [outer, ...hs]) {
      const acc = [0]
      for (let i = 0; i < loop.length; i++) { const a = loop[i], b = loop[(i + 1) % loop.length]; acc.push(acc[i] + Math.hypot(b.x - a.x, b.y - a.y)) }
      const T = acc[acc.length - 1], n = loop.length
      const pos = [], nrm = [], uv = [], lm = [], idx = []
      for (let i = 0; i < n; i++) {
        const a = loop[i], b = loop[(i + 1) % n], l = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = (b.y - a.y) / l, ny = -(b.x - a.x) / l, k = pos.length / 3
        for (const [p, t] of [[a, acc[i]], [b, acc[i + 1]]]) for (const z of [z0, z1]) { pos.push(p.x, p.y, z); nrm.push(nx, ny, 0); uv.push(z / size[0], t / size[1]); lm.push(t / T, (z - z0) / (z1 - z0)) }
        idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3)
      }
      this.patch({ mat, color, w: T, h: z1 - z0, pos, nrm, uv, lm, idx })
    }
  }

  /** Gathered curtain hanging in the XY plane at local z = 0, from x0 to x1. */
  curtain(mat, x0, x1, y0, y1, { folds = 12, depth = 0.05, color } = {}) {
    const n = Math.round(folds * 11), w = x1 - x0, def = this.materials[mat], size = def.size || [1, 1]
    const off = rand(0, 6)
    const f = (u, v) => {
      const flare = 0.72 + 0.4 * (1 - v), t = (u + 0.018 * Math.sin(u * 23 + off) * (1.3 - v)) * folds * Math.PI * 2 + off
      const zz = (Math.sin(t) + 0.3 * Math.sin(t * 2.1 + 1) + 0.35 * noise3(u * folds * 0.7 + off, v * 1.5, 3) * (1 - v)) * depth * flare
      return [x0 + u * w + Math.cos(t) * 0.006, y0 + v * (y1 - y0), zz]
    }
    this.grid(mat, Array.from({ length: n + 1 }, (_, i) => i / n), [0, 0.25, 0.5, 0.75, 1], w * 1.4, y1 - y0, (u, v) => {
      const e = 1e-3, a = f(u - e, v), b = f(u + e, v), nx = -(b[2] - a[2]), nz = b[0] - a[0], l = Math.hypot(nx, nz)
      return { p: f(u, v), n: [nx / l, 0, nz / l] }
    }, { color, uv: (u, v) => [u * w * 1.4 / size[0], v * (y1 - y0) / size[1]] })
  }

  /** One curved leaf from base point, heading yaw, rising then drooping. */
  leaf(mat, x, y, z, yaw, len, wid, lift, droop, color) {
    const n = 5, dir = [Math.cos(yaw), Math.sin(yaw)], side = [-dir[1], dir[0]]
    this.grid(mat, [0, 0.5, 1], Array.from({ length: n + 1 }, (_, i) => i / n), wid, len, (u, v) => {
      const s = (u * 2 - 1) * wid * 0.5 * Math.sin(Math.PI * Math.min(1, 0.08 + v * 0.92)) ** 0.8, d = v * len * Math.cos(lift)
      const hh = Math.sin(lift) * v * len - droop * v * v * len - Math.abs(u * 2 - 1) * -0.12 * wid
      return { p: [x + dir[0] * d + side[0] * s, y + hh, z + dir[1] * d + side[1] * s], n: [-dir[0] * 0.3 + side[0] * (u - 0.5) * -0.7, 0.9, -dir[1] * 0.3 + side[1] * (u - 0.5) * -0.7] }
    }, { color, flip: true })
  }

  /* ---------- non-visible scene data ---------- */
  collide(a, b) {
    const p = new Vector3(...a).applyMatrix4(this.m), q = new Vector3(...b).applyMatrix4(this.m)
    this.colliders.push([Math.min(p.x, q.x), Math.min(p.y, q.y), Math.min(p.z, q.z), Math.max(p.x, q.x), Math.max(p.y, q.y), Math.max(p.z, q.z)])
  }
  /** Round spotlight. `power` is intensity; angle in degrees (half cone). */
  spot(x, y, z, power = 7, { angle = 42, soft = 26, color = WARM, dir = [0, -1, 0], size = 0.035 } = {}) {
    const p = new Vector3(x, y, z).applyMatrix4(this.m), d = new Vector3(...dir).transformDirection(this.m)
    this.lights.push({ t: 0, p: p.toArray(), d: d.toArray(), c: color.map((k) => k * power), cos0: Math.cos((angle * Math.PI) / 180), cos1: Math.cos(((angle - soft) * Math.PI) / 180), size })
  }
  /** Emissive rectangle: centre, half-vectors u & v, facing cross(u, v). */
  glow(c, u, v, radiance, color = LED) {
    const M = this.m, C = new Vector3(...c).applyMatrix4(M)
    const U = new Vector3(...u).applyMatrix4(M).sub(new Vector3().applyMatrix4(M)), V = new Vector3(...v).applyMatrix4(M).sub(new Vector3().applyMatrix4(M))
    const n = U.clone().cross(V), area = n.length() * 4; n.normalize()
    this.lights.push({ t: 1, p: C.toArray(), u: U.toArray(), v: V.toArray(), d: n.toArray(), area, c: color.map((k) => k * radiance) })
  }
  /** Window opening that lets sky light in; n points into the room. */
  portal(c, u, v, tint = 0.85) {
    const n = new Vector3(...u).cross(new Vector3(...v)), area = n.length() * 4; n.normalize()
    this.portals.push({ p: c, u, v, d: n.toArray(), area, tint })
  }
}
export const WARM = [1, 0.85, 0.67]
export const LED = [1, 0.79, 0.53]
