/**
 * Procedural, tileable PBR textures for the DEMO apartment.
 * Every texture is generated from noise or SVG, so there is nothing to license.
 * Grain always runs along V.
 */
import sharp from 'sharp'

/* ---------- periodic noise ---------- */
function makeNoise(seed) {
  const perm = new Uint32Array(65536)
  let s = seed * 7919 + 13
  for (let i = 0; i < perm.length; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    perm[i] = s >>> 8
  }
  const h = (x, y) => perm[(x * 374 + y * 6689) & 65535] / 16777216
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10)
  /** Value noise with integer period (px, py); returns 0..1 */
  const n = (x, y, px, py) => {
    const xi = Math.floor(x), yi = Math.floor(y)
    const fx = fade(x - xi), fy = fade(y - yi)
    const m = (a, p) => ((a % p) + p) % p
    const x0 = m(xi, px), x1 = m(xi + 1, px), y0 = m(yi, py), y1 = m(yi + 1, py)
    const a = h(x0, y0), b = h(x1, y0), c = h(x0, y1), d = h(x1, y1)
    return a + (b - a) * fx + (c - a + (a - b - c + d) * fx) * fy
  }
  /** u,v in 0..1; fx,fy integer base frequencies */
  const fbm = (u, v, fx, fy, oct = 5, gain = 0.5) => {
    let amp = 1, sum = 0, tot = 0
    for (let o = 0; o < oct; o++) {
      const k = 1 << o
      sum += amp * n(u * fx * k + o * 17, v * fy * k + o * 31, fx * k, fy * k)
      tot += amp
      amp *= gain
    }
    return sum / tot
  }
  return { n, fbm }
}

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
const mix = (a, b, t) => a + (b - a) * t
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]

function paint(size, fn) {
  const rgb = Buffer.alloc(size * size * 3)
  const height = new Float32Array(size * size)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const [c, h] = fn(x / size, y / size)
    const i = y * size + x
    rgb[i * 3] = clamp(c[0], 0, 255); rgb[i * 3 + 1] = clamp(c[1], 0, 255); rgb[i * 3 + 2] = clamp(c[2], 0, 255)
    height[i] = h
  }
  return { rgb, height, size }
}

function normalFrom(height, size, strength) {
  const out = Buffer.alloc(size * size * 3)
  const at = (x, y) => height[((y + size) % size) * size + ((x + size) % size)]
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (at(x - 1, y) - at(x + 1, y)) * strength
    const dy = (at(x, y - 1) - at(x, y + 1)) * strength
    const l = Math.hypot(dx, dy, 1)
    const i = (y * size + x) * 3
    // glTF: +Y up in texture space, image rows run downwards
    out[i] = (dx / l * 0.5 + 0.5) * 255; out[i + 1] = (-dy / l * 0.5 + 0.5) * 255; out[i + 2] = (1 / l * 0.5 + 0.5) * 255
  }
  return out
}

const enc = (buf, size, q = 86) => sharp(buf, { raw: { width: size, height: size, channels: 3 } }).webp({ quality: q }).toBuffer()

async function finish(p, { normal = 0, q } = {}) {
  let r = 0, g = 0, b = 0
  const lin = (v) => Math.pow(v / 255, 2.2)
  for (let i = 0; i < p.rgb.length; i += 3) { r += lin(p.rgb[i]); g += lin(p.rgb[i + 1]); b += lin(p.rgb[i + 2]) }
  const k = 3 / p.rgb.length
  return {
    map: await enc(p.rgb, p.size, q),
    normal: normal ? await enc(normalFrom(p.height, p.size, normal), p.size, 88) : null,
    avg: [r * k, g * k, b * k],
  }
}

async function fromSvg(svg, w, h, q = 88) {
  const { data } = await sharp(Buffer.from(svg)).resize(w, h).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  let r = 0, g = 0, b = 0
  for (let i = 0; i < data.length; i += 3) { r += (data[i] / 255) ** 2.2; g += (data[i + 1] / 255) ** 2.2; b += (data[i + 2] / 255) ** 2.2 }
  const k = 3 / data.length
  return { data, map: await sharp(data, { raw: { width: w, height: h, channels: 3 } }).webp({ quality: q }).toBuffer(), avg: [r * k, g * k, b * k], normal: null }
}

