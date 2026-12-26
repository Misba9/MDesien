/**
 * Multi-threaded CPU lightmapper: BVH ray tracing with direct area / spot / sky
 * lighting plus several gathered diffuse bounces (this includes ambient occlusion).
 * Values stored are irradiance / PI. Direct sun is NOT stored: the viewer renders it
 * in real time with a static shadow map, but its bounce light is baked here.
 */
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import os from 'node:os'

/* ================= shared tracing code ================= */
function makeTracer(d) {
  const { nodes, order, tv } = d
  const stack = new Int32Array(96)
  const hit = { t: 0, i: -1, u: 0, v: 0, back: false }
  /** any = occlusion query */
  function trace(ox, oy, oz, dx, dy, dz, tmax, any) {
    const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz
    let sp = 0, best = tmax; hit.i = -1; stack[sp++] = 0
    while (sp) {
      const o = stack[--sp] * 8
      let a = (nodes[o] - ox) * ix, b = (nodes[o + 3] - ox) * ix, lo = a < b ? a : b, hi = a < b ? b : a
      a = (nodes[o + 1] - oy) * iy; b = (nodes[o + 4] - oy) * iy
      if (a > b) { const t = a; a = b; b = t } if (a > lo) lo = a; if (b < hi) hi = b
      a = (nodes[o + 2] - oz) * iz; b = (nodes[o + 5] - oz) * iz
      if (a > b) { const t = a; a = b; b = t } if (a > lo) lo = a; if (b < hi) hi = b
      if (hi < (lo > 0 ? lo : 0) || lo > best) continue
      const n = nodes[o + 7]
      if (n > 0) {
        for (let k = nodes[o + 6], e = k + n; k < e; k++) {
          const t = order[k], q = t * 9
          const ax = tv[q], ay = tv[q + 1], az = tv[q + 2], e1x = tv[q + 3], e1y = tv[q + 4], e1z = tv[q + 5], e2x = tv[q + 6], e2y = tv[q + 7], e2z = tv[q + 8]
          const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x
          const det = e1x * px + e1y * py + e1z * pz
          if (det > -1e-12 && det < 1e-12) continue
          const inv = 1 / det, sx = ox - ax, sy = oy - ay, sz = oz - az
          const u = (sx * px + sy * py + sz * pz) * inv
          if (u < 0 || u > 1) continue
          const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x
          const v = (dx * qx + dy * qy + dz * qz) * inv
          if (v < 0 || u + v > 1) continue
          const tt = (e2x * qx + e2y * qy + e2z * qz) * inv
          if (tt > 1e-5 && tt < best) { best = tt; hit.i = t; hit.t = tt; hit.u = u; hit.v = v; hit.back = det < 0; if (any) return true }
        }
      } else {
        const l = nodes[o + 6], ax = -n | 0, near = (ax === 0 ? dx : ax === 1 ? dy : dz) > 0
        // children are l and l + 1; visit the near one first
        if (near) { stack[sp++] = l + 1; stack[sp++] = l } else { stack[sp++] = l; stack[sp++] = l + 1 }
      }
    }
    return hit.i >= 0
  }
  return { trace, hit }
}

