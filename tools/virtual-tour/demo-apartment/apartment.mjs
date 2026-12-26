/**
 * DEMO APARTMENT - a fictional 2 BHK drawn in the M Desien material palette.
 * It is NOT a survey or model of any client property.
 *
 * Plan (metres, X east, Z south, floor at Y = 0):
 *   living 0-7.2 x 0-4.6 | master 7.2-13.4 x 0-4.6
 *   kitchen 0-3.6, dining + entrance 3.6-7.2 x 4.6-9.4
 *   hallway 7.2-11.8 x 4.6-6.0, pooja 11.8-13.4
 *   bathroom 7.2-9.6, bedroom 2 9.6-13.4 x 6.0-9.4 | balcony north of living
 */
import { Builder, rand, WARM } from './geometry.mjs'
import { MATERIALS } from './materials.mjs'

const CH = 2.8 // slab
const FC = 2.6 // underside of false ceiling
const HP = Math.PI / 2

export function buildApartment(models) {
  const b = new Builder(MATERIALS, models)

  /* ================= helpers ================= */
  /** Wall along X at z (centre line), split into a north and a south skin. */
  const wall = (axis, at, from, to, A, B, openings = [], tA = 0.06, tB = 0.06, h = CH) => {
    // one-sided thickness (external walls): keep `at` as the inner face, share it between both skins
    if (!tB) { at -= tA / 2; tA = tB = tA / 2 } else if (!tA) { at += tB / 2; tA = tB = tB / 2 }
    const seg = (s0, s1, y0, y1) => {
      if (s1 - s0 < 1e-4 || y1 - y0 < 1e-4) return
      for (const [room, mat, lo, hi] of [[A[0], A[1], at - tA, at], [B[0], B[1], at, at + tB]]) b.inRoom(room, () => {
        axis === 'x' ? b.box(mat, [s0, y0, lo], [s1, y1, hi], { r: 0 }) : b.box(mat, [lo, y0, s0], [hi, y1, s1], { r: 0 })
      })
      if (y0 < 2) axis === 'x' ? b.collide([s0, y0, at - tA], [s1, y1, at + tB]) : b.collide([at - tA, y0, s0], [at + tB, y1, s1])
    }
    let c = from
    for (const [o0, o1, sill, head] of [...openings].sort((p, q) => p[0] - q[0])) {
      seg(c, o0, 0, h); seg(o0, o1, 0, sill); seg(o0, o1, head, h); c = o1
    }
    seg(c, to, 0, h)
  }
  const floor = (room, mat, x0, z0, x1, z1) => b.inRoom(room, () => { b.box(mat, [x0, -0.1, z0], [x1, 0, z1], { r: 0, skip: ['-y'], world: true }) })
  const downlight = (x, z, y = FC, power = 6.5, o) => {
    b.lathe('matte', x, y, z, [[0.034, 0.004], [0.036, -0.002], [0.048, -0.003], [0.05, 0]], { seg: 16, color: '#f5f2ec' })
    b.box('lamp', [x - 0.026, y - 0.0005, z - 0.026], [x + 0.026, y + 0.004, z + 0.026], { r: 0 })
    b.spot(x, y - 0.01, z, power, o)
  }
  /** Tray ceiling with a hidden warm cove. */
  const tray = (room, x0, z0, x1, z1, w = 0.55, glow = 9) => b.inRoom(room, () => {
    b.box('ceiling', [x0, CH, z0], [x1, CH + 0.1, z1], { r: 0, skip: ['+y'] })
    const t = 0.04, X0 = x0 + w, X1 = x1 - w, Z0 = z0 + w, Z1 = z1 - w
    b.box('ceiling', [x0, FC, z0], [x1, FC + t, Z0], { r: 0 }); b.box('ceiling', [x0, FC, Z1], [x1, FC + t, z1], { r: 0 })
    b.box('ceiling', [x0, FC, Z0], [X0, FC + t, Z1], { r: 0 }); b.box('ceiling', [X1, FC, Z0], [x1, FC + t, Z1], { r: 0 })
    const L = 0.035, y = FC + t
    b.box('ceiling', [X0 - 0.02, y, Z0 - 0.02], [X1 + 0.02, y + L, Z0], { r: 0 }); b.box('ceiling', [X0 - 0.02, y, Z1], [X1 + 0.02, y + L, Z1 + 0.02], { r: 0 })
    b.box('ceiling', [X0 - 0.02, y, Z0], [X0, y + L, Z1], { r: 0 }); b.box('ceiling', [X1, y, Z0], [X1 + 0.02, y + L, Z1], { r: 0 })
    const g = 0.05, hy = y + 0.012, cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2, lx = (X1 - X0) / 2, lz = (Z1 - Z0) / 2
    b.glow([cx, hy, Z0 - g], [0, 0, 0.014], [lx, 0, 0], glow); b.glow([cx, hy, Z1 + g], [0, 0, 0.014], [lx, 0, 0], glow)
    b.glow([X0 - g, hy, cz], [0, 0, lz], [0.014, 0, 0], glow); b.glow([X1 + g, hy, cz], [0, 0, lz], [0.014, 0, 0], glow)
    for (const [p, q] of [[[X0, hy - 0.01, Z0 - g - 0.014], [X1, hy - 0.004, Z0 - g + 0.014]], [[X0, hy - 0.01, Z1 + g - 0.014], [X1, hy - 0.004, Z1 + g + 0.014]], [[X0 - g - 0.014, hy - 0.01, Z0], [X0 - g + 0.014, hy - 0.004, Z1]], [[X1 + g - 0.014, hy - 0.01, Z0], [X1 + g + 0.014, hy - 0.004, Z1]]]) b.box('led', p, q, { r: 0 })
  })
  const flat = (room, x0, z0, x1, z1, y = FC) => b.inRoom(room, () => b.box('ceiling', [x0, y, z0], [x1, y + 0.1, z1], { r: 0, skip: ['+y'] }))
  const skirt = (room, x0, z0, x1, z1) => b.inRoom(room, () => b.box('floor_tile', [x0, 0, z0], [x1, 0.09, z1], { r: 0.002 }))

  /** LED strip under / behind something. dir is the emitting direction. */
  const strip = (x0, x1, y, z, power = 9, down = true, wd = 0.008) => {
    b.box('led', [x0, y - 0.003, z - wd], [x1, y + 0.003, z + wd], { r: 0 })
    b.glow([(x0 + x1) / 2, y + (down ? -0.005 : 0.005), z], down ? [(x1 - x0) / 2, 0, 0] : [0, 0, wd], down ? [0, 0, wd] : [(x1 - x0) / 2, 0, 0], power)
  }

  /* ---- props (local: sit on y = 0) ---- */
  const C = (a) => a[Math.floor(rand(0, a.length))]
  const books = (x, z, n, h = 0.22, d = 0.15) => {
    let c = x
    for (let i = 0; i < n; i++) {
      const w = rand(0.018, 0.038), hh = h * rand(0.8, 1.05)
      b.box('matte', [c, 0, z], [c + w, hh, z + d * rand(0.85, 1)], { r: 0.002, color: C(['#e9e0d0', '#3b2f27', '#8c5a32', '#c9b79c', '#5d6a62', '#a9492f', '#d8cbb4', '#2c3a46']) }); c += w + 0.001
    }
  }
  const stackBooks = (x, z, n = 2) => { let y = 0; for (let i = 0; i < n; i++) { const h = rand(0.022, 0.036), w = 0.25 - i * 0.02; b.box('matte', [x - w / 2, y, z - 0.09], [x + w / 2, y + h, z + 0.09], { r: 0.002, color: C(['#efe7da', '#4a3a2e', '#a58a68', '#26303a']) }); y += h } return y }
  const vase = (x, z, h, r, color, mat = 'matte', y = 0) => b.lathe(mat, x, y, z, [[0.001, 0], [r * 0.55, 0], [r * 0.62, h * 0.03], [r * 0.95, h * 0.28], [r, h * 0.45], [r * 0.8, h * 0.66], [r * 0.4, h * 0.82], [r * 0.36, h * 0.9], [r * 0.46, h], [r * 0.4, h], [r * 0.3, h * 0.88]], { seg: 28, color })
  const bowl = (x, z, r, h, color, mat = 'matte', y = 0) => b.lathe(mat, x, y, z, [[0.001, 0.004], [r * 0.42, 0], [r * 0.45, h * 0.1], [r * 0.8, h * 0.45], [r, h], [r * 0.95, h], [r * 0.74, h * 0.5], [r * 0.4, h * 0.2], [0.001, h * 0.16]], { seg: 28, color })
  const jar = (x, z, r, h, color) => { b.cyl('gloss', x, 0, z, r, h * 0.82, { seg: 18, color }); b.cyl('matte', x, h * 0.82, z, r * 0.92, h * 0.16, { seg: 18, color: '#b08d62' }) }
  /** Plant in a pot. `pot` tints the planter of the large ones. */
  const potted = (name, x, z, s, r, h, color, ps = 1) => {
    b.lathe('matte', x, 0, z, [[0.001, 0], [r * 0.76, 0], [r * 0.8, 0.012], [r, h - 0.02], [r * 1.02, h - 0.006], [r, h], [r * 0.93, h], [r * 0.9, h - 0.03], [r * 0.9, h - 0.045]], { color, seg: 36 })
    b.lathe('matte', x, 0, z, [[r * 0.9, h - 0.046], [0.001, h - 0.035]], { color: '#3b2c21', seg: 20 })
    b.model(name, x, h - 0.05, z, { s: s * ps, rot: rand(0, 6.28) })
  }
  const plant = (x, z, s = 1, pot = '#e9e2d6', big = false) => {
    if (!big) b.model('plant_small', x, 0, z, { s: s * 0.95, rot: rand(0, 6.28) })
    else if (big === 'tall') b.model('plant_tall', x, 0, z, { s, rot: rand(0, 6.28) })
    else if (big === 'mid') b.model('plant_mid', x, 0, z, { s, rot: rand(0, 6.28) })
    else if (big === 'tree') potted('pachira', x, z, s, 0.2, 0.36, pot)
    else potted('calathea', x, z, s, 0.17, 0.3, pot)
  }
  const branches = (x, y, z, h, n = 6, tip = '#efe0cf') => {
    for (let i = 0; i < n; i++) {
      const a = i * 2.3, sp = rand(0.12, 0.3) * h, p = [[x, y, z], [x + Math.cos(a) * sp * 0.25, y + h * 0.4, z + Math.sin(a) * sp * 0.25], [x + Math.cos(a) * sp * 0.6, y + h * 0.72, z + Math.sin(a) * sp * 0.6], [x + Math.cos(a) * sp, y + h * rand(0.85, 1.05), z + Math.sin(a) * sp]]
      b.tube('matte', p, 0.0035, { seg: 5, r2: 0.0015, color: '#5a4030' })
      for (let k = 0; k < 7; k++) { const t = 0.45 + k * 0.08, q = p[3].map((e, j) => p[1][j] + (e - p[1][j]) * (t - 0.3) * 1.35); b.ball('matte', q[0] + rand(-0.02, 0.02), q[1] + rand(-0.01, 0.02), q[2] + rand(-0.02, 0.02), rand(0.008, 0.014), { color: tip, seg: 6, rings: 4 }) }
    }
  }
  const pampas = (x, y, z, h, n = 9) => { for (let i = 0; i < n; i++) { const a = i * 2.4, s = rand(0.15, 0.55) * h; const e = [x + Math.cos(a) * s, y + h * rand(0.8, 1), z + Math.sin(a) * s * 0.5]; const m = [x + Math.cos(a) * s * 0.35, y + h * 0.5, z + Math.sin(a) * s * 0.2]; b.tube('matte', [[x, y, z], m, e], 0.003, { seg: 5, r2: 0.016, color: '#dcc59f' }); b.ball('matte', ...e, 0.02, { seg: 6, rings: 5, flat: 2.2, color: '#e4d0ad' }) } }
  const frame = (x, y, w, h, art, rim = 'walnut', d = 0.028) => {
    b.box(rim, [x - w / 2, y - h / 2, 0], [x + w / 2, y - h / 2 + 0.022, d]); b.box(rim, [x - w / 2, y + h / 2 - 0.022, 0], [x + w / 2, y + h / 2, d])
    b.box(rim, [x - w / 2, y - h / 2 + 0.022, 0], [x - w / 2 + 0.022, y + h / 2 - 0.022, d]); b.box(rim, [x + w / 2 - 0.022, y - h / 2 + 0.022, 0], [x + w / 2, y + h / 2 - 0.022, d])
    b.box(art, [x - w / 2 + 0.02, y - h / 2 + 0.02, 0], [x + w / 2 - 0.02, y + h / 2 - 0.02, d * 0.5], { r: 0, fit: true })
  }
  const tableLamp = (x, z, power = 1.5) => {
    b.lathe('gloss', x, 0, z, [[0.001, 0], [0.045, 0], [0.075, 0.05], [0.082, 0.1], [0.055, 0.17], [0.014, 0.2], [0.012, 0.25]], { color: '#e6dccb' })
    b.lathe('shade', x, 0.22, z, [[0.13, 0], [0.095, 0.19]], { seg: 28 })
    b.spot(x, 0.34, z, power, { angle: 80, soft: 40, dir: [0, 1, 0], size: 0.06 }); b.spot(x, 0.3, z, power, { angle: 72, soft: 40, size: 0.06 })
  }
  const cushion = (x, y, z, w, h, color, tilt = 0.25, yaw = 0, mat = 'fabric') => b.at(x, y, z, yaw, () => {
    const c = Math.cos(-tilt), s = Math.sin(-tilt)
    b.with(new b.m.constructor().set(1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0, 0, 0, 0, 1), () => b.pillow(mat, w * 1.04, h * 1.06, 0.17 + w * 0.06, { color, chop: w > 0.6 ? 0.02 : 0.05 }))
  })
  /** Ceiling fan, exported as a moving node. */
  const fan = (name, x, z, col = '#3a2a20', drop = 0.42, top = CH) => {
    b.cyl('black', x, top - 0.05, z, 0.06, 0.05); b.cyl('black', x, top - drop, z, 0.011, drop)
    b.moving(name, [x, 0, z], () => {
      const y = top - drop - 0.12
      b.cyl('matte', x, y, z, 0.085, 0.13, { color: col, seg: 28 }); b.cyl('shade', x, y - 0.012, z, 0.065, 0.012, { seg: 24 })
      for (let i = 0; i < 3; i++) b.at(x, y + 0.055, z, (i * Math.PI * 2) / 3 + 0.35, () => b.box('matte', [0.07, 0, -0.06], [0.68, 0.012, 0.06], { r: 0.006, seg: 2, color: col }))
    })
  }
  const rug = (x0, z0, x1, z1, h = 0.014) => {
    b.box('rug', [x0, 0, z0], [x1, h, z1], { r: 0.006, seg: 2, world: true })
    const e = 0.022, c = '#b49e80'
    for (const [p, q] of [[[x0 - e, 0, z0 - e], [x1 + e, h * 0.8, z0]], [[x0 - e, 0, z1], [x1 + e, h * 0.8, z1 + e]], [[x0 - e, 0, z0], [x0, h * 0.8, z1]], [[x1, 0, z0], [x1 + e, h * 0.8, z1]]]) b.box('fabric', p, q, { r: 0.004, seg: 2, color: c })
  }
  /** Split air conditioner, back on the wall at local z = 0. */
  const airCon = (x, y) => {
    b.box('gloss', [x - 0.42, y, 0.004], [x + 0.42, y + 0.29, 0.2], { r: 0.035, seg: 4, color: '#f7f6f3' }); b.box('black', [x - 0.38, y - 0.002, 0.09], [x + 0.38, y + 0.012, 0.175], { r: 0 })
    b.box('gloss', [x - 0.38, y + 0.012, 0.15], [x + 0.38, y + 0.018, 0.196], { r: 0.002, color: '#ecebe7' }); b.box('black', [x + 0.3, y + 0.1, 0.199], [x + 0.35, y + 0.106, 0.2012], { r: 0 })
  }
  const switches = (x, y, n = 1) => { b.box('gloss', [x - 0.06 * n, y - 0.04, 0], [x + 0.06 * n, y + 0.04, 0.009], { color: '#f6f3ee' }); for (let i = 0; i < n * 3; i++) b.box('gloss', [x - 0.06 * n + 0.008 + i * 0.037, y - 0.025, 0.008], [x - 0.06 * n + 0.038 + i * 0.037, y + 0.025, 0.013], { color: '#fdfbf8' }) }

  /** Casing plus a leaf standing open. axis X wall; swing -1 opens to -Z. */
  const door = (room, z, x0, x1, hinge, swing, mat = 'walnut', leaf = 'walnut') => b.inRoom(room, () => {
    const H = 2.1, w = 0.07, d = 0.085
    b.box(mat, [x0 - w, 0, z - d], [x0 + 0.02, H + w, z + d], { grain: 'y' }); b.box(mat, [x1 - 0.02, 0, z - d], [x1 + w, H + w, z + d], { grain: 'y' })
    b.box(mat, [x0 + 0.02, H - 0.02, z - d], [x1 - 0.02, H + w, z + d], { grain: 'x' })
    const hx = hinge < 0 ? x0 + 0.02 : x1 - 0.02, L = x1 - x0 - 0.045
    b.at(hx, 0, z + swing * 0.06, 0, () => {
      const a = hinge < 0 ? [0, 0.008, 0] : [-0.038, 0.008, 0], zz = swing < 0 ? [-L, 0] : [0, L]
      b.box(leaf, [a[0], 0.008, zz[0]], [a[0] + 0.038, H - 0.025, zz[1]], { grain: 'y' })
      const hz = swing * (L - 0.07)
      for (const s of [-1, 1]) { const X = s < 0 ? a[0] - 0.045 : a[0] + 0.083; b.box('brass', [Math.min(X, a[0] + 0.019), 1.0, hz - 0.008], [Math.max(X, a[0] + 0.019), 1.016, hz + 0.008]); b.box('brass', [X - 0.007, 0.998, Math.min(hz, hz - swing * 0.12)], [X + 0.007, 1.018, Math.max(hz, hz - swing * 0.12)], { r: 0.006, seg: 2 }) }
      b.collide([a[0], 0, zz[0]], [a[0] + 0.038, H, zz[1]])
    })
  })
  /** Window set: frame, mullions, glass, sky portal. axis/at like wall(). n = direction into room (+1 / -1). */
  const windowSet = (room, axis, at, s0, s1, y0, y1, n, mull = 2, grills = false) => b.inRoom(room, () => {
    const f = 0.05, Z = [-0.03, 0.03]
    const rot = axis === 'x' ? 0 : HP
    const cx = (s0 + s1) / 2, W = s1 - s0
    b.at(axis === 'x' ? cx : at, 0, axis === 'x' ? at : cx, rot, () => {
      const q = (p, r) => b.box('gloss', p, r, { color: '#f4f1ec' })
      q([-W / 2, y0, Z[0]], [W / 2, y0 + f, Z[1]]); q([-W / 2, y1 - f, Z[0]], [W / 2, y1, Z[1]])
      for (let i = 0; i <= mull; i++) { const x = -W / 2 + f / 2 + ((W - f) * i) / mull; q([x - f / 2, y0 + f, Z[0]], [x + f / 2, y1 - f, Z[1]]) }
      b.box('glass', [-W / 2 + f, y0 + f, -0.004], [W / 2 - f, y1 - f, 0.004], { r: 0 })
      if (grills) for (let y = y0 + 0.2; y < y1 - 0.1; y += 0.16) b.box('gloss', [-W / 2, y, -0.062], [W / 2, y + 0.012, -0.05], { color: '#eceae6' })
      b.box('marble', [-W / 2 - 0.03, y0 - 0.03, axis === 'x' ? Math.min(0, n * 0.13) : Math.min(0, n * 0.13)], [W / 2 + 0.03, y0, Math.max(0, n * 0.13)])
    })
    const hy = (y1 - y0) / 2, cy = (y0 + y1) / 2
    const U = axis === 'x' ? [W / 2, 0, 0] : [0, 0, W / 2], V = [0, hy, 0]
    // cross(U,V): x-axis -> +Z ; z-axis -> -X
    const s = axis === 'x' ? n : -n
    b.portal(axis === 'x' ? [cx, cy, at] : [at, cy, cx], U.map((k) => k * s), V)
  })

  /* ================= shell ================= */
  const EX = ['outside', 'paint']
  // north
  wall('x', 0, -0.2, 7.2, EX, ['living', 'paint_living'], [[2.2, 5.6, 0, 2.35]], 0.2, 0)
  wall('x', 0, 7.2, 13.6, EX, ['master', 'paint_bedroom'], [[11, 12.9, 0.95, 2.2]], 0.2, 0)
  // south
  wall('x', 9.4, -0.2, 3.6, ['kitchen', 'paint'], EX, [[0.9, 2.1, 1.12, 2.15]], 0, 0.2)
  wall('x', 9.4, 3.6, 7.2, ['dining', 'paint_dining'], ['lobby', 'paint'], [[5.9, 6.9, 0, 2.15]], 0, 0.2)
  wall('x', 9.4, 7.2, 9.6, ['bathroom', 'stone_bath'], EX, [[7.9, 8.9, 1.55, 2.15]], 0, 0.2)
  wall('x', 9.4, 9.6, 13.6, ['bedroom2', 'paint_bedroom'], EX, [[10.6, 12.2, 0.9, 2.2]], 0, 0.2)
  // west, east
  wall('z', 0, 0, 4.6, EX, ['living', 'paint_living'], [[1, 2.9, 0.5, 2.35]], 0.2, 0)
  wall('z', 0, 4.6, 9.4, EX, ['kitchen', 'paint'], [], 0.2, 0)
  wall('z', 13.4, 0, 4.6, ['master', 'paint_bedroom'], EX, [], 0, 0.2)
  wall('z', 13.4, 4.6, 6, ['pooja', 'marble'], EX, [], 0, 0.2)
  wall('z', 13.4, 6, 9.4, ['bedroom2', 'wallpaper'], EX, [], 0, 0.2)
  // interior
  wall('x', 4.6, 0, 3.6, ['living', 'paint_living'], ['kitchen', 'paint'])
  wall('x', 4.6, 7.2, 11.8, ['master', 'paint_bedroom'], ['hallway', 'paint'], [[10.6, 11.5, 0, 2.1]])
  wall('x', 4.6, 11.8, 13.4, ['master', 'paint_bedroom'], ['pooja', 'walnut'])
  wall('x', 6, 7.2, 9.6, ['hallway', 'paint'], ['bathroom', 'stone_bath'], [[8, 8.8, 0, 2.1]])
  wall('x', 6, 9.6, 11.8, ['hallway', 'paint'], ['bedroom2', 'paint_bedroom'], [[9.9, 10.8, 0, 2.1]])
  wall('x', 6, 11.8, 13.4, ['pooja', 'walnut'], ['bedroom2', 'paint_bedroom'])
  wall('z', 3.6, 4.6, 9.4, ['kitchen', 'paint'], ['dining', 'paint_dining'], [[5.2, 6.6, 0, 2.2]])
  wall('z', 7.2, 0, 4.6, ['living', 'paint_living'], ['master', 'paint_bedroom'])
  wall('z', 7.2, 6, 9.4, ['dining', 'paint_dining'], ['bathroom', 'stone_bath'])
  wall('z', 9.6, 6, 9.4, ['bathroom', 'stone_bath'], ['bedroom2', 'paint_bedroom'])

  floor('living', 'floor_tile', 0, 0, 7.2, 4.6); floor('kitchen', 'floor_tile', 0, 4.6, 3.6, 9.4); floor('dining', 'floor_tile', 3.6, 4.6, 7.2, 9.4)
  floor('hallway', 'floor_tile', 7.2, 4.6, 11.8, 6); floor('pooja', 'floor_tile', 11.8, 4.6, 13.4, 6)
  floor('master', 'floor_oak', 7.2, 0, 13.4, 4.6); floor('bedroom2', 'floor_oak', 9.6, 6, 13.4, 9.4); floor('bathroom', 'stone_dark', 7.2, 6, 9.6, 9.4)
  floor('balcony', 'stone_dark', 1.6, -2.0, 6.4, 0); floor('lobby', 'stone_dark', 5, 9.4, 7.8, 11.8)
  b.collide([-1, -0.3, -2.4], [14.4, 0, 12])

  tray('living', 0, 0, 7.14, 4.45, 0.6); tray('kitchen', 0, 4.66, 3.54, 9.4, 0.72, 8); tray('dining', 3.66, 4.75, 7.14, 9.4, 0.6, 8); tray('master', 7.26, 0, 13.4, 4.54, 0.7, 9)
  flat('hallway', 7.14, 4.6, 11.8, 6); flat('pooja', 11.8, 4.6, 13.4, 6); flat('bathroom', 7.2, 6, 9.6, 9.4, 2.45); flat('bedroom2', 9.6, 6, 13.4, 9.4)
  flat('lobby', 5, 9.5, 7.8, 11.8)
  b.inRoom('shell', () => b.box('ceiling', [-0.2, CH + 0.1, -0.2], [13.6, CH + 0.3, 9.6], { r: 0 }))

  for (const [r, ...a] of [
    ['living', 0, 0, 2.15, 0.012], ['living', 5.65, 0, 7.14, 0.012], ['living', 0, 0, 0.012, 4.54], ['living', 0, 4.528, 3.6, 4.54],
    ['dining', 3.66, 6.7, 3.672, 9.4], ['dining', 7.128, 6.06, 7.14, 9.4], ['dining', 3.66, 9.388, 5.8, 9.4],
    ['hallway', 7.2, 4.66, 10.52, 4.672], ['hallway', 7.2, 5.928, 7.92, 5.94], ['hallway', 8.88, 5.928, 9.82, 5.94], ['hallway', 10.88, 5.928, 11.7, 5.94],
  ]) skirt(r, ...a)
  for (const [r, ...a] of [['master', 7.26, 4.528, 10.52, 4.54], ['master', 11.58, 4.528, 13.4, 4.54], ['bedroom2', 9.66, 6.06, 9.672, 9.4], ['bedroom2', 9.66, 9.388, 13.4, 9.4]]) b.inRoom(r, () => b.box('walnut', [a[0], 0, a[1]], [a[2], 0.08, a[3]], { r: 0.002 }))

  /* ================= openings ================= */
  door('master', 4.6, 10.6, 11.5, 1, -1); door('bathroom', 6, 8, 8.8, 1, 1); door('bedroom2', 6, 9.9, 10.8, -1, 1)
  // framed kitchen opening, in walnut like the reference
  b.inRoom('dining', () => {
    b.box('walnut', [3.5, 0, 5.12], [3.7, 2.3, 5.24]); b.box('walnut', [3.5, 0, 6.56], [3.7, 2.3, 6.68]); b.box('walnut', [3.5, 2.18, 5.24], [3.7, 2.3, 6.56], { grain: 'z' })
    b.box('walnut', [3.66, 0, 5.04], [3.715, 2.38, 5.13]); b.box('walnut', [3.66, 0, 6.67], [3.715, 2.38, 6.76]); b.box('walnut', [3.66, 2.29, 5.13], [3.715, 2.38, 6.67], { grain: 'z' })
  })
  // main door (animated)
  b.inRoom('dining', () => {
    b.box('black', [5.86, 0, 9.36], [5.93, 2.2, 9.62]); b.box('black', [6.87, 0, 9.36], [6.94, 2.2, 9.62]); b.box('black', [5.93, 2.12, 9.36], [6.87, 2.2, 9.62])
    b.moving('door_main', [5.93, 0, 9.43], () => {
      b.box('walnut', [5.935, 0.008, 9.41], [6.865, 2.115, 9.455], { grain: 'y' })
      for (const [z0, z1] of [[9.365, 9.38], [9.485, 9.5]]) { b.box('black', [6.72, 0.75, z0], [6.745, 1.75, z1], { r: 0.004 }); b.box('black', [6.725, 0.85, Math.min(z0, 9.41)], [6.74, 0.865, Math.max(z1, 9.455)]); b.box('black', [6.725, 1.63, Math.min(z0, 9.41)], [6.74, 1.645, Math.max(z1, 9.455)]) }
      for (const x of [6.1, 6.3]) b.box('brass', [x, 0.02, 9.4085], [x + 0.006, 2.1, 9.4565], { r: 0 })
    })
    b.collide([5.86, 0, 9.4], [6.94, 2.2, 9.6])
  })
  windowSet('living', 'z', -0.1, 1, 2.9, 0.5, 2.35, 1, 3); windowSet('kitchen', 'x', 9.5, 0.9, 2.1, 1.12, 2.15, -1, 2, true)
  windowSet('master', 'x', -0.1, 11, 12.9, 0.95, 2.2, 1, 3, true); windowSet('bedroom2', 'x', 9.5, 10.6, 12.2, 0.9, 2.2, -1, 2, true)
  windowSet('bathroom', 'x', 9.5, 7.9, 8.9, 1.55, 2.15, -1, 2)

  /* ================= living ================= */
  b.inRoom('living', () => {
    // sliding balcony doors: two stacked panels, the rest open
    for (const [x0, x1, z] of [[2.22, 3.95, -0.07], [2.3, 4.02, -0.13]]) {
      const F = (p, q) => b.box('gloss', p, q, { color: '#efece6' })
      F([x0, 0.02, z - 0.02], [x0 + 0.06, 2.33, z + 0.02]); F([x1 - 0.06, 0.02, z - 0.02], [x1, 2.33, z + 0.02]); F([x0 + 0.06, 0.02, z - 0.02], [x1 - 0.06, 0.09, z + 0.02]); F([x0 + 0.06, 2.27, z - 0.02], [x1 - 0.06, 2.33, z + 0.02])
      b.box('glass', [x0 + 0.06, 0.09, z - 0.003], [x1 - 0.06, 2.27, z + 0.003], { r: 0 })
    }
    b.collide([2.2, 0, -0.16], [4.03, 2.3, -0.04])
    b.box('gloss', [2.2, 0, -0.19], [2.23, 2.35, -0.01], { color: '#efece6' }); b.box('gloss', [5.57, 0, -0.19], [5.6, 2.35, -0.01], { color: '#efece6' }); b.box('gloss', [2.23, 2.32, -0.19], [5.57, 2.35, -0.01], { color: '#efece6' })
    b.box('black', [2.23, -0.002, -0.18], [5.57, 0.008, -0.02], { r: 0 })
    b.portal([3.9, 1.175, -0.1], [1.7, 0, 0], [0, 1.175, 0], 0.95)
    // pelmet and curtains
    b.box('walnut', [1.4, 2.44, 0.0], [6.3, FC, 0.03]); b.box('walnut', [1.4, 2.42, 0.2], [6.3, FC, 0.225])
    b.at(0, 0, 0.11, 0, () => { b.curtain('drape', 1.5, 2.15, 0.02, 2.56, { folds: 7, depth: 0.045 }); b.curtain('drape', 5.62, 6.22, 0.02, 2.56, { folds: 7, depth: 0.045 }) })
    b.at(0, 0, 0.055, 0, () => b.curtain('sheer', 2.1, 3.7, 0.02, 2.56, { folds: 14, depth: 0.028 }))
    b.at(0.12, 0, 0, -HP, () => { b.curtain('drape', 0.62, 1.05, 0.02, 2.5, { folds: 5, depth: 0.04 }); b.curtain('drape', 2.85, 3.3, 0.02, 2.5, { folds: 5, depth: 0.04 }) })
    b.box('walnut', [0, 2.42, 0.55], [0.2, FC, 3.38])

    // TV wall, facing west
    b.at(7.14, 0, 2.28, -HP, () => {
      const W0 = -2.24, W1 = 2.24
      for (let x = W0, i = 0; x < 1.58; x += 0.3183, i++) b.box('walnut', [x, 0, 0], [x + 0.3143, FC - 0.002, 0.03], { grain: 'y', r: 0.004 })
      b.box('black', [W0, 0.002, 0.001], [1.6, FC - 0.004, 0.012], { r: 0 })
      // fluted centre
      for (let x = -1.0; x < -0.0; x += 0.034) b.box('walnut', [x, 0.9 + 1.05, 0.03], [x + 0.022, FC - 0.002, 0.05], { grain: 'y', r: 0.003 })
      // shelf tower
      const X0 = 1.6, X1 = 2.24, D = 0.34
      b.box('walnut', [X0, 0, 0], [X0 + 0.03, FC, D]); b.box('walnut', [X1 - 0.03, 0, 0], [X1, FC, D]); b.box('walnut', [X0 + 0.03, 0, 0], [X1 - 0.03, FC, 0.015])
      b.collide([X0, 0, 0], [X1, 2.4, D])
      const ys = [0.08, 0.5, 0.92, 1.32, 1.72, 2.12, 2.53]
      ys.forEach((y, i) => { b.box('walnut', [X0 + 0.03, y - 0.024, 0.015], [X1 - 0.03, y, D - 0.004], { grain: 'x' }); if (i) strip(X0 + 0.05, X1 - 0.05, y - 0.028, 0.05, 11) })
      b.props(() => {
        const S = (i, fn) => b.at(0, ys[i], 0, 0, fn)
        S(0, () => bowl(1.92, 0.18, 0.13, 0.12, '#8b5f3e')); S(1, () => { books(1.68, 0.06, 6, 0.27); b.box('matte', [2.0, 0, 0.1], [2.12, 0.18, 0.2], { color: '#2f2620', r: 0.01 }) })
        S(2, () => { vase(1.76, 0.17, 0.26, 0.075, '#caa27c'); vase(1.95, 0.2, 0.16, 0.06, '#efe7da') }); S(3, () => { books(1.68, 0.06, 7, 0.24); b.ball('brass', 2.08, 0.05, 0.17, 0.05) })
        S(4, () => { plant(1.78, 0.18, 0.95); b.lathe('brass', 2.04, 0, 0.17, [[0.001, 0], [0.05, 0], [0.012, 0.02], [0.012, 0.15], [0.04, 0.17], [0.035, 0.175]]) }); S(5, () => { books(1.72, 0.06, 4, 0.22); vase(2.04, 0.17, 0.2, 0.05, '#39322d') })
      })
      // floating consoles
      b.box('walnut', [-1.9, 0.52, 0.03], [0.35, 0.72, 0.42], { grain: 'x' }); b.box('black', [-0.78, 0.53, 0.419], [-0.776, 0.71, 0.4215], { r: 0 }); b.box('walnut', [-0.7, 0.28, 0.03], [1.45, 0.33, 0.4], { grain: 'x' })
      b.collide([-1.9, 0, 0], [1.6, 1.8, 0.44]); strip(-1.85, 0.3, 0.515, 0.1, 8)
      // TV
      b.box('black', [-1.28, 1.0, 0.055], [0.18, 1.83, 0.085], { r: 0.004 }); b.box('screen', [-1.27, 1.01, 0.084], [0.17, 1.82, 0.0865], { r: 0 }); b.box('black', [-1.0, 0.72, 0.18], [-0.1, 0.785, 0.28], { r: 0.012, seg: 2 })
      for (const y of [1.36, 1.86]) { b.box('walnut', [0.55, y, 0.03], [1.45, y + 0.035, 0.26], { grain: 'x' }); strip(0.6, 1.4, y - 0.003, 0.05, 8) }
      b.props(() => {
        b.at(0, 1.395, 0, 0, () => { bowl(0.75, 0.15, 0.09, 0.05, '#c79a56', 'brass'); books(1.05, 0.07, 6, 0.2) }); b.at(0, 1.895, 0, 0, () => { vase(0.82, 0.15, 0.16, 0.085, '#a56a4c'); pampas(0.82, 0.14, 0.15, 0.4); plant(1.25, 0.15, 0.9) })
        b.at(0, 0.72, 0, 0, () => { plant(-1.68, 0.22, 1); }); b.at(0, 0.33, 0, 0, () => { const y = stackBooks(0.8, 0.2, 3); b.at(0, y, 0, 0, () => b.ball('brass', 0.8, 0.04, 0.2, 0.04)); vase(1.2, 0.2, 0.17, 0.06, '#e8dfd1') })
      })
    })
    // sofa, facing east
    b.at(2.95, 0, 2.38, HP, () => {
      const M = 'sofa_fabric'
      for (const [x, z] of [[-1.28, -0.4], [1.28, -0.4], [-1.28, 0.38], [0.4, 0.38], [1.28, 0.95], [0.5, 0.95]]) b.cyl('walnut', x, 0, z, 0.018, 0.13, { r2: 0.024, seg: 12 })
      b.box(M, [-1.35, 0.13, -0.47], [1.35, 0.28, 0.45], { r: 0.03, seg: 2 }); b.box(M, [0.42, 0.13, 0.4], [1.35, 0.28, 1.05], { r: 0.03, seg: 2 })
      b.box(M, [-1.35, 0.2, -0.47], [1.35, 0.72, -0.27], { r: 0.06, seg: 3, wrinkle: 0.003 }); b.box(M, [-1.35, 0.2, -0.4], [-1.17, 0.58, 0.45], { r: 0.06, seg: 3 }); b.box(M, [1.17, 0.2, -0.4], [1.35, 0.58, 0.45], { r: 0.06, seg: 3 })
      for (const [x0, x1, z1] of [[-1.165, -0.375, 0.47], [-0.37, 0.415, 0.47], [0.42, 1.165, 1.07]]) b.box(M, [x0, 0.27, -0.28], [x1, 0.43, z1], { r: 0.05, seg: 3, puff: 0.026, wrinkle: 0.006 })
      for (const [x0, x1] of [[-1.16, -0.38], [-0.37, 0.41], [0.42, 1.16]]) b.box(M, [x0, 0.41, -0.3], [x1, 0.82, -0.11], { r: 0.07, seg: 3, puff: 0.045, wrinkle: 0.009 })
      cushion(-0.95, 0.44, 0.03, 0.46, 0.42, '#a0664a', 0.3, 0.25); cushion(-0.6, 0.44, 0.05, 0.42, 0.36, '#e4d8c4', 0.34, 0.08, 'boucle'); cushion(0.92, 0.44, 0.03, 0.46, 0.42, '#6d5a49', 0.3, -0.25)
      b.box('boucle', [0.52, 0.452, 0.5], [1.08, 0.482, 1.1], { r: 0.014, seg: 2, wrinkle: 0.008, color: '#cdb795' }); b.box('boucle', [0.52, 0.22, 1.078], [1.08, 0.478, 1.106], { r: 0.013, seg: 2, wrinkle: 0.007, color: '#cdb795' })
      for (let x = 0.535; x < 1.07; x += 0.022) b.tube('matte', [[x, 0.226, 1.092], [x + rand(-0.006, 0.006), 0.19, 1.094], [x + rand(-0.01, 0.01), 0.165, 1.092]], 0.0028, { seg: 4, steps: 2, r2: 0.0018, color: '#cdb795' })
      b.collide([-1.35, 0, -0.47], [1.35, 1.4, 0.45]); b.collide([0.42, 0, 0.45], [1.35, 1.4, 1.07])
    })
    rug(2.7, 0.95, 5.5, 3.95)
    // nested tables
    const table = (x, z, r, h) => { b.cyl('walnut', x, h - 0.03, z, r, 0.03, { seg: 48 }); for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; b.tube('walnut', [[x + Math.cos(a) * r * 0.82, 0.014, z + Math.sin(a) * r * 0.82], [x + Math.cos(a) * r * 0.6, h - 0.03, z + Math.sin(a) * r * 0.6]], 0.016, { r2: 0.022, steps: 2 }) } b.collide([x - r * 0.8, 0, z - r * 0.8], [x + r * 0.8, 1.2, z + r * 0.8]) }
    table(4.45, 2.0, 0.42, 0.4); table(4.8, 2.62, 0.28, 0.32)
    b.props(() => { b.at(4.45, 0.4, 2.0, 0.4, () => { b.box('walnut', [-0.2, 0, -0.13], [0.2, 0.018, 0.13]); b.at(0, 0.018, 0, 0, () => { plant(-0.08, 0, 0.85, '#d9cdbb'); bowl(0.11, 0.02, 0.055, 0.04, '#c79a56', 'brass') }) }); b.at(4.8, 0.32, 2.62, 0.2, () => stackBooks(0, 0, 2)) })
    // reading corner
    b.at(1.15, 0, 1.75, 0.75, () => {
      const c = '#ddd2c0'
      b.box('boucle', [-0.36, 0.2, -0.34], [0.36, 0.4, 0.38], { r: 0.07, seg: 4, puff: 0.024, wrinkle: 0.005, color: c }); b.box('boucle', [-0.38, 0.22, -0.44], [0.38, 0.86, -0.26], { r: 0.08, seg: 4, puff: 0.034, wrinkle: 0.006, color: c })
      for (const s of [-1, 1]) { b.box('walnut', [s * 0.4 - 0.02, 0.54, -0.4], [s * 0.4 + 0.02, 0.57, 0.36], { r: 0.008, seg: 2 }); for (const z of [-0.36, 0.3]) b.box('walnut', [s * 0.4 - 0.017, 0, z], [s * 0.4 + 0.017, 0.54, z + 0.035], { r: 0.008 }) }
      cushion(0, 0.42, -0.1, 0.42, 0.34, '#8c5a32', 0.25)
    })
    b.collide([0.65, 0, 1.25], [1.65, 1.4, 2.25])
    b.at(0.55, 0, 0.62, 0, () => { b.cyl('black', 0, 0, 0, 0.14, 0.02, { seg: 28 }); b.tube('black', [[0, 0.02, 0], [0, 1.2, 0], [0.12, 1.62, 0.1], [0.36, 1.64, 0.3]], 0.009, { steps: 24 }); b.lathe('shade', 0.36, 1.4, 0.3, [[0.17, 0], [0.12, 0.2]], { seg: 28 }); b.spot(0.36, 1.5, 0.3, 2.2, { angle: 60, soft: 40, size: 0.08 }); b.spot(0.36, 1.55, 0.3, 1.5, { angle: 55, soft: 40, dir: [0, 1, 0], size: 0.08 }) })
    b.collide([0.4, 0, 0.45], [0.75, 1.8, 0.8])
    b.at(0.45, 0, 3.75, 0, () => plant(0, 0, 1.12, null, 'tall')); b.collide([0.2, 0, 3.5], [0.7, 1.6, 4])
    // sideboard + art on the kitchen wall
    b.at(1.95, 0, 4.54, Math.PI, () => {
      b.box('walnut', [-0.8, 0.16, 0], [0.8, 0.72, 0.38], { grain: 'x' }); for (const x of [-0.265, 0.265]) b.box('black', [x - 0.002, 0.18, 0.379], [x + 0.002, 0.7, 0.3812], { r: 0 }); for (const x of [-0.7, 0.7]) for (const z of [0.05, 0.33]) b.cyl('brass', x, 0, z, 0.012, 0.16, { seg: 10 })
      for (const x of [-0.3, 0.23, 0.31]) b.box('brass', [x - 0.004, 0.38, 0.38], [x + 0.004, 0.5, 0.392])
      frame(-0.45, 1.5, 0.62, 0.84, 'art0'); frame(0.35, 1.5, 0.62, 0.84, 'art1')
      b.collide([-0.8, 0, 0], [0.8, 1.4, 0.4])
      b.props(() => b.at(0, 0.72, 0, 0, () => { tableLamp(-0.6, 0.19, 1.1); b.model('vase_tall', 0.55, 0, 0.18, { s: 0.8 }); branches(0.55, 0.28, 0.18, 0.5, 5); stackBooks(0.05, 0.19, 2) }))
    })
    b.at(0, 0, 3.98, HP, () => airCon(0, 2.2))
    fan('fan_living', 3.6, 2.25)
    for (const [x, z] of [[1.2, 0.33], [3.6, 0.33], [6.0, 0.33], [1.5, 4.12], [2.4, 4.12], [5.2, 4.12], [6.6, 1.0], [6.6, 2.0], [6.6, 3.0], [6.6, 3.9], [0.33, 2.2]]) downlight(x, z, FC, x === 6.6 ? 7.5 : 5.5)
  })

  /* ================= slatted screen ================= */
  b.inRoom('dining', () => {
    const z0 = 4.45, z1 = 4.75, X0 = 3.6, X1 = 5.72
    b.box('walnut', [X0, 2.44, z0], [7.14, FC + 0.04, z1], { grain: 'x' }); b.box('walnut', [7.02, 0, z0], [7.14, 2.44, z1], { grain: 'y' }); b.collide([7.02, 0, z0], [7.14, 2.4, z1])
    b.box('walnut', [X0, 0, z0 - 0.02], [X1, 0.12, z1 + 0.02], { grain: 'x' })
    for (let i = 0; i < 12; i++) { if (i === 8) continue; const x = X0 + 0.1 + i * 0.175; for (const [y0, y1] of [[0.12, 0.88], [1.3, 2.44]]) b.box('walnut', [x, y0, 4.575], [x + 0.045, y1, 4.625], { grain: 'y' }) }
    const by0 = 0.88, by1 = 1.3, e = 0.028
    b.box('walnut', [X0, by0, z0], [X1, by0 + e, z1], { grain: 'x' }); b.box('walnut', [X0, by1 - e, z0], [X1, by1, z1], { grain: 'x' }); b.box('walnut', [X1 - e, by0 + e, z0], [X1, by1 - e, z1]); b.box('walnut', [X0, by0 + e, z0], [X0 + e, by1 - e, z1])
    b.box('walnut', [X0 + e, by0 + e, z0 + 0.004], [X1 - e, by1 - e, z0 + 0.02], { grain: 'x' }); strip(X0 + 0.05, X1 - 0.05, by1 - e - 0.004, z0 + 0.05, 13)
    b.collide([X0, 0, z0], [X1, 2.4, z1])
    for (const x of [3.95, 4.45, 4.95, 5.45]) { b.box('lamp', [x - 0.02, 2.4385, 4.68], [x + 0.02, 2.441, 4.72], { r: 0 }); b.spot(x, 2.43, 4.7, 3.2, { angle: 30, soft: 20 }) }
    b.props(() => {
      b.at(0, by0 + e, 4.63, 0, () => {
        b.lathe('matte', 3.95, 0, 0, [[0.001, 0], [0.07, 0], [0.09, 0.05], [0.075, 0.11], [0.03, 0.13], [0.012, 0.15], [0.001, 0.155]], { color: '#24211f' }); b.tube('matte', [[3.89, 0.1, 0], [3.9, 0.2, 0], [4.0, 0.2, 0], [4.01, 0.1, 0]], 0.005, { color: '#24211f' })
        bowl(4.32, 0, 0.12, 0.09, '#c79a56', 'brass'); vase(4.7, 0, 0.17, 0.08, '#a56a4c'); pampas(4.7, 0.14, 0, 0.17, 8); const y = stackBooks(5.08, 0, 2); b.at(0, y, 0, 0, () => b.lathe('brass', 5.08, 0, 0, [[0.001, 0], [0.035, 0], [0.045, 0.04], [0.018, 0.075], [0.02, 0.1], [0.001, 0.105]])); bowl(5.48, 0, 0.1, 0.09, '#7d5334')
      })
      b.at(5.12, by1, 4.6, 0, () => { b.lathe('glass_bronze', 0, 0, 0, [[0.045, 0.002], [0.048, 0.2], [0.02, 0.27], [0.024, 0.3]], { seg: 20 }); branches(0, 0.04, 0, 0.78, 7, '#f0ddd2') })
    })
  })

  /* ================= dining + entrance ================= */
  b.inRoom('dining', () => {
    const cx = 4.86, cz = 7.75
    b.box('marble', [cx - 0.48, 0.735, cz - 0.98], [cx + 0.48, 0.765, cz + 0.98], { r: 0.008, seg: 2 }); b.box('walnut', [cx - 0.44, 0.69, cz - 0.94], [cx + 0.44, 0.735, cz + 0.94], { grain: 'z' })
    for (const s of [-1, 1]) { b.box('walnut', [cx - 0.34, 0.02, cz + s * 0.6 - 0.05], [cx + 0.34, 0.69, cz + s * 0.6 + 0.05], { grain: 'y', r: 0.015, seg: 2 }); b.box('brass', [cx - 0.35, 0, cz + s * 0.6 - 0.06], [cx + 0.35, 0.02, cz + s * 0.6 + 0.06]) }
    b.collide([cx - 0.48, 0, cz - 0.98], [cx + 0.48, 1.4, cz + 0.98])
    const chair = (x, z, r) => b.at(x, 0, z, r, () => {
      const c = '#b7a48d'
      b.box('fabric', [-0.23, 0.42, -0.22], [0.23, 0.5, 0.23], { r: 0.03, seg: 3, puff: 0.014, wrinkle: 0.003, color: c }); b.box('fabric', [-0.22, 0.6, -0.27], [0.22, 0.86, -0.22], { r: 0.022, seg: 2, puff: 0.01, color: c })
      for (const sx of [-1, 1]) { b.tube('walnut', [[sx * 0.21, 0, -0.25], [sx * 0.21, 0.45, -0.21], [sx * 0.21, 0.86, -0.255]], 0.014, { r2: 0.011 }); b.tube('walnut', [[sx * 0.21, 0, 0.21], [sx * 0.2, 0.43, 0.19]], 0.011, { r2: 0.015, steps: 2 }); b.box('walnut', [sx * 0.2 - 0.01, 0.39, -0.2], [sx * 0.2 + 0.01, 0.425, 0.2]) }
      b.box('walnut', [-0.2, 0.39, 0.18], [0.2, 0.425, 0.2]); b.collide([-0.23, 0, -0.27], [0.23, 1.2, 0.23])
    })
    for (const dz of [-0.62, 0, 0.62]) { chair(cx - 0.62, cz + dz, HP); chair(cx + 0.6, cz + dz, -HP) }
    b.props(() => b.at(cx, 0.765, cz, 0, () => { b.model('vase_round', 0, 0, 0.05, { s: 0.72, rot: 0.6 }); branches(0, 0.24, 0.05, 0.48, 6); b.box('fabric', [-0.17, 0, -0.75], [0.17, 0.003, 0.75], { r: 0, color: '#cbb997' }); for (const dz of [-0.62, 0, 0.62]) for (const s of [-1, 1]) b.at(s * 0.31, 0, dz, 0, () => { b.lathe('gloss', 0, 0.002, 0, [[0.001, 0], [0.09, 0.001], [0.135, 0.016], [0.13, 0.017], [0.085, 0.006], [0.001, 0.006]], { color: '#f3efe7', seg: 32 }); b.lathe('gloss', 0, 0.01, 0, [[0.001, 0], [0.04, 0], [0.07, 0.035], [0.066, 0.036], [0.036, 0.006], [0.001, 0.005]], { color: '#5b6660', seg: 24 }) }) }))
    // pendant
    b.box('brass', [cx - 0.03, CH - 0.02, cz - 0.6], [cx + 0.03, CH, cz + 0.6]); b.box('brass', [cx - 0.008, 1.86, cz - 0.72], [cx + 0.008, 1.876, cz + 0.72])
    for (const s of [-0.5, 0.5]) b.cyl('brass', cx, 1.87, cz + s, 0.003, CH - 1.88, { seg: 6 })
    for (const s of [-0.6, -0.2, 0.2, 0.6]) { b.ball('shade', cx, 1.78, cz + s, 0.075, { seg: 28, rings: 16 }); b.cyl('brass', cx, 1.845, cz + s, 0.022, 0.02, { seg: 14 }); b.spot(cx, 1.7, cz + s, 2, { angle: 78, soft: 50, size: 0.07 }); b.spot(cx, 1.88, cz + s, 0.6, { angle: 80, soft: 50, dir: [0, 1, 0], size: 0.07 }) }
    // panelled wall with arched mirror
    b.at(3.66, 0, 8.05, HP, () => {
      for (let x = -1.24; x < 1.24; x += 0.62) { b.box('paint_dining', [x + 0.03, 0.2, 0], [x + 0.59, 2.4, 0.014], { r: 0.006 }) }
      const A = (r, y0, y1, n = 24) => { const p = [[-r, y0], [r, y0], [r, y1]]; for (let i = 1; i < n; i++) { const t = (i / n) * Math.PI; p.push([Math.cos(t) * r, y1 + Math.sin(t) * r]) } p.push([-r, y1]); return p }
      b.plate('brass', A(0.43, 0.88, 1.68), [A(0.415, 0.895, 1.68)], 0.014, 0.05); b.plate('mirror', A(0.416, 0.894, 1.68), [], 0.014, 0.034, { edges: false })
      for (const s of [-1, 1]) { b.cyl('brass', s * 0.72, 1.45, 0.08, 0.012, 0.32, { seg: 12 }); b.cyl('shade', s * 0.72, 1.5, 0.08, 0.035, 0.22, { seg: 20 }); b.box('brass', [s * 0.72 - 0.02, 1.57, 0.014], [s * 0.72 + 0.02, 1.65, 0.07]); b.spot(s * 0.72, 1.74, 0.09, 1, { angle: 50, dir: [0, 1, 0.05], size: 0.05 }); b.spot(s * 0.72, 1.48, 0.09, 1, { angle: 50, dir: [0, -1, 0.05], size: 0.05 }) }
    })
    // entrance console
    b.at(7.14, 0, 8.0, -HP, () => {
      for (let x = -0.7; x < 0.7; x += 0.04) b.box('walnut', [x, 0.0, 0], [x + 0.026, FC - 0.002, 0.022], { grain: 'y', r: 0.003 }); b.box('walnut_dark', [-0.7, 0, 0], [0.7, FC - 0.004, 0.008], { r: 0 })
      b.box('walnut', [-0.65, 0.3, 0.022], [0.65, 0.78, 0.26], { grain: 'x' }); b.box('marble', [-0.66, 0.78, 0.022], [0.66, 0.8, 0.268]); b.box('black', [-0.002, 0.31, 0.259], [0.002, 0.77, 0.2612], { r: 0 }); strip(-0.6, 0.6, 0.296, 0.08, 9)
      b.box('brass', [-0.6, 0.54, 0.2595], [0.6, 0.548, 0.263], { r: 0 }); b.collide([-0.66, 0, 0], [0.66, 1.6, 0.27])
      b.props(() => b.at(0, 0.8, 0, 0, () => { tableLamp(-0.45, 0.145, 1); bowl(0.1, 0.14, 0.09, 0.05, '#c79a56', 'brass'); vase(0.45, 0.14, 0.24, 0.075, '#4a3d33'); pampas(0.45, 0.2, 0.14, 0.38) })); frame(0.1, 1.55, 0.5, 0.68, 'art2', 'brass')
    })
    b.box('rug', [5.95, 0, 8.75], [6.85, 0.012, 9.32], { r: 0.005, world: true })
    for (const [x, z] of [[6.55, 5.3], [6.55, 6.6], [6.55, 7.6], [6.4, 8.9], [4.86, 5.05], [3.98, 6.0], [3.98, 7.5], [3.98, 8.6], [5.1, 9.08]]) downlight(x, z, FC, 5.8)
    b.at(7.14, 0, 6.6, -HP, () => switches(0, 1.2, 2))
  })

  /* ================= kitchen ================= */
  b.inRoom('kitchen', () => {
    // framed prints on the wall facing the counter
    b.at(0, 0, 4.66, 0, () => { frame(1.85, 1.5, 0.5, 0.68, 'art2'); frame(2.45, 1.5, 0.5, 0.68, 'art0') })
    const H0 = 0.1, H1 = 0.84, CT = 0.88
    /** Run of base units in local space: front +Z, from x0 to x1. */
    const base = (x0, x1, widths, drawers = 2) => {
      b.box('black', [x0, 0, 0], [x1, H0, 0.52], { r: 0 }); b.box('kitchen_base', [x0, H0, 0], [x1, H1, 0.565], { r: 0.001, grain: 'x' }); let x = x0
      for (const w of widths) { const e = Math.min(x + w, x1); if (drawers === 2) { b.box('kitchen_base', [x + 0.002, H0 + 0.004, 0.566], [e - 0.002, 0.45, 0.585], { grain: 'x' }); b.box('kitchen_base', [x + 0.002, 0.475, 0.566], [e - 0.002, 0.8, 0.585], { grain: 'x' }) } b.box('black', [x, 0.451, 0.564], [e, 0.474, 0.571], { r: 0 }); b.box('black', [x, 0.801, 0.564], [e, 0.839, 0.571], { r: 0 }); x = e }
    }
    // west run (front +X)
    b.at(0, 0, 9.4, HP, () => base(0.6, 3.88, [0.45, 0.9, 0.95, 0.98]))
    b.at(3.54, 0, 6.9, -HP, () => { base(0, 2.5, [0.95, 0.95]); b.box('kitchen_base', [-0.02, 0, 0], [0, H1, 0.585], { grain: 'z' }) })
    b.at(1.77, 0, 9.4, Math.PI, () => base(-1.77, 1.77, [0.6, 1.15, 1.2, 0.6]))
    b.box('quartz', [0, H1, 5.52], [0.62, CT, 9.4], { r: 0.004 }); b.box('quartz', [0.62, H1, 8.78], [2.92, CT, 9.4], { r: 0.004 }); b.box('quartz', [2.92, H1, 6.87], [3.54, CT, 7.35], { r: 0.004 }); b.box('quartz', [2.92, H1, 7.95], [3.54, CT, 9.4], { r: 0.004 }); b.box('quartz', [2.92, H1, 7.35], [3.02, CT, 7.95], { r: 0.004 }); b.box('quartz', [3.42, H1, 7.35], [3.54, CT, 7.95], { r: 0.004 })
    b.collide([0, 0, 5.5], [0.62, 2.4, 9.4]); b.collide([0, 0, 8.78], [3.54, 2.4, 9.4]); b.collide([2.92, 0, 6.87], [3.54, 2.4, 9.4])
    // backsplash
    b.box('backsplash', [0, CT, 5.52], [0.012, 1.45, 9.4], { r: 0 }); b.box('backsplash', [0.012, CT, 9.388], [3.54, 1.09, 9.4], { r: 0 }); b.box('backsplash', [2.13, 1.09, 9.388], [3.54, 1.5, 9.4], { r: 0 }); b.box('backsplash', [0.012, 1.09, 9.388], [0.87, 1.45, 9.4], { r: 0 }); b.box('backsplash', [3.528, CT, 6.9], [3.54, 1.45, 9.388], { r: 0 })
    // sink + tap
    b.box('chrome', [3.02, 0.7, 7.35], [3.42, 0.71, 7.95], { r: 0 }); for (const [p, q] of [[[3.02, 0.71, 7.35], [3.025, 0.875, 7.95]], [[3.415, 0.71, 7.35], [3.42, 0.875, 7.95]], [[3.025, 0.71, 7.35], [3.415, 0.875, 7.355]], [[3.025, 0.71, 7.945], [3.415, 0.875, 7.95]]]) b.box('chrome', p, q, { r: 0 })
    b.cyl('chrome', 3.47, CT, 7.65, 0.022, 0.03); b.tube('chrome', [[3.47, CT, 7.65], [3.47, 1.15, 7.65], [3.44, 1.27, 7.65], [3.34, 1.29, 7.65], [3.27, 1.22, 7.65], [3.26, 1.14, 7.65]], 0.012, { steps: 28, seg: 12 })
    // hob + hood
    b.box('screen', [2.22, CT, 8.86], [2.9, CT + 0.008, 9.3], { r: 0.003 })
    for (const [x, z, r] of [[2.37, 9.17, 0.045], [2.37, 8.97, 0.035], [2.56, 9.08, 0.055], [2.75, 9.17, 0.045], [2.75, 8.97, 0.035]]) { b.cyl('black', x, CT + 0.008, z, r, 0.014, { seg: 20 }); b.cyl('brass', x, CT + 0.02, z, r * 0.6, 0.006, { seg: 18 }); for (const a of [0, HP]) b.at(x, CT + 0.028, z, a, () => b.box('black', [-r * 1.7, 0, -0.004], [r * 1.7, 0.01, 0.004], { r: 0.001 })) }
    for (let i = 0; i < 4; i++) b.cyl('chrome', 2.45 + i * 0.075, CT + 0.008, 8.89, 0.014, 0.018, { seg: 14 })
    b.box('screen', [2.2, 1.5, 9.0], [2.92, 1.54, 9.39], { r: 0.003 }); b.box('kitchen_wall', [2.2, 1.54, 9.04], [2.92, 2.05, 9.39])
    // south uppers
    for (const [x0, x1] of [[2.2, 2.56], [2.56, 2.92], [2.92, 3.19]]) b.box('kitchen_wall', [x0 + 0.0015, 2.055, 9.04], [x1 - 0.0015, FC - 0.01, 9.4])
    b.box('kitchen_wall', [2.92, 1.45, 9.05], [2.935, 2.05, 9.39], { r: 0 }); for (const y of [1.45, 1.75, 2.035]) b.box('kitchen_wall', [2.935, y, 9.05], [3.19, y + 0.018, 9.39], { r: 0.001 }); b.box('kitchen_wall', [2.935, 1.468, 9.375], [3.19, 2.035, 9.39], { r: 0 })
    // east uppers
    let z = 6.9; for (const w of [0.42, 0.42, 0.42, 0.42, 0.42, 0.4]) { b.box('kitchen_wall', [3.2, 1.45, z + 0.0015], [3.54, 2.05, z + w - 0.0015]); b.box('kitchen_wall', [3.2, 2.055, z + 0.0015], [3.54, FC - 0.01, z + w - 0.0015]); z += w }
    b.at(3.54, 0, 6.9, -HP, () => strip(0.05, 2.1, 1.446, 0.28, 11))
    // west glass uppers with lit shelves
    b.at(0, 0, 7.9, HP, () => {
      b.box('walnut', [0, 1.45, 0], [2.3, 1.47, 0.34], { grain: 'x' }); b.box('walnut', [0, 2.05, 0], [2.3, 2.07, 0.34], { grain: 'x' }); for (const x of [0, 1.14, 2.28]) b.box('walnut', [x, 1.47, 0], [x + 0.02, 2.05, 0.34]); b.box('walnut', [0.02, 1.47, 0], [2.28, 2.05, 0.012], { grain: 'x' })
      b.box('glass', [0.02, 1.76, 0.015], [2.28, 1.768, 0.32], { r: 0 }); for (const x of [0.01, 1.15]) { b.box('glass_bronze', [x + 0.012, 1.462, 0.342], [x + 1.128, 2.058, 0.348], { r: 0 }); for (const [p, q] of [[[x, 1.45, 0.341], [x + 1.14, 1.466, 0.356]], [[x, 2.054, 0.341], [x + 1.14, 2.07, 0.356]], [[x, 1.466, 0.341], [x + 0.014, 2.054, 0.356]], [[x + 1.126, 1.466, 0.341], [x + 1.14, 2.054, 0.356]]]) b.box('brass', p, q, { r: 0.001 }) }
      strip(0.05, 2.25, 2.046, 0.05, 9); strip(0.05, 2.25, 1.446, 0.28, 11)
      b.props(() => { for (const y of [1.47, 1.768]) b.at(0, y, 0, 0, () => { for (let x = 0.15; x < 2.2; x += 0.17) if (Math.abs(x - 1.15) > 0.08) jar(x, 0.17, 0.05, rand(0.12, 0.19), C(['#efe8da', '#d9c7a8', '#e8e0d2', '#b9895a'])) }) })
      for (const y of [1.5, 1.78, 2.05]) b.box('kitchen_wall', [-0.72, y, 0], [-0.03, y + 0.028, 0.24])
      b.props(() => { b.at(0, 1.528, 0, 0, () => { jar(-0.6, 0.12, 0.045, 0.13, '#efe8da'); jar(-0.45, 0.12, 0.045, 0.16, '#cdb592'); bowl(-0.2, 0.12, 0.08, 0.06, '#5b6660') }); b.at(0, 1.808, 0, 0, () => { vase(-0.55, 0.12, 0.15, 0.05, '#a56a4c'); plant(-0.22, 0.12, 0.8) }); b.at(0, 2.078, 0, 0, () => bowl(-0.4, 0.12, 0.09, 0.07, '#8b5f3e')) })
    })
    // fridge
    b.box('steel', [0.02, 0.05, 4.72], [0.68, 1.215, 5.46], { r: 0.012, seg: 3 }); b.box('steel', [0.02, 1.235, 4.72], [0.68, 1.82, 5.46], { r: 0.012, seg: 3 }); b.box('black', [0.03, 1.2, 4.74], [0.66, 1.25, 5.44], { r: 0 }); b.box('black', [0.04, 0, 4.74], [0.62, 0.05, 5.44], { r: 0 }); for (const [y0, y1] of [[0.7, 1.15], [1.3, 1.65]]) b.tube('chrome', [[0.68, y0, 5.38], [0.725, y0 + 0.03, 5.38], [0.725, y1 - 0.03, 5.38], [0.68, y1, 5.38]], 0.01, { steps: 20 }); b.collide([0, 0, 4.66], [0.72, 2, 5.5]); b.box('kitchen_wall', [0, 1.86, 4.68], [0.6, FC - 0.01, 5.48])
    b.props(() => b.at(0, CT, 0, 0, () => { for (const [x, zz, h, c] of [[0.22, 8.9, 0.2, '#efe8da'], [0.36, 9.05, 0.15, '#cdb592'], [0.5, 9.12, 0.12, '#8b5f3e'], [3.3, 9.0, 0.18, '#efe8da'], [3.32, 9.18, 0.13, '#b9895a']]) jar(x, zz, 0.055, h, c); b.at(0.25, 0, 6.3, HP, () => { b.box('black', [-0.24, 0, -0.17], [0.24, 0.27, 0.17], { r: 0.012, seg: 2 }); b.box('screen', [-0.22, 0.03, 0.17], [0.1, 0.24, 0.174]); b.box('chrome', [0.115, 0.05, 0.172], [0.125, 0.22, 0.19]) }); b.box('walnut', [0.12, 0, 7.1], [0.42, 0.022, 7.5], { r: 0.008, seg: 2 }); b.at(0.27, 0.022, 7.3, 0, () => bowl(0, 0, 0.11, 0.07, '#efe8da')); for (let i = 0; i < 5; i++) b.ball('gloss', 0.27 + Math.cos(i * 1.26) * 0.05, 0.075, 7.3 + Math.sin(i * 1.26) * 0.05, 0.032, { color: C(['#c96a2c', '#d99035', '#b8452c']), seg: 14 }); plant(1.05, 9.15, 0.9) }))
    b.props(() => {
      b.at(2.02, CT, 9.12, 0.5, () => { // kettle
        b.lathe('steel', 0, 0, 0, [[0.001, 0], [0.078, 0], [0.082, 0.01], [0.075, 0.09], [0.058, 0.165], [0.05, 0.18], [0.02, 0.19], [0.001, 0.192]], { seg: 36 }); b.cyl('black', 0, 0.19, 0, 0.012, 0.022, { seg: 14 })
        b.tube('black', [[0.055, 0.165, 0], [0.12, 0.17, 0], [0.13, 0.09, 0], [0.085, 0.03, 0]], 0.009, { steps: 20 }); b.tube('steel', [[-0.06, 0.1, 0], [-0.1, 0.14, 0], [-0.115, 0.165, 0]], 0.014, { r2: 0.008, steps: 8 })
      })
      b.at(0.3, CT, 5.85, 0, () => { // utensils and boards
        b.cyl('gloss', 0, 0, 0, 0.055, 0.15, { color: '#e6dfd2', seg: 28 })
        for (const [dx, dz, h] of [[-0.02, 0.01, 0.31], [0.02, 0.015, 0.34], [0.005, -0.02, 0.29], [0.025, -0.015, 0.33]]) { b.tube('walnut', [[dx * 0.5, 0.03, dz * 0.5], [dx * 1.6, h - 0.05, dz * 1.6]], 0.005, { steps: 2 }); b.ball('walnut', dx * 1.75, h - 0.03, dz * 1.75, 0.02, { flat: 1.5, seg: 12, rings: 8 }) }
      })
      b.at(0.016, CT, 6.75, HP, () => { for (const [x, w, h, a] of [[0, 0.24, 0.36, 0.045], [0.12, 0.2, 0.28, 0.08]]) b.box('walnut', [x - w / 2, 0, a], [x + w / 2, h, a + 0.02], { r: 0.008, seg: 3, grain: 'y' }) })
      for (const [z, h, c] of [[8.62, 0.27, '#6b6f45'], [8.72, 0.24, '#8a5a2c']]) { b.cyl('gloss', 0.16, CT, z, 0.03, h * 0.68, { color: c, seg: 20 }); b.cyl('gloss', 0.16, CT + h * 0.68, z, 0.028, h * 0.18, { r2: 0.011, color: c, seg: 20 }); b.cyl('black', 0.16, CT + h * 0.86, z, 0.012, h * 0.12, { seg: 14 }) }
      b.box('linen', [2.905, 0.42, 8.1], [2.935, 0.87, 8.42], { r: 0.012, seg: 3, wrinkle: 0.008 }) // tea towel
    })
    b.box('linen', [0.92, 1.9, 9.42], [2.08, 2.12, 9.425], { r: 0 })
    for (const [x, zz] of [[0.36, 5.3], [1.77, 5.02], [0.36, 7.0], [3.1, 6.4], [1.2, 9.0], [0.36, 8.3], [2.56, 9.0], [3.05, 7.6]]) downlight(x, zz < 8.95 ? zz : 8.86, FC, 5)
    b.at(3.528, 1.2, 8.4, -HP, () => switches(0, -0.02, 1))
  })

  /* ================= hallway + pooja ================= */
  b.inRoom('hallway', () => {
    b.at(0, 0, 4.66, 0, () => { ['art2', 'art0', 'art1'].forEach((a, i) => frame(8.1 + i * 0.72, 1.5, 0.5, 0.68, a, 'walnut')) })
    for (const x of [7.7, 8.82, 9.95, 11.1]) downlight(x, 5.3, FC, 5.5)
    b.at(0, 0, 5.94, Math.PI, () => switches(-9.3, 1.2, 1))
    b.box('fabric', [7.7, 0, 4.98], [11.2, 0.01, 5.62], { r: 0.004, color: '#b59f82' })
    b.box('walnut', [7.14, 2.44, 4.6], [7.26, FC, 6.0], { grain: 'z' }); b.box('walnut', [7.14, 0, 5.94], [7.26, 2.44, 6.06], { grain: 'y' }); b.box('walnut', [7.14, 0, 4.54], [7.26, 2.44, 4.68], { grain: 'y' })
  })
  b.inRoom('pooja', () => {
    const g = '#7f8280'
    b.box('matte', [11.72, 0, 4.66], [11.88, 2.45, 4.72], { color: g }); b.box('matte', [11.72, 0, 5.88], [11.88, 2.45, 5.94], { color: g }); b.box('matte', [11.72, 2.45, 4.66], [11.88, FC, 5.94], { color: g })
    for (const z of [4.76, 4.86, 5.7, 5.8]) { b.box('walnut', [11.78, 0.05, z], [11.82, 2.45, z + 0.04], { grain: 'y' }); b.box('chrome', [11.777, 0, z - 0.002], [11.823, 0.05, z + 0.042]) }
    b.collide([11.72, 0, 4.66], [11.88, 2.4, 4.9]); b.collide([11.72, 0, 5.7], [11.88, 2.4, 5.94])
    // counter
    b.box('walnut_dark', [12.86, 0.06, 4.66], [13.4, 0.74, 5.94], { grain: 'z' }); b.box('marble', [12.83, 0.74, 4.66], [13.4, 0.78, 5.94]); b.box('brass', [12.856, 0.52, 4.7], [12.862, 0.535, 5.9], { r: 0 }); for (const z of [5.08, 5.5]) b.box('black', [12.857, 0.08, z], [12.8605, 0.73, z + 0.004], { r: 0 }); b.collide([12.83, 0, 4.66], [13.4, 2.2, 5.94])
    b.at(13.4, 0, 5.3, -HP, () => {
      // multifoil arch in a carved surround
      const arch = (w, y0, y1, lobes = 7) => { const p = [[-w, y0], [w, y0], [w, y1]]; const n = lobes * 8; for (let i = 0; i <= n; i++) { const t = (i / n) * Math.PI, k = 1 - 0.075 * (1 - Math.abs(Math.sin(t * lobes))) ** 1.2, tip = 1 + 0.42 * Math.max(0, 1 - Math.abs(t - HP) / 0.5) ** 1.5; p.push([Math.cos(t) * w * k, y1 + Math.sin(t) * w * k * tip]) } p.push([-w, y1]); return p }
      b.plate('jali', [[-0.46, 0.78], [0.46, 0.78], [0.46, 2.15], [-0.46, 2.15]], [arch(0.3, 0.79, 1.45)], 0.012, 0.05)
      b.plate('marble', [[-0.49, 0.78], [0.49, 0.78], [0.49, 2.18], [-0.49, 2.18]], [[[-0.46, 0.785], [0.46, 0.785], [0.46, 2.15], [-0.46, 2.15]]], 0.0, 0.062)
      for (const s of [-1, 1]) { b.box('walnut', [Math.min(s * 0.5, s * 0.63), 0.78, 0], [Math.max(s * 0.5, s * 0.63), FC, 0.05], { grain: 'y' }); b.box('brass', [s * 0.5 - 0.006, 0.78, 0.05], [s * 0.5 + 0.006, FC, 0.054], { r: 0 }) }
      strip(-0.44, 0.44, 2.19, 0.09, 12, false); b.glow([0, 1.2, 0.02], [0.27, 0, 0], [0, 0.004, 0], 20)
      b.props(() => b.at(0, 0.78, 0, 0, () => {
        const diya = (x, z, h) => b.lathe('brass', x, 0, z, [[0.001, 0], [0.045, 0], [0.04, 0.012], [0.012, 0.03], [0.01, h * 0.45], [0.016, h * 0.5], [0.009, h * 0.55], [0.009, h * 0.85], [0.045, h * 0.94], [0.04, h * 0.95], [0.001, h * 0.9]], { seg: 20 })
        for (const s of [-1, 1]) { diya(s * 0.4, 0.3, 0.3); b.ball('lamp', s * 0.4, 0.3, 0.3, 0.008, { flat: 1.9, seg: 8 }); diya(s * 0.2, 0.36, 0.09) }
        // kalash with leaves
        b.lathe('brass', 0, 0, 0.24, [[0.001, 0], [0.05, 0], [0.085, 0.05], [0.09, 0.09], [0.06, 0.13], [0.045, 0.145], [0.06, 0.165], [0.055, 0.165]]); b.ball('matte', 0, 0.21, 0.24, 0.05, { color: '#6d4a2c', flat: 1.15 }); for (let i = 0; i < 8; i++) b.leaf('leaf', 0, 0.155, 0.24, i * 0.785, 0.11, 0.035, 0.7, 0.4, '#4d7042')
        for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; b.ball('matte', Math.cos(a) * 0.15, 0.018, 0.27 + Math.sin(a) * 0.09, 0.021, { color: i % 3 ? '#e08a1e' : '#eeb42c', seg: 8, rings: 6 }) }
        b.lathe('gloss', -0.52, 0, 0.3, [[0.001, 0], [0.04, 0], [0.07, 0.05], [0.06, 0.1], [0.035, 0.12], [0.045, 0.135], [0.04, 0.135]], { color: '#b0633c' })
      }))
    })
    // bell
    b.tube('brass', [[12.55, FC, 5.3], [12.55, 2.2, 5.3]], 0.004, { steps: 2 }); b.lathe('brass', 12.55, 2.04, 5.3, [[0.066, 0], [0.07, 0.004], [0.052, 0.03], [0.042, 0.09], [0.034, 0.13], [0.012, 0.15], [0.01, 0.165], [0.001, 0.17]], { seg: 28 }); b.ball('brass', 12.55, 2.035, 5.3, 0.012)
    b.box('rug', [12.1, 0, 4.95], [12.75, 0.012, 5.65], { r: 0.005, world: true }); downlight(12.3, 5.3, FC, 5, { angle: 40 }); downlight(13.05, 4.95, FC, 3.5, { angle: 32 }); downlight(13.05, 5.65, FC, 3.5, { angle: 32 })
  })

  /* ================= master ================= */
  b.inRoom('master', () => {
    // headboard wall, facing east. local +x = world -z
    b.at(7.26, 0, 2.6, HP, () => {
      for (const s of [-1, 1]) for (let i = 0; i < 17; i++) { const x = s * (1.14 + i * 0.048) - 0.014; b.box('walnut', [x, 0, 0.012], [x + 0.028, FC, 0.045], { grain: 'y', r: 0.004 }) }
      for (const s of [-1, 1]) b.box('walnut_dark', [Math.min(s * 1.1, s * 1.93), 0, 0], [Math.max(s * 1.1, s * 1.93), FC, 0.014], { r: 0 })
      for (let i = 0; i < 4; i++) b.box('leatherette', [-1.06 + i * 0.53 + 0.002, 0.3, 0], [-1.06 + (i + 1) * 0.53 - 0.002, FC - 0.002, 0.06], { r: 0.014, seg: 2 })
      for (const s of [-1, 1]) { b.box('led', [s * 1.078 - 0.006, 0.02, 0.012], [s * 1.078 + 0.006, FC - 0.02, 0.02], { r: 0 }); b.glow([s * 1.078, 1.4, 0.03], [0.006, 0, 0], [0, 1.15, 0], 11) }
      // bed
      const c = '#a3917d'
      b.box('leatherette', [-0.95, 0.3, 0.06], [0.95, 1.12, 0.15], { r: 0.03, seg: 3 }); for (let i = 0; i < 5; i++) b.box('leatherette', [-0.93 + i * 0.372, 0.42, 0.13], [-0.93 + (i + 1) * 0.372 - 0.004, 1.1, 0.185], { r: 0.026, seg: 3, puff: 0.006 })
      b.box('leatherette', [-0.95, 0.08, 0.12], [0.95, 0.34, 2.2], { r: 0.03, seg: 2 }); b.box('linen', [-0.91, 0.32, 0.18], [0.91, 0.55, 2.16], { r: 0.06, seg: 3 }); b.box('linen', [-0.965, 0.24, 0.85], [0.965, 0.6, 2.2], { r: 0.06, seg: 4, puff: 0.016, wrinkle: 0.02 }); b.box('boucle', [-0.99, 0.2, 1.42], [0.99, 0.632, 1.98], { r: 0.05, seg: 3, puff: 0.008, wrinkle: 0.012, color: '#8a8262' }); b.box('linen', [-0.97, 0.4, 0.7], [0.97, 0.628, 0.98], { r: 0.055, seg: 4, wrinkle: 0.014 })
      for (const s of [-1, 1]) { b.at(s * 0.46, 0.6, 0.38, 0, () => cushion(0, 0, 0, 0.74, 0.46, '#f4eee4', 0.5)); cushion(s * 0.34, 0.6, 0.56, 0.48, 0.42, '#8d8264', 0.45, s * -0.08) } cushion(0, 0.6, 0.68, 0.5, 0.28, '#c4a884', 0.45)
      b.collide([-0.98, 0, 0], [0.98, 1.4, 2.22])
      for (const s of [-1, 1]) {
        b.box('walnut', [s * 1.32 - 0.27, 0.34, 0.045], [s * 1.32 + 0.27, 0.52, 0.45], { grain: 'x' }); b.box('black', [s * 1.32 - 0.26, 0.462, 0.449], [s * 1.32 + 0.26, 0.47, 0.4512], { r: 0 }); strip(s * 1.32 - 0.24, s * 1.32 + 0.24, 0.336, 0.1, 8); b.collide([s * 1.32 - 0.27, 0, 0], [s * 1.32 + 0.27, 1.4, 0.45])
        b.box('brass', [s * 1.32 - 0.02, 1.15, 0.045], [s * 1.32 + 0.02, 1.32, 0.06]); b.tube('brass', [[s * 1.32, 1.3, 0.06], [s * 1.32, 1.3, 0.12], [s * 1.32, 1.24, 0.22]], 0.017, { seg: 14 }); b.spot(s * 1.32, 1.23, 0.22, 2.4, { angle: 42, soft: 28, dir: [0, -1, 0.25] }); b.box('lamp', [s * 1.32 - 0.01, 1.224, 0.212], [s * 1.32 + 0.01, 1.228, 0.232], { r: 0 })
      }
      b.props(() => b.at(0, 0.52, 0, 0, () => { tableLamp(1.4, 0.2, 1); const y = stackBooks(-1.32, 0.24, 2); b.at(0, y, 0, 0, () => vase(-1.32, 0.24, 0.14, 0.065, '#cfc2ae')); switches }))
    })
    // wardrobe + window seat on the north wall
    b.box('walnut', [7.3, 0, 0.002], [7.33, FC - 0.05, 0.63]); b.box('walnut', [10.5, 0, 0.002], [10.55, FC - 0.05, 0.63]); b.box('walnut', [7.3, FC - 0.05, 0.002], [10.55, FC, 0.63], { grain: 'x' }); b.box('walnut', [7.33, 0, 0.002], [10.5, 0.08, 0.6], { grain: 'x' }); b.box('black', [7.33, 0.08, 0.01], [10.5, FC - 0.05, 0.58], { r: 0 })
    for (let i = 0; i < 4; i++) { const w = 3.17 / 4, x = 7.33 + i * w; b.box('lacquer_taupe', [x + 0.006, 0.085, 0.59], [x + w - 0.006, FC - 0.055, 0.612], { r: 0.003 }) } b.collide([7.3, 0, 0], [10.55, 2.5, 0.63])
    b.box('walnut', [10.55, 0.06, 0.002], [13.4, 0.4, 0.55], { grain: 'x' }); b.box('black', [10.55, 0, 0.002], [13.4, 0.06, 0.5], { r: 0 }); b.box('black', [11.97, 0.07, 0.549], [11.974, 0.39, 0.5512], { r: 0 }); b.box('fabric', [10.57, 0.4, 0.02], [13.38, 0.5, 0.56], { r: 0.025, seg: 3, puff: 0.012, wrinkle: 0.004, color: '#8f866f' }); b.collide([10.55, 0, 0], [13.4, 1.4, 0.56])
    cushion(10.85, 0.52, 0.22, 0.42, 0.4, '#8d8264', 0.3, 0.2); cushion(11.2, 0.52, 0.2, 0.38, 0.34, '#c4a884', 0.3, 0.05); cushion(13.05, 0.52, 0.22, 0.42, 0.4, '#e9dfcd', 0.3, -0.25)
    b.box('walnut', [10.55, 2.42, 0.13], [13.4, FC, 0.155], { grain: 'x' }); b.at(0, 0, 0.07, 0, () => { b.curtain('sheer', 10.62, 11.4, 0.51, 2.58, { folds: 9, depth: 0.03 }); b.curtain('sheer', 12.75, 13.36, 0.51, 2.58, { folds: 7, depth: 0.03 }) })
    b.cyl('brass', 12.4, 1.55, 0.75, 0.003, 1.25, { seg: 6 }); b.cyl('brass', 12.4, 1.3, 0.75, 0.016, 0.26, { seg: 14 }); b.spot(12.4, 1.29, 0.75, 1.8, { angle: 45 })
    // marble media wall, facing west. local +x = world +z
    b.at(13.4, 0, 2.55, -HP, () => {
      const N = (x0, x1) => [x0, x1]
      for (const [x0, x1] of [N(-1.9, -1.3), N(-1.05, 1.05), N(1.3, 1.9)]) b.box('marble', [x0, 0.95, 0], [x1, FC, 0.09], { r: 0.002 })
      for (const s of [-1, 1]) {
        const x0 = Math.min(s * 1.05, s * 1.3), x1 = x0 + 0.25
        b.box('marble', [x0, 0.95, 0], [x1, 1.05, 0.09], { r: 0.002 }); b.box('marble', [x0, 1.95, 0], [x1, FC, 0.09], { r: 0.002 }); b.box('walnut', [x0, 1.05, 0], [x1, 1.95, 0.01]); for (const y of [1.05, 1.35, 1.65, 1.94]) b.box('brass', [x0, y - 0.005, 0.01], [x1, y + 0.005, 0.088], { r: 0.001 }); for (const e of [x0, x1 - 0.008]) b.box('brass', [e, 1.05, 0.01], [e + 0.008, 1.95, 0.096], { r: 0.001 })
        strip(x0 + 0.03, x1 - 0.03, 1.932, 0.03, 13); strip(x0 + 0.03, x1 - 0.03, 1.642, 0.03, 9); strip(x0 + 0.03, x1 - 0.03, 1.342, 0.03, 9)
        b.props(() => { b.at(0, 1.055, 0, 0, () => vase(x0 + 0.125, 0.052, 0.2, 0.04, '#e6dccb')); b.at(0, 1.355, 0, 0, () => vase(x0 + 0.125, 0.052, 0.16, 0.04, '#b9a58c')); b.at(0, 1.655, 0, 0, () => vase(x0 + 0.125, 0.052, 0.2, 0.038, '#d8cbb6')) })
      }
      b.box('black', [-0.73, 1.1, 0.09], [0.73, 1.93, 0.125], { r: 0.004 }); b.box('screen', [-0.72, 1.11, 0.124], [0.72, 1.92, 0.1268], { r: 0 })
      b.box('walnut', [-1.9, 0.5, 0], [1.9, 0.54, 0.4], { grain: 'x' }); for (const [x0, x1, m] of [[-1.9, -1.0, 'lacquer_taupe'], [-1.0, 1.0, 'walnut'], [1.0, 1.9, 'lacquer_taupe']]) b.box(m, [x0 + 0.002, 0.24, 0], [x1 - 0.002, 0.498, 0.385], { grain: 'x' }); b.box('black', [-0.98, 0.368, 0.384], [0.98, 0.374, 0.3862], { r: 0 }); strip(-1.85, 1.85, 0.236, 0.1, 10); strip(-1.85, 1.85, 0.946, 0.05, 10); b.collide([-1.9, 0, 0], [1.9, 1.8, 0.41])
      b.props(() => b.at(0, 0.54, 0, 0, () => { const y = stackBooks(1.45, 0.2, 2); b.at(0, y, 0, 0, () => vase(1.45, 0.2, 0.15, 0.07, '#e6dccb')); b.model('vase_tall', -1.5, 0, 0.2, { s: 0.72 }); plant(-1.15, 0.2, 0.9) }))
    })
    rug(8.4, 1.0, 10.9, 4.05); fan('fan_master', 10.2, 2.35, '#b39a78')
    for (const [x, z] of [[8, 0.95], [9.2, 0.95], [10.2, 0.95], [12, 0.95], [7.75, 4.1], [9.2, 4.1], [11.1, 4.1], [12.75, 1.2], [12.75, 2.55], [12.75, 3.9]]) downlight(x, z > 0.9 && z < 1 ? 0.82 : z, FC, 5.2)
    b.at(0, 0, 4.54, Math.PI, () => { frame(-8.9, 1.42, 0.7, 0.95, 'art1', 'brass'); airCon(-9.95, 2.2); switches(-10.35, 1.2, 2) })
  })

  /* ================= bedroom 2 ================= */
  b.inRoom('bedroom2', () => {
    b.at(13.4, 0, 7.95, -HP, () => {
      const c = '#6f7f78'
      b.box('fabric', [-0.86, 0.25, 0], [0.86, 1.15, 0.09], { r: 0.035, seg: 3, color: c }); for (let i = 0; i < 3; i++) b.box('fabric', [-0.84 + i * 0.56, 0.4, 0.06], [-0.84 + (i + 1) * 0.56 - 0.004, 1.13, 0.125], { r: 0.03, seg: 3, puff: 0.008, color: c })
      b.box('walnut', [-0.82, 0.12, 0.09], [0.82, 0.32, 2.1], { grain: 'z', r: 0.01 }); b.box('linen', [-0.79, 0.31, 0.12], [0.79, 0.52, 2.06], { r: 0.06, seg: 3 }); b.box('linen', [-0.84, 0.27, 0.8], [0.84, 0.565, 2.1], { r: 0.055, seg: 4, puff: 0.014, wrinkle: 0.018 }); b.box('fabric', [-0.86, 0.24, 1.37], [0.86, 0.594, 1.9], { r: 0.045, seg: 3, puff: 0.008, wrinkle: 0.011, color: '#a06a4c' }); b.box('linen', [-0.845, 0.38, 0.68], [0.845, 0.592, 0.92], { r: 0.05, seg: 4, wrinkle: 0.012 }); for (const x of [-0.75, 0.75]) b.box('black', [x - 0.02, 0, 1.9], [x + 0.02, 0.12, 1.94])
      for (const s of [-1, 1]) { cushion(s * 0.4, 0.55, 0.32, 0.68, 0.44, '#f4eee4', 0.5); cushion(s * 0.28, 0.55, 0.5, 0.44, 0.38, s > 0 ? '#6f7f78' : '#d9c8ae', 0.45, s * -0.1) } b.collide([-0.86, 0, 0], [0.86, 1.4, 2.12])
      b.box('walnut', [0.9, 0.3, 0], [1.34, 0.48, 0.4], { grain: 'x' }); b.collide([0.88, 0, 0], [1.36, 1.4, 0.4]); strip(0.95, 1.3, 0.296, 0.1, 7); b.props(() => b.at(0, 0.48, 0, 0, () => tableLamp(1.12, 0.2, 1.3)))
    })
    b.box('walnut', [11.2, 0, 6.06], [11.23, FC - 0.04, 6.66]); b.box('walnut', [13.36, 0, 6.06], [13.4, FC - 0.04, 6.66]); b.box('walnut', [11.2, FC - 0.04, 6.06], [13.4, FC, 6.66], { grain: 'x' }); b.box('walnut', [11.23, 0, 6.07], [13.36, 0.08, 6.63], { grain: 'x' }); b.box('black', [11.23, 0.08, 6.07], [13.36, FC - 0.04, 6.62], { r: 0 })
    for (let i = 0; i < 4; i++) { const w = 2.13 / 4, x = 11.23 + i * w; b.box(i % 3 ? 'lacquer_taupe' : 'walnut', [x + 0.002, 0.085, 6.625], [x + w - 0.002, FC - 0.045, 6.645], { grain: 'y' }); b.box('brass', [x + (i % 2 ? 0.03 : w - 0.04), 1.0, 6.645], [x + (i % 2 ? 0.04 : w - 0.03), 1.3, 6.66]) } b.collide([11.2, 0, 6.06], [13.4, 2.5, 6.66])
    // desk
    b.at(9.66, 0, 8.25, HP, () => {
      b.box('walnut', [-0.65, 0.7, 0], [0.65, 0.74, 0.52], { grain: 'x' }); b.box('walnut', [-0.65, 0.56, 0], [-0.2, 0.7, 0.48], { grain: 'x' }); for (const x of [-0.62, 0.62]) for (const z of [0.05, 0.46]) b.box('black', [x - 0.012, 0, z - 0.012], [x + 0.012, 0.7, z + 0.012]); b.collide([-0.65, 0, 0], [0.65, 1.3, 0.54])
      for (const y of [1.35, 1.72]) { b.box('walnut', [-0.6, y, 0], [0.6, y + 0.03, 0.22], { grain: 'x' }); strip(-0.55, 0.55, y - 0.003, 0.04, 7) }
      b.props(() => { b.at(0, 1.38, 0, 0, () => { books(-0.5, 0.03, 9, 0.22); plant(0.3, 0.11, 0.8) }); b.at(0, 1.75, 0, 0, () => { vase(-0.35, 0.11, 0.2, 0.06, '#d9c8ae'); books(0.05, 0.03, 5, 0.2) }); b.at(0, 0.74, 0, 0, () => { b.box('chrome', [-0.18, 0, 0.18], [0.16, 0.012, 0.41], { r: 0.004 }); b.with(new b.m.constructor().makeRotationX(-0.3).setPosition(0, 0.012, 0.18), () => { b.box('chrome', [-0.18, 0, -0.006], [0.16, 0.22, 0], { r: 0.003 }); b.box('screen', [-0.175, 0.006, 0], [0.155, 0.215, 0.0015], { r: 0 }) }); b.cyl('matte', 0.42, 0, 0.18, 0.035, 0.1, { color: '#a0664a' }) }) })
    })
    b.at(10.48, 0, 8.3, -HP, () => { b.box('fabric', [-0.23, 0.42, -0.22], [0.23, 0.49, 0.22], { r: 0.03, seg: 2, color: '#d9c8ae' }); b.box('fabric', [-0.22, 0.58, -0.26], [0.22, 0.84, -0.21], { r: 0.022, seg: 2, color: '#d9c8ae' }); for (const s of [-1, 1]) { b.tube('walnut', [[s * 0.2, 0, -0.25], [s * 0.2, 0.45, -0.2], [s * 0.2, 0.82, -0.24]], 0.013); b.tube('walnut', [[s * 0.2, 0, 0.2], [s * 0.19, 0.43, 0.18]], 0.012, { steps: 2 }) } b.collide([-0.2, 0, -0.26], [0.2, 1.2, 0.2]) })
    b.at(0, 0, 9.3, 0, () => { b.curtain('drape', 10.32, 10.68, 0.02, 2.52, { folds: 5, depth: 0.035, color: '#a59c8b' }); b.curtain('drape', 12.15, 12.5, 0.02, 2.52, { folds: 5, depth: 0.035 }) }); b.box('brass', [10.2, 2.5, 9.29], [12.6, 2.52, 9.31], { r: 0.006 })
    rug(10.65, 7.0, 12.3, 9.05); for (const [x, z] of [[10.2, 6.7], [10.2, 8.4], [12, 6.98], [11.4, 9.0], [12.9, 7.1], [12.9, 8.9]]) downlight(x, z, FC, 4.8)
    b.at(9.66, 0, 7.25, HP, () => frame(0, 1.5, 0.5, 0.68, 'art2'))
  })

  /* ================= bathroom ================= */
  b.inRoom('bathroom', () => {
    b.at(7.26, 0, 7.5, HP, () => {
      b.box('walnut', [-0.6, 0.45, 0], [0.6, 0.8, 0.46], { grain: 'x' }); b.box('marble', [-0.61, 0.8, 0], [0.61, 0.835, 0.48]); b.box('black', [-0.002, 0.46, 0.459], [0.002, 0.79, 0.4612], { r: 0 }); strip(-0.55, 0.55, 0.446, 0.1, 8); b.collide([-0.61, 0, 0], [0.61, 1.6, 0.48])
      b.lathe('gloss', 0, 0.835, 0.24, [[0.001, 0], [0.13, 0], [0.19, 0.06], [0.205, 0.12], [0.195, 0.12], [0.175, 0.055], [0.12, 0.02], [0.001, 0.015]], { color: '#f7f4ee', seg: 40 }); b.tube('brass', [[0, 1.12, 0.0], [0, 1.12, 0.14], [0, 1.1, 0.17], [0, 1.07, 0.175]], 0.011, { steps: 16 })
      b.box('brass', [-0.46, 1.2, 0], [0.46, 2.1, 0.022], { r: 0.004 }); b.box('mirror', [-0.45, 1.21, 0.02], [0.45, 2.09, 0.0235], { r: 0 }); strip(-0.42, 0.42, 2.11, 0.02, 14, false); for (const s of [-1, 1]) b.spot(s * 0.4, 2.2, 0.25, 3, { angle: 60, dir: [0, -1, -0.1] })
      b.props(() => b.at(0, 0.835, 0, 0, () => { b.cyl('gloss', 0.42, 0, 0.2, 0.032, 0.13, { color: '#8c5a32', seg: 28 }); b.cyl('black', 0.42, 0.13, 0.2, 0.01, 0.03, { seg: 14 }); b.box('black', [0.38, 0.156, 0.192], [0.43, 0.166, 0.208], { r: 0.004, seg: 2 }); b.cyl('matte', 0.5, 0, 0.13, 0.034, 0.09, { color: '#e9e1d4', seg: 24 }); plant(-0.45, 0.2, 0.75) }))
    })
    b.at(9.54, 0, 7.55, -HP, () => { const W = '#f7f4ee'; b.box('gloss', [-0.18, 0.3, 0], [0.18, 0.4, 0.5], { r: 0.05, seg: 4, color: W }); b.box('gloss', [-0.15, 0.16, 0], [0.15, 0.34, 0.4], { r: 0.07, seg: 4, color: W }); b.box('gloss', [-0.185, 0.4, 0.02], [0.185, 0.43, 0.51], { r: 0.014, seg: 3, color: W }); b.box('brass', [-0.11, 1.0, 0], [0.11, 1.14, 0.01]); b.box('stone_bath', [-0.45, 0, -0.0], [0.45, 1.2, 0.002], { r: 0 }); b.collide([-0.2, 0, 0], [0.2, 1.2, 0.52]) })
    // shower
    b.box('stone_dark', [7.26, 0, 8.34], [9.54, 0.03, 8.4]); b.box('glass', [8.2, 0.03, 8.365], [9.54, 2.1, 8.375], { r: 0 }); b.box('brass', [8.19, 0.03, 8.355], [8.205, 2.1, 8.385]); b.box('brass', [8.2, 2.1, 8.355], [9.54, 2.115, 8.385]); b.collide([8.19, 0, 8.34], [9.54, 2.1, 8.4])
    b.tube('brass', [[9.53, 1.0, 8.95], [9.5, 1.02, 8.95], [9.5, 2.1, 8.95], [9.44, 2.18, 8.95], [9.2, 2.18, 8.95]], 0.01, { steps: 36 }); b.cyl('brass', 9.2, 2.155, 8.95, 0.12, 0.012, { seg: 36 }); b.box('brass', [9.5, 1.0, 8.88], [9.54, 1.05, 9.02])
    b.box('mirror', [9.525, 1.2, 8.55], [9.5405, 1.55, 8.75], { r: 0 })
    b.tube('chrome', [[9.53, 1.3, 6.95], [9.47, 1.3, 6.95], [9.47, 1.3, 7.25], [9.53, 1.3, 7.25]], 0.008, { steps: 24 }); b.box('linen', [9.45, 0.85, 6.98], [9.49, 1.315, 7.22], { r: 0.016, seg: 3, wrinkle: 0.01 })
    b.at(7.52, 0, 7.5, 0, () => { for (let i = 0; i < 3; i++) b.box('linen', [-0.12, 0.2 + i * 0.062, -0.3], [0.12, 0.26 + i * 0.062, 0.02], { r: 0.026, seg: 4, wrinkle: 0.005 }); b.box('walnut', [-0.2, 0.17, -0.5], [0.2, 0.198, 0.5], { grain: 'z' }) })
    for (const [x, z] of [[7.9, 6.6], [8.9, 7.55], [8.4, 8.9], [7.75, 7.5]]) downlight(x, z, 2.45, 4.6)
  })

  /* ================= balcony ================= */
  b.inRoom('balcony', () => {
    for (const [p, q] of [[[1.6, -0.2, -2.05], [6.4, 0.1, -1.95]], [[1.55, -0.2, -2.05], [1.65, 0.1, -0.2]], [[6.35, -0.2, -2.05], [6.45, 0.1, -0.2]]]) { b.box('paint', p, q, { r: 0 }) }
    b.box('glass', [1.65, 0.1, -2.006], [6.35, 1.08, -1.994], { r: 0 }); b.box('glass', [1.594, 0.1, -1.95], [1.606, 1.08, -0.2], { r: 0 }); b.box('glass', [6.394, 0.1, -1.95], [6.406, 1.08, -0.2], { r: 0 })
    b.box('black', [1.57, 1.08, -2.03], [6.43, 1.12, -1.97]); b.box('black', [1.57, 1.08, -1.97], [1.63, 1.12, -0.2]); b.box('black', [6.37, 1.08, -1.97], [6.43, 1.12, -0.2]); for (const x of [1.6, 3.2, 4.8, 6.4]) b.box('black', [x - 0.02, 0.1, -2.02], [x + 0.02, 1.08, -1.98])
    b.collide([1.5, 0, -2.1], [6.5, 2.4, -1.95]); b.collide([1.5, 0, -2.1], [1.65, 2.4, 0]); b.collide([6.35, 0, -2.1], [6.5, 2.4, 0])
    for (let x = 1.7; x < 6.4; x += 0.42) b.box('walnut', [x, 2.72, -2.0], [x + 0.05, 2.86, -0.2], { grain: 'z' }); b.box('walnut', [1.55, 2.6, -2.05], [6.45, 2.72, -1.97], { grain: 'x' }); for (const x of [1.57, 6.35]) b.box('walnut', [x, 0.1, -2.04], [x + 0.08, 2.6, -1.98])
    const chair = (x, z, r) => { b.at(x, 0, z, r, () => { b.box('fabric', [-0.29, 0.28, -0.26], [0.29, 0.4, 0.3], { r: 0.045, seg: 3, puff: 0.015, color: '#ddd0bb' }); b.box('fabric', [-0.29, 0.38, -0.33], [0.29, 0.78, -0.2], { r: 0.05, seg: 3, puff: 0.02, color: '#ddd0bb' }); for (const s of [-1, 1]) { b.tube('black', [[s * 0.32, 0, 0.3], [s * 0.32, 0.55, 0.28], [s * 0.32, 0.56, -0.25], [s * 0.32, 0, -0.33]], 0.011, { steps: 30 }) } b.box('black', [-0.32, 0.24, -0.28], [0.32, 0.27, 0.28]) }) }
    chair(2.15, -1.15, 1.0); chair(3.5, -1.45, -0.65); b.collide([1.7, 0, -1.55], [2.6, 1.2, -0.75]); b.collide([3.1, 0, -1.85], [3.95, 1.2, -1.05]); b.cyl('walnut', 2.85, 0.4, -1.55, 0.22, 0.025, { seg: 32 }); b.cyl('black', 2.85, 0, -1.55, 0.02, 0.4); b.cyl('black', 2.85, 0, -1.55, 0.14, 0.012, { seg: 24 }); b.collide([2.65, 0, -1.75], [3.05, 1, -1.35])
    b.props(() => { b.at(2.85, 0.425, -1.55, 0, () => plant(0, 0, 0.8, '#a0664a')); b.at(6.0, 0, -1.6, 0, () => plant(0, 0, 1, '#d9cdbb', 'tree')); b.at(5.95, 0, -0.95, 0, () => plant(0, 0, 0.95, null, 'mid')); b.at(1.95, 0, -0.45, 0, () => plant(0, 0, 0.95, '#c9b9a4', 'low')) }); b.collide([5.75, 0, -1.95], [6.35, 1.4, -0.75]); b.collide([1.65, 0, -0.65], [2.15, 1.3, -0.2])
    for (const x of [1.8, 6.05]) { b.box('black', [x - 0.04, 1.75, -0.26], [x + 0.04, 1.95, -0.2]); b.spot(x, 1.74, -0.25, 1.6, { angle: 45 }); b.spot(x, 1.96, -0.25, 1.2, { angle: 45, dir: [0, 1, 0] }) }
  })

  /* ================= lobby (outside the main door) ================= */
  b.inRoom('lobby', () => {
    b.box('paint', [4.9, 0, 9.6], [5, CH, 11.9], { r: 0 }); b.box('paint', [7.8, 0, 9.6], [7.9, CH, 11.9], { r: 0 }); b.box('paint', [4.9, 0, 11.8], [7.9, CH, 11.9], { r: 0 }); b.collide([4.9, 0, 9.6], [5, 2.4, 11.9]); b.collide([7.8, 0, 9.6], [7.9, 2.4, 11.9]); b.collide([4.9, 0, 11.8], [7.9, 2.4, 11.9])
    b.box('walnut', [5.0, 0, 9.6], [5.84, FC, 9.63], { grain: 'y' }); b.box('walnut', [6.96, 0, 9.6], [7.8, FC, 9.63], { grain: 'y' }); b.box('walnut', [5.84, 2.22, 9.6], [6.96, FC, 9.63], { grain: 'x' }); b.box('rug', [5.95, 0, 9.75], [6.85, 0.014, 10.3], { r: 0.005, world: true })
    b.at(5.35, 0, 9.95, 0, () => plant(0, 0, 1.05, '#4a3d33', 'tree')); b.at(0, 0, 9.63, 0, () => { b.box('brass', [7.2, 1.45, 0], [7.5, 1.6, 0.008]); b.box('black', [7.02, 1.1, 0], [7.08, 1.24, 0.012]) }); for (const x of [5.5, 6.4, 7.3]) downlight(x, 10.0, FC, 5.5); downlight(6.4, 11.1, FC, 4)
  })

  return b
}