/* ---------- materials ---------- */
function woodField(N, u, v, bands, warp) {
  const w = N.fbm(u, v, 2, 1, 4)
  const w2 = N.fbm(u, v, 5, 2, 3)
  const t = u * bands + (w - 0.5) * warp + (w2 - 0.5) * 1.1
  // periodic in u because `bands` is an integer
  const ring = 0.5 + 0.5 * Math.sin(t * Math.PI * 2)
  const fibre = N.fbm(u, v, 128, 3, 3, 0.6)
  const pore = smooth(0.7, 0.86, N.n(u * 256, v * 24, 256, 24)) * smooth(0.35, 0.7, N.n(u * 64, v * 10, 64, 10))
  const tone = N.fbm(u, v, 3, 1, 3)
  return { ring, fibre, pore, tone }
}

function wood(seed, dark, mid, light, { bands = 5, warp = 3.4 } = {}) {
  const N = makeNoise(seed)
  return paint(1024, (u, v) => {
    const { ring, fibre, pore, tone } = woodField(N, u, v, bands, warp)
    let t = ring * 0.42 + fibre * 0.4 + tone * 0.35 - 0.08
    let c = t < 0.5 ? mix3(dark, mid, t * 2) : mix3(mid, light, (t - 0.5) * 2)
    c = c.map((x) => x * (1 - pore * 0.13) * (0.93 + fibre * 0.14))
    return [c, fibre * 0.5 - pore * 0.6 + ring * 0.1]
  })
}

function planks(seed) {
  const N = makeNoise(seed)
  const cols = 6
  const tones = [0, 0.16, -0.08, 0.09, -0.14, 0.05]
  return paint(1024, (u, v) => {
    const ci = Math.floor(u * cols)
    const off = (ci * 0.37) % 1
    const vv = (v + off) % 1
    const half = vv < 0.5 ? 0 : 1
    const id = ci * 2 + half
    const f = woodField(N, (u * 0.9 + id * 0.137) % 1, (v + id * 0.213) % 1, 7, 2.6)
    const tone = tones[id % 6] + (id % 3) * 0.03
    const t = clamp(f.ring * 0.3 + f.fibre * 0.42 + f.tone * 0.3 + tone)
    let c = mix3([134, 104, 76], [196, 164, 128], t)
    const eu = Math.abs(u * cols - Math.round(u * cols)) / cols
    const ev = Math.min(Math.abs(vv), Math.abs(vv - 0.5), Math.abs(vv - 1))
    const seam = Math.max(1 - smooth(0.0004, 0.0018, eu), 1 - smooth(0.0002, 0.001, ev))
    c = c.map((x) => x * (1 - seam * 0.55) * (1 - f.pore * 0.12))
    return [c, f.fibre * 0.25 - seam * 1.2]
  })
}

function marble(seed, base, veinA, veinB, { strength = 1, tile = 0, grout = [190, 180, 165] } = {}) {
  const N = makeNoise(seed)
  return paint(1024, (u, v) => {
    const wx = N.fbm(u, v, 2, 2, 5) - 0.5, wy = N.fbm(u, v, 3, 2, 5) - 0.5
    const p = u * 1 + v * 2 + wx * 2.1 + wy * 0.8
    const r1 = 1 - Math.abs(Math.sin(p * Math.PI))
    const r2 = 1 - Math.abs(Math.sin((u * 3 - v * 1 + wy * 2.6) * Math.PI))
    const mask = smooth(0.42, 0.68, N.fbm(u, v, 3, 3, 3))
    const v1 = Math.pow(r1, 26) * (0.35 + mask * 0.65) + Math.pow(r1, 5) * 0.12
    const v2 = Math.pow(r2, 40) * mask * 0.7
    const cloud = N.fbm(u, v, 3, 3, 5)
    let c = base.map((x) => x * (0.955 + cloud * 0.075))
    c = mix3(c, veinA, clamp(v1 * strength)); c = mix3(c, veinB, clamp(v2 * strength))
    let h = 0
    if (tile) {
      const e = Math.min(Math.abs(u * tile - Math.round(u * tile)), Math.abs(v * tile - Math.round(v * tile))) / tile
      const g = 1 - smooth(0.0006, 0.0016, e)
      const id = Math.floor(u * tile) * 3 + Math.floor(v * tile)
      c = c.map((x) => x * (0.985 + (id % 4) * 0.008))
      c = mix3(c, grout, g * 0.75); h = -g
    }
    return [c, h]
  })
}