/* ================= worker ================= */
if (!isMainThread && workerData?.lightmapWorker) {
  const d = workerData, { size, tPos, tNrm, tIdx, tFlag, art, sky, sun, ind, out, cursor, triUv, triFlag, lights, portals, env, valid } = d
  const { trace, hit } = makeTracer(d)
  const fr = (x) => x - Math.floor(x)
  const hash = (i, k) => { let h = Math.imul(i ^ (k * 0x9e3779b1), 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return (h >>> 0) / 4294967296 }
  const EPS = 0.0015, CLAMP = 3.2

  function direct(t, P, N, sgn, w) {
    const i3 = t * 3
    const nx = N[i3] * sgn, ny = N[i3 + 1] * sgn, nz = N[i3 + 2] * sgn
    const x = P[i3] + nx * EPS, y = P[i3 + 1] + ny * EPS, z = P[i3 + 2] + nz * EPS
    for (let li = 0; li < lights.length; li++) {
      const L = lights[li], lx = L.p[0] - x, ly = L.p[1] - y, lz = L.p[2] - z, d2 = lx * lx + ly * ly + lz * lz
      if (L.t === 0) {
        if (L.max / d2 < 0.004) continue
        const l = Math.sqrt(d2), cs = -(lx * L.d[0] + ly * L.d[1] + lz * L.d[2]) / l
        if (cs <= L.cos0) continue
        const cn = (lx * nx + ly * ny + lz * nz) / l
        if (cn <= 0) continue
        let f = Math.min(1, (cs - L.cos0) / (L.cos1 - L.cos0)); f = f * f * (3 - 2 * f)
        let vis = 0; const S = d.shadow
        for (let s = 0; s < S; s++) {
          const a = (s + hash(t, li * 7 + 1)) / S * 6.2832, r = L.size * Math.sqrt((s + 0.5) / S)
          const qx = lx + Math.cos(a) * r, qy = ly, qz = lz + Math.sin(a) * r, ql = Math.hypot(qx, qy, qz)
          if (!trace(x, y, z, qx / ql, qy / ql, qz / ql, ql - 0.02, true)) vis++
        }
        if (!vis) continue
        const e = (f * cn * vis) / S / Math.max(d2, 0.004) / Math.PI * w
        art[i3] += L.c[0] * e; art[i3 + 1] += L.c[1] * e; art[i3 + 2] += L.c[2] * e
      } else {
        const reach = L.reach
        if (d2 > reach * reach) continue
        if (-(lx * L.d[0] + ly * L.d[1] + lz * L.d[2]) <= -0.0) { if (L.hl < 0.05) continue }
        const K = 12, j = hash(t, li * 7 + 2); let sum = 0, best = [], wt = []
        const long = L.uLong, ax = long ? L.u : L.v, H = L.hl
        // Spread samples by angle, not length: a long strip close to a surface is otherwise blotchy.
        const t0 = -(lx * ax[0] + ly * ax[1] + lz * ax[2]) / H, h = Math.sqrt(Math.max(d2 - t0 * t0, 0.0004))
        const th0 = Math.atan((-H - t0) / h), dth = Math.atan((H - t0) / h) - th0
        for (let s = 0; s < K; s++) {
          const tan = Math.tan(th0 + ((s + j) / K) * dth), pw = (dth * h * (1 + tan * tan)) / (2 * H)
          const a = Math.max(-1, Math.min(1, (t0 + h * tan) / H)), b = (hash(t, li * 7 + 3 + s) * 2 - 1)
          const U = long ? a : b, V = long ? b : a
          const qx = lx + L.u[0] * U + L.v[0] * V, qy = ly + L.u[1] * U + L.v[1] * V, qz = lz + L.u[2] * U + L.v[2] * V
          const q2 = qx * qx + qy * qy + qz * qz, ql = Math.sqrt(q2)
          const cl = -(qx * L.d[0] + qy * L.d[1] + qz * L.d[2]) / ql, cn = (qx * nx + qy * ny + qz * nz) / ql
          if (cl <= 0 || cn <= 0) continue
          const e = (pw * cl * cn) / Math.max(q2, 0.0008); sum += e; best.push([qx / ql, qy / ql, qz / ql, ql]); wt.push(e)
        }
        const pow = (L.max * L.area * sum) / K / Math.PI
        if (pow < 0.0008) continue
        let vis = 0, tot = 0; const step = Math.max(1, Math.floor(best.length / d.shadow))
        for (let s = 0; s < best.length; s += step) { const q = best[s]; tot += wt[s]; if (!trace(x, y, z, q[0], q[1], q[2], q[3] - 0.004, true)) vis += wt[s] }
        if (!vis) continue
        const e = (L.area * sum * (vis / tot)) / K / Math.PI * w
        art[i3] += L.c[0] * e; art[i3 + 1] += L.c[1] * e; art[i3 + 2] += L.c[2] * e
      }
    }
    // sky through window openings
    const G = d.skyGrid
    for (let pi = 0; pi < portals.length; pi++) {
      const L = portals[pi], bx = L.p[0] - x, by = L.p[1] - y, bz = L.p[2] - z
      if (-(bx * L.d[0] + by * L.d[1] + bz * L.d[2]) <= 0) continue
      let r = 0, g = 0, bl = 0
      for (let a = 0; a < G; a++) for (let b = 0; b < G; b++) {
        const U = ((a + hash(t, 900 + pi * 40 + a * G + b)) / G) * 2 - 1, V = ((b + hash(t, 1900 + pi * 40 + a * G + b)) / G) * 2 - 1
        const qx = bx + L.u[0] * U + L.v[0] * V, qy = by + L.u[1] * U + L.v[1] * V, qz = bz + L.u[2] * U + L.v[2] * V
        const q2 = qx * qx + qy * qy + qz * qz, ql = Math.sqrt(q2), cl = -(qx * L.d[0] + qy * L.d[1] + qz * L.d[2]) / ql, cn = (qx * nx + qy * ny + qz * nz) / ql
        if (cl <= 0 || cn <= 0) continue
        if (trace(x, y, z, qx / ql, qy / ql, qz / ql, 60, true)) continue
        // Each sample stands for a piece of the opening, so it cannot act as if it were closer than that piece is wide.
        const k = qy / ql > 0 ? env.sky : env.ground, e = (cl * cn * L.tint) / Math.max(q2, L.area / (G * G))
        r += k[0] * e; g += k[1] * e; bl += k[2] * e
      }
      const e = L.area / (G * G) / Math.PI * w
      sky[i3] += r * e; sky[i3 + 1] += g * e; sky[i3 + 2] += bl * e
    }
    const S = env.sunDir, c = S[0] * nx + S[1] * ny + S[2] * nz
    if (c > 0) {
      let vis = 0
      for (let s = 0; s < 4; s++) { const a = hash(t, 60 + s) * 0.006 - 0.003, b = hash(t, 70 + s) * 0.006 - 0.003; if (!trace(x, y, z, S[0] + a, S[1] + b, S[2] + a - b, 60, true)) vis++ }
      const e = (c * vis) / 4 / Math.PI * w
      sun[i3] += env.sun[0] * e; sun[i3 + 1] += env.sun[1] * e; sun[i3 + 2] += env.sun[2] * e
    }
  }

  const acc = new Float64Array(6)
  function gather(t, rays, pass) {
    const i3 = t * 3, px = tPos[i3], py = tPos[i3 + 1], pz = tPos[i3 + 2], r1 = hash(t, pass * 3 + 11), r2 = hash(t, pass * 3 + 12), two = tFlag[t] & 2
    acc.fill(0); let back = 0
    for (let s = 0; s < rays; s++) {
      const sg = two && s & 1 ? -1 : 1
      const nx = tNrm[i3] * sg, ny = tNrm[i3 + 1] * sg, nz = tNrm[i3 + 2] * sg
      const u = fr(r1 + (s + 1) * 0.7548776662466927), v = fr(r2 + (s + 1) * 0.5698402909980532)
      const r = Math.sqrt(u), a = v * 6.283185307, lx = r * Math.cos(a), ly = r * Math.sin(a), lz = Math.sqrt(1 - u)
      const sn = nz >= 0 ? 1 : -1, A = -1 / (sn + nz), B = nx * ny * A
      const dx = lx * (1 + sn * nx * nx * A) + ly * B + lz * nx, dy = lx * sn * B + ly * (sn + ny * ny * A) + lz * ny, dz = -lx * sn * nx - ly * ny + lz * nz
      const ox = px + nx * EPS, oy = py + ny * EPS, oz = pz + nz * EPS
      if (trace(ox, oy, oz, dx, dy, dz, 1e4, false)) {
        const h = hit.i
        if (hit.back && !(triFlag[h] & 1)) { back++; continue }
        const q = h * 6, w = 1 - hit.u - hit.v
        const X = (triUv[q] * w + triUv[q + 2] * hit.u + triUv[q + 4] * hit.v) | 0, Y = (triUv[q + 1] * w + triUv[q + 3] * hit.u + triUv[q + 5] * hit.v) | 0
        const o = (Y * size + X) * 6
        // Clamp single very bright hits (sun patches): they cause blotches, not visible light.
        for (let k = 0; k < 6; k += 3) { const m = Math.max(out[o + k], out[o + k + 1], out[o + k + 2]), f = m > CLAMP ? CLAMP / m : 1; for (let c = 0; c < 3; c++) acc[k + c] += out[o + k + c] * f }
      } else {
        let through = false
        for (const L of portals) {
          const dn = dx * L.d[0] + dy * L.d[1] + dz * L.d[2]
          if (dn >= 0) continue
          const T = ((L.p[0] - ox) * L.d[0] + (L.p[1] - oy) * L.d[1] + (L.p[2] - oz) * L.d[2]) / dn
          if (T <= 0) continue
          const hx = ox + dx * T - L.p[0], hy = oy + dy * T - L.p[1], hz = oz + dz * T - L.p[2]
          if (Math.abs((hx * L.u[0] + hy * L.u[1] + hz * L.u[2]) / L.uu) <= 1 && Math.abs((hx * L.v[0] + hy * L.v[1] + hz * L.v[2]) / L.vv) <= 1) { through = true; break }
        }
        if (!through) { const k = dy > 0 ? env.sky : env.ground; for (let c = 0; c < 3; c++) { acc[c] += k[c] * env.day.sky; acc[c + 3] += k[c] * env.evening.sky * env.eveTint[c] } }
      }
    }
    const o = t * 6
    for (let k = 0; k < 6; k++) ind[o + k] = acc[k] / rays
    if (back / rays > 0.35) valid[t] = 0
  }

  parentPort.on('message', (m) => {
    const N = tIdx.length, C = 2048
    for (;;) {
      const s = Atomics.add(cursor, 0, C)
      if (s >= N) break
      for (let i = s, e = Math.min(N, s + C); i < e; i++) {
        const t = tIdx[i]
        if (m.kind === 'direct') { if (tFlag[t] & 2) { direct(t, tPos, tNrm, 1, 0.55); direct(t, tPos, tNrm, -1, 0.55) } else direct(t, tPos, tNrm, 1, 1) } else gather(t, m.rays, m.pass)
      }
    }
    parentPort.postMessage('done')
  })
}

/* ================= main ================= */
const shared = (T, n) => new T(new SharedArrayBuffer(n * T.BYTES_PER_ELEMENT))

function buildBVH(tv, n) {
  const cen = new Float32Array(n * 3), bb = new Float32Array(n * 6)
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
    const a = tv[i * 9 + k], b = a + tv[i * 9 + 3 + k], c = a + tv[i * 9 + 6 + k], lo = Math.min(a, b, c), hi = Math.max(a, b, c)
    bb[i * 6 + k] = lo; bb[i * 6 + 3 + k] = hi; cen[i * 3 + k] = (lo + hi) / 2
  }
  const order = shared(Uint32Array, n); for (let i = 0; i < n; i++) order[i] = i
  const nodes = shared(Float32Array, n * 2 * 8); let count = 1
  const B = 16
  const area = (m) => { const x = m[3] - m[0], y = m[4] - m[1], z = m[5] - m[2]; return x < 0 ? 0 : x * y + y * z + z * x }
  const empty = () => [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]
  const grow = (m, i) => { for (let k = 0; k < 3; k++) { if (bb[i * 6 + k] < m[k]) m[k] = bb[i * 6 + k]; if (bb[i * 6 + 3 + k] > m[3 + k]) m[3 + k] = bb[i * 6 + 3 + k] } }
  const merge = (a, b) => { for (let k = 0; k < 3; k++) { a[k] = Math.min(a[k], b[k]); a[k + 3] = Math.max(a[k + 3], b[k + 3]) } }
  const todo = [[0, 0, n]]
  while (todo.length) {
    const [id, s, e] = todo.pop(), m = empty(), cm = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]
    for (let i = s; i < e; i++) { grow(m, order[i]); for (let k = 0; k < 3; k++) { const c = cen[order[i] * 3 + k]; if (c < cm[k]) cm[k] = c; if (c > cm[k + 3]) cm[k + 3] = c } }
    for (let k = 0; k < 6; k++) nodes[id * 8 + k] = m[k] + (k < 3 ? -1e-5 : 1e-5)
    let ax = -1, cut = 0, cost = (e - s) * area(m)
    if (e - s > 2) for (let k = 0; k < 3; k++) {
      const w = cm[k + 3] - cm[k]; if (w < 1e-7) continue
      const bins = Array.from({ length: B }, () => ({ n: 0, m: empty() }))
      for (let i = s; i < e; i++) { const q = Math.min(B - 1, ((cen[order[i] * 3 + k] - cm[k]) / w * B) | 0); bins[q].n++; grow(bins[q].m, order[i]) }
      const R = Array(B); let acc = empty(), c = 0
      for (let q = B - 1; q > 0; q--) { merge(acc, bins[q].m); c += bins[q].n; R[q] = c * area(acc) }
      acc = empty(); c = 0
      for (let q = 0; q < B - 1; q++) { merge(acc, bins[q].m); c += bins[q].n; const C = c * area(acc) + R[q + 1] + area(m) * 0.6; if (c && c < e - s && C < cost) { cost = C; ax = k; cut = q } }
    }
    if (ax < 0 && e - s <= 8) { nodes[id * 8 + 6] = s; nodes[id * 8 + 7] = e - s; continue }
    let mid
    if (ax < 0) { mid = (s + e) >> 1; ax = 0 } else {
      const w = cm[ax + 3] - cm[ax]; let i = s, j = e - 1
      while (i <= j) { const q = Math.min(B - 1, ((cen[order[i] * 3 + ax] - cm[ax]) / w * B) | 0); if (q <= cut) i++; else { const t = order[i]; order[i] = order[j]; order[j--] = t } }
      mid = i
    }
    const l = count; count += 2; nodes[id * 8 + 6] = l; nodes[id * 8 + 7] = -ax
    todo.push([l, s, mid], [l + 1, mid, e])
  }
  return { nodes, order }
}