function weave(seed, threads, contrast, slub) {
  const N = makeNoise(seed)
  return paint(512, (u, v) => {
    const a = Math.sin(u * threads * Math.PI * 2), b = Math.sin(v * threads * Math.PI * 2)
    const over = (Math.floor(u * threads) + Math.floor(v * threads)) % 2
    const h = over ? Math.abs(a) * 0.9 : Math.abs(b) * 0.9
    const s = N.fbm(u, v, 24, 24, 3) * slub + N.fbm(u, v, 96, 96, 2) * 0.35
    const g = 255 * clamp(1 - contrast + contrast * (h * 0.6 + s * 0.7))
    return [[g, g, g * 0.985], h + s]
  })
}

function rug(seed) {
  const N = makeNoise(seed)
  return paint(1024, (u, v) => {
    const rows = 64
    const r = Math.abs(Math.sin(v * rows * Math.PI)), k = Math.abs(Math.sin((u * 96 + (Math.floor(v * rows) % 2) * 0.5) * Math.PI))
    const s = N.fbm(u, v, 8, 8, 5), f = N.fbm(u, v, 160, 160, 2)
    const h = r * 0.6 + k * 0.4 + f * 0.4
    const t = clamp(0.35 + h * 0.4 + (s - 0.5) * 0.16)
    return [mix3([150, 132, 110], [222, 208, 188], t), h]
  })
}

function plaster(seed) {
  const N = makeNoise(seed)
  return paint(512, (u, v) => {
    const s = N.fbm(u, v, 5, 5, 6), g = 250 + (s - 0.5) * 9
    return [[g, g, g], N.fbm(u, v, 40, 40, 4)]
  })
}

const rnd = (seed) => { let s = seed; return () => ((s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296) }

/* Palm-frond wallpaper, after the family lounge wall in the reference photos. */
function wallpaperSvg() {
  const S = 1024, r = rnd(5)
  let g = ''
  const frond = (cx, cy, h, lean) => {
    let s = `<path d="M${cx} ${cy} q ${lean * 0.4} ${-h * 0.5} ${lean} ${-h}" stroke-width="2.6"/>`
    const n = 16
    for (let i = 1; i <= n; i++) {
      const t = i / n
      const x = cx + 2 * (1 - t) * t * lean * 0.4 + t * t * lean, y = cy - h * t
      const len = h * 0.52 * Math.sin(Math.PI * (0.16 + t * 0.8)) + 12
      for (const d of [-1, 1]) for (const k of [0, 5]) {
        s += `<path d="M${x} ${y} q ${d * len * 0.3} ${-len * 0.5 - k} ${d * len * 0.62} ${-len * 0.42 + k * 2.4}" stroke-width="1.5"/>`
      }
    }
    return s
  }
  for (let row = -1; row < 6; row++) for (let col = -1; col < 6; col++) {
    const x = col * 256 + (((row % 2) + 2) % 2) * 128 + 60, y = row * 256 + 250
    g += frond(x, y, 300, (((col + 6) % 2) - 0.5) * 46 + 0 * r())
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}"><rect width="${S}" height="${S}" fill="#e9dfcd"/><g fill="none" stroke="#c9ad7c" stroke-opacity=".72" stroke-linecap="round">${g}</g></svg>`
}

/* Floral lattice used for the carved pooja surround. */
function jaliSvg(fg = '#f3ece0', bg = '#8f7d66') {
  const S = 512, c = 128
  let g = ''
  for (let i = -1; i <= 4; i++) for (let j = -1; j <= 4; j++) {
    const x = i * c + c / 2, y = j * c + c / 2
    for (let k = 0; k < 8; k++) g += `<ellipse cx="${x}" cy="${y - 34}" rx="11" ry="25" transform="rotate(${k * 45} ${x} ${y})"/>`
    g += `<circle cx="${x + 64}" cy="${y + 64}" r="13"/>`
    for (let k = 0; k < 4; k++) g += `<ellipse cx="${x + 64}" cy="${y + 64 - 27}" rx="6" ry="9" transform="rotate(${k * 90 + 45} ${x + 64} ${y + 64})"/>`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}"><rect width="${S}" height="${S}" fill="${fg}"/><g fill="${bg}">${g}</g></svg>`
}

const duneSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="576"><defs>
<linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9e1da"/><stop offset=".5" stop-color="#f3e6da"/></linearGradient>
<linearGradient id="a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b98a70"/><stop offset="1" stop-color="#d9b59a"/></linearGradient>
<linearGradient id="b" x1="0" y1="0" x2="1" y2=".7"><stop offset="0" stop-color="#e8cdb4"/><stop offset=".6" stop-color="#d2a685"/><stop offset="1" stop-color="#b98566"/></linearGradient>
<linearGradient id="c" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f1dcc6"/><stop offset="1" stop-color="#d9b697"/></linearGradient>
<filter id="f"><feGaussianBlur stdDeviation="5 1.5"/></filter></defs>
<rect width="1024" height="576" fill="url(#s)"/><g filter="url(#f)">
<path d="M0 230 Q180 170 340 225 T700 190 T1024 205 V400 H0Z" fill="url(#a)"/>
<path d="M0 330 Q240 215 470 290 Q700 180 1024 250 V576 H0Z" fill="url(#b)"/>
<path d="M0 420 Q330 300 560 380 T1024 330 V576 H0Z" fill="url(#c)"/></g></svg>`

const artSvg = (n) => {
  const sets = [
    ['#efe6d8', '<circle cx="330" cy="260" r="150" fill="#b4673f"/><path d="M60 620 Q256 330 452 620Z" fill="#3b2d23"/><path d="M0 560 Q256 480 512 590 V700 H0Z" fill="#c9a77d"/>'],
    ['#e6dccb', '<path d="M120 700 V330 a136 136 0 0 1 272 0 V700Z" fill="#8c5a32"/><path d="M180 700 V350 a76 76 0 0 1 152 0 V700Z" fill="#e6dccb"/><circle cx="256" cy="120" r="46" fill="#3b2d23"/>'],
    ['#ece4d6', '<path d="M40 180 Q256 40 470 200 T256 420 T60 560" stroke="#5b4636" stroke-width="26" fill="none" stroke-linecap="round"/><path d="M330 470 a90 90 0 1 0 .1 0" fill="#a9b09a"/>'],
  ]
  const [bg, body] = sets[n % 3]
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 700" width="512" height="700"><rect width="512" height="700" fill="${bg}"/>${body}</svg>`
}