/** Drop faces buried inside another solid, then pack all charts into the atlas. */
export function layoutCharts(b, size) {
  const S = b.solids
  const buried = (p) => {
    if (p.solid == null) return false
    const pts = [], n = p.pos.length / 3
    for (let i = 0; i < n; i++) pts.push([p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2]])
    const c = pts.reduce((a, q) => a.map((x, k) => x + q[k] / n), [0, 0, 0])
    // face normal from the mean, shrink samples towards the centre
    let N = [0, 0, 0]; for (let i = 0; i < p.nrm.length; i++) N[i % 3] += p.nrm[i]
    const l = Math.hypot(...N) || 1; N = N.map((x) => x / l)
    const q = [...pts, c].map((v) => v.map((x, k) => x + (c[k] - x) * 0.02 + N[k] * 0.004))
    return S.some((s, i) => i !== p.solid && q.every((v) => v[0] > s[0] && v[0] < s[3] && v[1] > s[1] && v[1] < s[4] && v[2] > s[2] && v[2] < s[5]))
  }
  b.patches = b.patches.filter((p) => !buried(p))
  const baked = b.patches.filter((p) => !b.materials[p.mat].nobake && !p.vlit)
  const weight = (p) => (p.room === 'outside' ? 0.12 : p.mat === 'ceiling' ? 0.6 : p.mat.startsWith('paint') ? 0.8 : p.detail ? 0.9 : p.mat === 'black' ? 0.6 : /drape|sheer/.test(p.mat) ? 0.45 : p.w * p.h < 0.4 ? 1.1 : 1)
  const pack = (den) => {
    for (const p of baked) { const k = den * weight(p); p.cw = Math.max(2, Math.min(size - 4, Math.round(p.w * k) + 1)); p.ch = Math.max(2, Math.min(size - 4, Math.round(p.h * k) + 1)); p.rot = p.ch > p.cw; if (p.rot) [p.cw, p.ch] = [p.ch, p.cw] }
    const L = [...baked].sort((a, c) => c.ch - a.ch || c.cw - a.cw), shelves = []
    let y = 1
    for (const p of L) {
      let s = shelves.find((q) => q.x + p.cw + 2 <= size && p.ch <= q.h && p.ch > q.h * 0.72 - 1) || shelves.find((q) => q.x + p.cw + 2 <= size && p.ch <= q.h && y + p.ch > size * 0.94)
      if (!s) { if (y + p.ch + 2 > size) return false; s = { x: 1, y, h: p.ch }; shelves.push(s); y += p.ch + 2 }
      p.cx = s.x; p.cy = s.y; s.x += p.cw + 2
    }
    return true
  }
  let lo = 4, hi = 200
  for (let i = 0; i < 13; i++) { const m = (lo + hi) / 2; pack(m) ? (lo = m) : (hi = m) }
  pack(lo)
  for (const p of b.patches) {
    p.uv1 = new Float32Array(p.lm.length)
    if (p.cw && !p.vlit) for (let i = 0; i < p.lm.length; i += 2) {
      const [u, v] = p.rot ? [p.lm[i + 1], p.lm[i]] : [p.lm[i], p.lm[i + 1]]
      p.uv1[i] = p.cx + 0.5 + u * (p.cw - 1); p.uv1[i + 1] = p.cy + 0.5 + v * (p.ch - 1) // in texels
    }
  }
  return { density: lo, baked }
}