/** Hazy equirectangular city backdrop (u = azimuth, v = elevation). */
export async function backdrop(evening) {
  const W = 2048, H = 1024, r = rnd(evening ? 77 : 77), hz = H / 2
  const sky = evening
    ? ['#16233f', '#2f4568', '#8a7f8e', '#d99b6c']
    : ['#6fa3cf', '#a9cbe3', '#dce8ec', '#f1ede2']
  let g = ''
  const layers = evening
    ? [['#6d6a7b', 90, 0], ['#4a4b60', 130, 0.35], ['#2c3044', 100, 0.5]]
    : [['#c9d3d6', 95, 0], ['#b3bfc1', 130, 0.35], ['#c8c3b6', 100, 0.55]]
  layers.forEach(([col, hmax, win], li) => {
    for (let x = -20; x < W;) {
      const w = 34 + r() * 60 + li * 16, h = 18 + r() * hmax * (li === 2 ? 0.55 : 1), base = hz + 70 + li * 60
      const y = hz - h + li * 34
      if (r() > 0.2) {
        g += `<rect x="${x}" y="${y}" width="${w}" height="${base - y}" fill="${col}"/><rect x="${x}" y="${y}" width="${w * 0.28}" height="${base - y}" fill="#000" opacity=".07"/>`
        if (win) for (let wy = y + 8; wy < base - 4; wy += 9 + li * 3) for (let wx = x + 5; wx < x + w - 8; wx += 9 + li * 3) {
          const lit = evening && r() > 0.55
          if (r() > 0.12) g += `<rect x="${wx}" y="${wy}" width="${4 + li}" height="${4.5 + li * 1.4}" fill="${lit ? '#ffd48a' : evening ? '#1c2032' : '#8ea0a8'}" opacity="${lit ? 0.9 : 0.55}"/>`
        }
      }
      x += w + 2 + r() * 22
    }
  })
  for (let i = 0; i < 520; i++) {
    const x = r() * W, y = hz + 96 + r() * 90, s = 16 + r() * 30
    const c = evening ? ['#1c2a28', '#22332c', '#182420'] : ['#7f9a6c', '#6d8a5d', '#93a97c']
    g += `<ellipse cx="${x}" cy="${y}" rx="${s}" ry="${s * 0.62}" fill="${c[i % 3]}"/>`
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="${sky[0]}"/><stop offset=".28" stop-color="${sky[1]}"/><stop offset=".43" stop-color="${sky[2]}"/><stop offset=".5" stop-color="${sky[3]}"/></linearGradient></defs>
  <rect width="${W}" height="${H}" fill="url(#s)"/>${g}<rect y="${hz + 170}" width="${W}" height="${hz - 170}" fill="${evening ? '#1a2322' : '#87986f'}"/></svg>`
  return sharp(Buffer.from(svg)).blur(1.3).webp({ quality: 82 }).toBuffer()
}

export async function makeTextures() {
  const jobs = {
    walnut: () => finish(wood(3, [94, 64, 44], [142, 102, 72], [176, 134, 98]), { normal: 0.9 }),
    greywood: () => finish(wood(9, [138, 132, 126], [190, 184, 177], [226, 221, 214], { bands: 4, warp: 4.4 }), { normal: 0.9 }),
    oakfloor: () => finish(planks(21), { normal: 1.2 }),
    tile: () => finish(marble(31, [232, 222, 206], [205, 190, 168], [214, 202, 184], { strength: 0.5, tile: 2 }), { q: 88 }),
    calacatta: () => finish(marble(47, [240, 234, 223], [176, 142, 98], [198, 180, 156], { strength: 0.95 }), { q: 88 }),
    darkstone: () => finish(marble(63, [150, 141, 129], [205, 196, 182], [110, 102, 92], { strength: 0.45, tile: 2, grout: [96, 90, 82] })),
    weave: () => finish(weave(71, 48, 0.3, 0.25), { normal: 1.6 }),
    rug: () => finish(rug(83), { normal: 1.6 }),
    plaster: () => finish(plaster(91), { normal: 0.25 }),
    wallpaper: () => fromSvg(wallpaperSvg(), 1024, 1024),
    jali: async () => {
      const t = await fromSvg(jaliSvg(), 512, 512)
      const h = new Float32Array(512 * 512)
      for (let i = 0; i < h.length; i++) h[i] = t.data[i * 3] / 255
      t.normal = await enc(normalFrom(h, 512, 2.2), 512, 90)
      return t
    },
    dune: () => fromSvg(duneSvg, 1024, 576),
    art0: () => fromSvg(artSvg(0), 512, 700), art1: () => fromSvg(artSvg(1), 512, 700), art2: () => fromSvg(artSvg(2), 512, 700),
  }
  const out = {}
  await Promise.all(Object.entries(jobs).map(async ([k, f]) => { out[k] = await f() }))
  return out
}