export async function bake(b, baked, albedo, env, { size, rays, bounceRays, shadow, skyGrid, log = console.log }) {
  // Vertices of imported models are lit too. They are stored as extra texels behind the atlas.
  const A = size * size, models = b.patches.filter((p) => p.vlit)
  let T = A; for (const p of models) { p.first = T; T += p.pos.length / 3 }
  // --- triangles
  const occ = b.patches.filter((p) => { const m = b.materials[p.mat]; return !m.nobake && !m.noocclude && (!p.node || p.node.name === 'door_main') })
  const n = occ.reduce((a, p) => a + p.idx.length / 3, 0)
  const tv = shared(Float32Array, n * 9), triUv = shared(Float32Array, n * 6), triFlag = shared(Uint8Array, n)
  let k = 0
  for (const p of occ) for (let i = 0; i < p.idx.length; i += 3, k++) {
    const [a, c, d] = [p.idx[i], p.idx[i + 1], p.idx[i + 2]]
    for (let j = 0; j < 3; j++) { tv[k * 9 + j] = p.pos[a * 3 + j]; tv[k * 9 + 3 + j] = p.pos[c * 3 + j] - p.pos[a * 3 + j]; tv[k * 9 + 6 + j] = p.pos[d * 3 + j] - p.pos[a * 3 + j] }
    if (p.vlit) for (let j = 0; j < 3; j++) { const t = p.first + a; triUv[k * 6 + j * 2] = (t % size) + 0.5; triUv[k * 6 + j * 2 + 1] = Math.floor(t / size) + 0.5 }
    else [a, c, d].forEach((v, j) => { triUv[k * 6 + j * 2] = p.uv1[v * 2]; triUv[k * 6 + j * 2 + 1] = p.uv1[v * 2 + 1] })
    triFlag[k] = b.materials[p.mat].double ? 1 : 0
  }
  let t0 = Date.now(); const bvh = buildBVH(tv, n); log(`  bvh: ${n} triangles in ${Date.now() - t0} ms`)

  // --- texels
  const tPos = shared(Float32Array, T * 3), tNrm = shared(Float32Array, T * 3), tFlag = shared(Uint8Array, T), chart = new Int32Array(A).fill(-1), alb = new Float32Array(T * 3), valid = shared(Uint8Array, T)
  baked.forEach((p, ci) => {
    const a = albedo(p), two = b.materials[p.mat].translucent ? 2 : 0
    // Take samples a few millimetres inside the edge. On the edge itself they lie in the plane of the
    // neighbouring surface, so rays slip past it and pick up light from outdoors.
    const inset = (cells, metres) => Math.min(0.25 * cells, (0.006 * cells) / Math.max(metres, 1e-4))
    const ex = inset(p.cw - 1, p.rot ? p.h : p.w), ey = inset(p.ch - 1, p.rot ? p.w : p.h)
    for (let i = 0; i < p.idx.length; i += 3) {
      const v = [p.idx[i], p.idx[i + 1], p.idx[i + 2]], X = v.map((q) => p.uv1[q * 2] - 0.5), Y = v.map((q) => p.uv1[q * 2 + 1] - 0.5)
      const den = (Y[1] - Y[2]) * (X[0] - X[2]) + (X[2] - X[1]) * (Y[0] - Y[2]); if (Math.abs(den) < 1e-9) continue
      for (let y = Math.max(p.cy, Math.floor(Math.min(...Y))); y <= Math.min(p.cy + p.ch - 1, Math.ceil(Math.max(...Y))); y++) for (let x = Math.max(p.cx, Math.floor(Math.min(...X))); x <= Math.min(p.cx + p.cw - 1, Math.ceil(Math.max(...X))); x++) {
        const w0 = ((Y[1] - Y[2]) * (x - X[2]) + (X[2] - X[1]) * (y - Y[2])) / den, w1 = ((Y[2] - Y[0]) * (x - X[2]) + (X[0] - X[2]) * (y - Y[2])) / den, w2 = 1 - w0 - w1
        if (w0 < -1e-3 || w1 < -1e-3 || w2 < -1e-3) continue
        const t = y * size + x
        const xi = Math.min(Math.max(x, p.cx + ex), p.cx + p.cw - 1 - ex), yi = Math.min(Math.max(y, p.cy + ey), p.cy + p.ch - 1 - ey)
        const s0 = ((Y[1] - Y[2]) * (xi - X[2]) + (X[2] - X[1]) * (yi - Y[2])) / den, s1 = ((Y[2] - Y[0]) * (xi - X[2]) + (X[0] - X[2]) * (yi - Y[2])) / den, s2 = 1 - s0 - s1
        for (let j = 0; j < 3; j++) { tPos[t * 3 + j] = p.pos[v[0] * 3 + j] * s0 + p.pos[v[1] * 3 + j] * s1 + p.pos[v[2] * 3 + j] * s2; tNrm[t * 3 + j] = p.nrm[v[0] * 3 + j] * w0 + p.nrm[v[1] * 3 + j] * w1 + p.nrm[v[2] * 3 + j] * w2; alb[t * 3 + j] = a[j] }
        const l = Math.hypot(tNrm[t * 3], tNrm[t * 3 + 1], tNrm[t * 3 + 2]) || 1; for (let j = 0; j < 3; j++) tNrm[t * 3 + j] /= l
        tFlag[t] = 1 | two; chart[t] = ci; valid[t] = 1
      }
    }
  })
  for (const p of models) {
    const a = albedo(p), two = b.materials[p.mat].translucent ? 2 : 0
    for (let i = 0; i < p.pos.length / 3; i++) { const t = p.first + i; for (let j = 0; j < 3; j++) { tPos[t * 3 + j] = p.pos[i * 3 + j]; tNrm[t * 3 + j] = p.nrm[i * 3 + j]; alb[t * 3 + j] = a[j] } tFlag[t] = 1 | two; valid[t] = 1 }
  }
  let used = 0; for (let t = 0; t < T; t++) if (tFlag[t]) used++
  const tIdx = shared(Uint32Array, used); for (let t = 0, i = 0; t < T; t++) if (tFlag[t]) tIdx[i++] = t
  log(`  texels: ${used} of ${T} (${((used / A) * 100).toFixed(0)}% of atlas)`)

  const art = shared(Float32Array, T * 3), sky = shared(Float32Array, T * 3), sun = shared(Float32Array, T * 3), ind = shared(Float32Array, T * 6), out = shared(Float32Array, T * 6), cursor = shared(Int32Array, 1)
  const lights = b.lights.map((L) => { const max = Math.max(...L.c); if (L.t === 0) return { ...L, max }; const hu = Math.hypot(...L.u), hv = Math.hypot(...L.v); return { ...L, max, uLong: hu > hv, hl: Math.max(hu, hv), reach: Math.max(hu, hv) + Math.sqrt((max * L.area) / Math.PI / 0.004) } })
  const portals = b.portals.map((L) => ({ ...L, uu: L.u.reduce((a, x) => a + x * x, 0), vv: L.v.reduce((a, x) => a + x * x, 0) }))
  const wd = { lightmapWorker: true, size, ...bvh, tv, triUv, triFlag, tPos, tNrm, tFlag, tIdx, art, sky, sun, ind, out, cursor, lights, portals, env, valid, shadow, skyGrid }
  const workers = Array.from({ length: Math.max(1, os.cpus().length - 1) }, () => new Worker(new URL(import.meta.url), { workerData: wd }))
  const run = (msg) => { cursor[0] = 0; return Promise.all(workers.map((w) => new Promise((res, rej) => { w.once('message', res); w.once('error', rej); w.postMessage(msg) }))) }

  t0 = Date.now(); await run({ kind: 'direct' }); log(`  direct light: ${((Date.now() - t0) / 1000).toFixed(1)} s`)
  const D = (t, c, m) => art[t * 3 + c] * m.art + sky[t * 3 + c] * m.sky * (m.tint ? env.eveTint[c] : 1) + sun[t * 3 + c] * m.sun
  const day = env.day, eve = { ...env.evening, tint: true }
  const compose = () => { for (let i = 0; i < used; i++) { const t = tIdx[i]; for (let c = 0; c < 3; c++) { out[t * 6 + c] = (D(t, c, day) + ind[t * 6 + c]) * alb[t * 3 + c]; out[t * 6 + 3 + c] = (D(t, c, eve) + ind[t * 6 + 3 + c]) * alb[t * 3 + c] } } }
  // Curtains are thin and evenly lit, so they are smoothed harder.
  const cloth = Uint8Array.from(baked, (p) => (b.materials[p.mat].translucent ? 1 : 0))
  const ceiling = Uint8Array.from(baked, (p) => (p.mat === 'ceiling' ? 1 : 0))
  const blur = (buf, ch, step, edge, only) => {
    const src = Float32Array.from(buf), W = [0.375, 0.25, 0.0625]
    for (let i = 0; i < used; i++) {
      const t = tIdx[i]; if (t >= A || (only && !only[chart[t]])) continue
      const x = t % size, y = (t / size) | 0, id = chart[t], l0 = src[t * ch] + src[t * ch + 1] + src[t * ch + 2]
      let w = 0; const s = [0, 0, 0, 0, 0, 0]
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const X = x + dx * step, Y = y + dy * step; if (X < 0 || Y < 0 || X >= size || Y >= size) continue
        const q = Y * size + X; if (chart[q] !== id || !valid[q]) continue
        const l = src[q * ch] + src[q * ch + 1] + src[q * ch + 2], k = W[Math.abs(dx)] * W[Math.abs(dy)] * Math.exp(-Math.abs(l - l0) / (edge * (l0 + 0.03)))
        w += k; for (let c = 0; c < ch; c++) s[c] += src[q * ch + c] * k
      }
      if (w > 0) for (let c = 0; c < ch; c++) buf[t * ch + c] = s[c] / w
    }
  }
  blur(sky, 3, 1, 0.8); blur(sky, 3, 2, 0.5); blur(art, 3, 1, 0.35)
  for (const w of [1, 2, 3]) { blur(sky, 3, w, 3, cloth); blur(sun, 3, w, 4, cloth) }
  for (const w of [1, 2]) blur(art, 3, w, 0.9, ceiling) // coves graze the ceiling, which shows every bit of noise
  for (let p = 0; p < bounceRays.length; p++) { compose(); t0 = Date.now(); await run({ kind: 'gather', rays: bounceRays[p], pass: p }); blur(ind, 6, 1, 1.2); blur(ind, 6, 2, 1); log(`  bounce ${p + 1}: ${((Date.now() - t0) / 1000).toFixed(1)} s`) }
  compose(); t0 = Date.now(); await run({ kind: 'gather', rays, pass: 9 }); blur(ind, 6, 1, 0.9); blur(ind, 6, 2, 0.6); blur(ind, 6, 3, 0.4); for (const w of [1, 2, 4]) blur(ind, 6, w, 5, cloth); log(`  final gather (${rays} rays): ${((Date.now() - t0) / 1000).toFixed(1)} s`)
  workers.forEach((w) => w.terminate())

  const result = {}
  for (const [name, m, o] of [['day', { ...day, sun: 0 }, 0], ['evening', { ...eve, sun: 0 }, 3]]) {
    const img = new Float32Array(T * 3), glow = name === 'day' ? env.day.sun * 0.45 : 0, ok = Uint8Array.from(valid)
    for (let i = 0; i < used; i++) { const t = tIdx[i]; for (let c = 0; c < 3; c++) img[t * 3 + c] = D(t, c, m) + ind[t * 6 + o + c] + (glow && t < A && cloth[chart[t]] ? sun[t * 3 + c] * glow : 0) }
    for (let pass = 0; pass < 6; pass++) { // dilate into gutters and invalid texels
      const add = []
      for (let t = 0; t < A; t++) if (!ok[t]) { let w = 0, s = [0, 0, 0]; const x = t % size, y = (t / size) | 0; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const X = x + dx, Y = y + dy, q = Y * size + X; if (X < 0 || Y < 0 || X >= size || Y >= size || q >= A || !ok[q] || (chart[t] >= 0 && chart[q] >= 0 && chart[t] !== chart[q])) continue; w++; for (let c = 0; c < 3; c++) s[c] += img[q * 3 + c] } if (w) add.push([t, s.map((v) => v / w)]) }
      for (const [t, s] of add) { ok[t] = 1; img.set(s, t * 3) }
    }
    // Average neighbouring vertices once to remove sampling noise on foliage.
    for (const p of models) {
      const n = p.pos.length / 3, sum = new Float32Array(n * 3), w = new Float32Array(n), f = p.first
      for (let i = 0; i < p.idx.length; i += 3) for (let j = 0; j < 3; j++) { const a = p.idx[i + j]; for (let q = 0; q < 3; q++) { const c = p.idx[i + q]; if (!valid[f + c]) continue; w[a]++; for (let k = 0; k < 3; k++) sum[a * 3 + k] += img[(f + c) * 3 + k] } }
      ;(p.light ??= {})[name] = Float32Array.from({ length: n * 3 }, (_, i) => (w[(i / 3) | 0] ? sum[i] / w[(i / 3) | 0] : img[f * 3 + i]))
    }
    result[name] = img
  }
  // Typical brightness of every room, used to set the camera exposure while walking.
  result.levels = {}
  for (const [name, m, o] of [['day', day, 0], ['evening', { ...eve }, 3]]) {
    const rooms = {}
    for (let i = 0; i < used; i += 7) { const t = tIdx[i]; if (t >= A || !valid[t] || cloth[chart[t]]) continue; const p = baked[chart[t]]; const l = [0, 1, 2].reduce((a, c) => a + (D(t, c, m) + ind[t * 6 + o + c]) * alb[t * 3 + c] * [0.21, 0.72, 0.07][c], 0); const r = (rooms[p.room] ??= { s: 0, n: 0 }), k = (p.w * p.h) / (p.cw * p.ch); r.s += Math.log(l + 0.02) * k; r.n += k }
    result.levels[name] = Object.fromEntries(Object.entries(rooms).map(([r, v]) => [r, Math.exp(v.s / v.n)]))
  }
  return result
}
