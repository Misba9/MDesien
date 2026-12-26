/**
 * PBR textures for the DEMO apartment.
 *
 * Wood, fabric and plaster are photographed CC0 materials from Poly Haven (see
 * fetch-assets.mjs). Stone, art and wallpaper are generated here.
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { ASSETS } from './fetch-assets.mjs'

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

async function finish(p, { normal = 0, q, rough } = {}) {
  let r = 0, g = 0, b = 0
  const lin = (v) => Math.pow(v / 255, 2.2)
  for (let i = 0; i < p.rgb.length; i += 3) { r += lin(p.rgb[i]); g += lin(p.rgb[i + 1]); b += lin(p.rgb[i + 2]) }
  const k = 3 / p.rgb.length
  return {
    map: await enc(p.rgb, p.size, q),
    normal: normal ? await enc(normalFrom(p.height, p.size, normal), p.size, 88) : null,
    rough: rough ? await sharp(await enc(paint(512, (u, v) => { const g = 255 * clamp(rough(u, v)); return [[0, g, 0], 0] }).rgb, 512, 80)).toBuffer() : null,
    avg: [r * k, g * k, b * k],
  }
}

/**
 * Photographed material. `neutral` removes the colour so the material can be tinted
 * (fabrics, paint) and evens out large blotches, which hides the tiling.
 */
async function scan(id, { size = 1024, neutral = false, level = 0.88, gain = [1, 1, 1], sat = 1, contrast = 1, normal = 1024, rough = 0, q = 84 } = {}) {
  const f = (n) => path.join(ASSETS, id, `${n}.jpg`)
  const { data } = await sharp(f('color')).resize(size, size).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const n = size * size, out = Buffer.alloc(n * 3), avg = [0, 0, 0]
  if (neutral) {
    const lum = Buffer.alloc(n)
    for (let i = 0; i < n; i++) lum[i] = data[i * 3] * 0.3 + data[i * 3 + 1] * 0.59 + data[i * 3 + 2] * 0.11
    // Tile before blurring so the correction itself still wraps.
    const raw = { raw: { width: size, height: size, channels: 1 } }, pad = size / 4
    const wide = await sharp(lum, raw).extend({ top: pad, bottom: pad, left: pad, right: pad, extendWith: 'repeat' }).raw().toBuffer({ resolveWithObject: true })
    const low = await sharp(wide.data, { raw: wide.info }).blur(size / 16).extractChannel(0).raw().toBuffer({ resolveWithObject: true })
    const W = low.info.width
    for (let i = 0; i < n; i++) {
      const base = low.data[(((i / size) | 0) + pad) * W + (i % size) + pad], v = 255 * clamp(level * (1 + ((lum[i] - base) / base) * contrast))
      out[i * 3] = out[i * 3 + 1] = out[i * 3 + 2] = v
    }
  } else for (let i = 0; i < n; i++) {
    const o = i * 3, l = data[o] * 0.3 + data[o + 1] * 0.59 + data[o + 2] * 0.11
    for (let c = 0; c < 3; c++) out[o + c] = clamp((l + (data[o + c] - l) * sat) * gain[c], 0, 255)
  }
  for (let i = 0; i < n * 3; i++) avg[i % 3] += Math.pow(out[i] / 255, 2.2) / n
  let R = null
  if (rough) {
    // glTF keeps roughness in green. Scale so the brightest value uses the full range.
    const r = await sharp(f('rough')).resize(rough, rough).extractChannel(0).raw().toBuffer(), px = Buffer.alloc(rough * rough * 3)
    let mean = 0; for (const v of r) mean += v / r.length
    for (let i = 0; i < r.length; i++) px[i * 3 + 1] = clamp(200 * (r[i] / mean), 0, 255)
    R = await enc(px, rough, 80)
  }
  return { map: await enc(out, size, q), normal: normal ? await sharp(f('normal')).resize(normal, normal).webp({ quality: 86 }).toBuffer() : null, rough: R, avg }
}

async function fromSvg(svg, w, h, q = 88) {
  const { data } = await sharp(Buffer.from(svg)).resize(w, h).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  let r = 0, g = 0, b = 0
  for (let i = 0; i < data.length; i += 3) { r += (data[i] / 255) ** 2.2; g += (data[i + 1] / 255) ** 2.2; b += (data[i + 2] / 255) ** 2.2 }
  const k = 3 / data.length
  return { data, map: await sharp(data, { raw: { width: w, height: h, channels: 3 } }).webp({ quality: q }).toBuffer(), avg: [r * k, g * k, b * k], normal: null }
}

/* ---------- materials ---------- */
/** Veined stone. Veins follow one direction, break up, and vary in width, as in a real slab. */
function marble(seed, base, veinA, veinB, { strength = 1, tile = 0, grout = [190, 180, 165], size = 2048, speck = 1 } = {}) {
  const N = makeNoise(seed)
  return paint(size, (U, V) => {
    let u = U, v = V, g = 0, id = 0
    if (tile) {
      // Every tile is cut from a different part of the slab.
      const tx = Math.floor(U * tile), ty = Math.floor(V * tile); id = (tx * 7 + ty * 13) % 11
      u = (U + id * 0.273) % 1; v = (V + id * 0.419 + tx * 0.11) % 1
      const e = Math.min(Math.abs(U * tile - Math.round(U * tile)), Math.abs(V * tile - Math.round(V * tile))) / tile
      g = 1 - smooth(0.0003, 0.0008, e)
    }
    const w1 = N.fbm(u, v, 2, 2, 7, 0.55) - 0.5, w2 = N.fbm(u, v, 5, 5, 6, 0.55) - 0.5
    const flow = N.fbm(u, v, 3, 2, 4), breakup = smooth(0.4, 0.66, N.fbm(u, v, 4, 5, 5))
    const line = (p, sharpness) => Math.pow(1 - Math.abs(Math.sin(p * Math.PI)), sharpness)
    const main = u * 1 + v * 2 + w1 * 1.15 + w2 * 0.22
    const wide = line(main, 9) * 0.3 * flow + line(main + 0.015 * w2, 60 + flow * 90) * (0.25 + breakup * 0.75)
    const fine = line(u * 3 + v * 4 + w1 * 2.1 + w2 * 0.9, 90) * breakup * 0.55 + line(u * 5 - v * 2 + w2 * 2.4 + w1, 120) * smooth(0.5, 0.75, flow) * 0.4
    const cloud = N.fbm(u, v, 3, 4, 7, 0.6), grain = N.fbm(u, v, 220, 220, 2) - 0.5
    let c = base.map((x) => x * (0.945 + cloud * 0.09 + grain * 0.022 * speck))
    c = mix3(c, veinA, clamp(wide * strength)); c = mix3(c, veinB, clamp(fine * strength))
    if (tile) c = mix3(c.map((x) => x * (0.985 + (id % 4) * 0.008)), grout, g * 0.8)
    return [c, -g]
  })
}
/** Roughness of a polished floor: faint wiping marks and wear, matt joints. Multiplies the material value. */
const polish = (seed, tile) => {
  const N = makeNoise(seed)
  return (u, v) => {
    const e = tile ? Math.min(Math.abs(u * tile - Math.round(u * tile)), Math.abs(v * tile - Math.round(v * tile))) / tile : 1
    return 0.42 + (N.fbm(u, v, 4, 3, 6, 0.6) - 0.5) * 0.42 + (N.fbm(u, v, 40, 6, 3) - 0.5) * 0.14 + (1 - smooth(0.0006, 0.0022, e)) * 0.5
  }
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
    ['#efe6d8', '<circle cx="330" cy="260" r="150" fill="#a96b50"/><path d="M60 620 Q256 330 452 620Z" fill="#3b2d23"/><path d="M0 560 Q256 480 512 590 V700 H0Z" fill="#c9a77d"/>'],
    ['#e6dccb', '<path d="M120 700 V330 a136 136 0 0 1 272 0 V700Z" fill="#8c5a32"/><path d="M180 700 V350 a76 76 0 0 1 152 0 V700Z" fill="#e6dccb"/><circle cx="256" cy="120" r="46" fill="#3b2d23"/>'],
    ['#ece4d6', '<path d="M40 180 Q256 40 470 200 T256 420 T60 560" stroke="#5b4636" stroke-width="26" fill="none" stroke-linecap="round"/><path d="M330 470 a90 90 0 1 0 .1 0" fill="#a9b09a"/>'],
  ]
  const [bg, body] = sets[n % 3]
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 700" width="512" height="700"><defs>
<filter id="w" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".012 .02" numOctaves="4" seed="${n + 3}" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="16"/></filter>
<filter id="p" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="3" seed="${n}"/><feColorMatrix values="0 0 0 0 .3  0 0 0 0 .24  0 0 0 0 .18  .5 .5 0 0 -.33"/></filter>
<filter id="q" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".006 .03" numOctaves="4" seed="${n + 9}"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 .96  0 0 0 0 .88  0 1.6 0 0 -.62"/></filter></defs>
<rect width="512" height="700" fill="${bg}"/><g filter="url(#w)">${body}</g><rect width="512" height="700" filter="url(#q)" opacity=".5"/><rect width="512" height="700" filter="url(#p)" opacity=".55"/>
<path d="M0 0H512V700H0Z M44 44V656H468V44Z" fill="#f3eee4" fill-rule="evenodd"/></svg>`
}

/**
 * City seen from a high floor (u = azimuth, v = elevation), turned so the street view faces
 * the balcony and flipped because the viewer sees the inside of the sphere.
 */
export async function backdrop(evening) {
  const W = 4096, H = 2048
  const { data } = await sharp(path.join(ASSETS, 'sunset_jhbcentral.jpg'), { limitInputPixels: false }).resize(W, H).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const out = Buffer.alloc(W * H * 3)
  for (let y = 0; y < H; y++) {
    const el = 0.5 - y / H // +0.5 zenith, -0.5 nadir
    for (let x = 0; x < W; x++) {
      const sx = Math.floor(((2.315 - x / W) % 1) * W), i = (y * W + sx) * 3, o = (y * W + x) * 3
      let r = (data[i] / 255) ** 2.2, g = (data[i + 1] / 255) ** 2.2, b = (data[i + 2] / 255) ** 2.2
      if (evening) { r *= 0.62; g *= 0.58; b *= 0.72 } else {
        // Late morning: neutral light, pale hazy sky, distance fading into it.
        const l = r * 0.25 + g * 0.65 + b * 0.1
        const sky = smooth(-0.004, 0.05, el) * smooth(0.1, 0.2, l + Math.max(0, b - r) * 0.9 + el * 0.12)
        ;[r, g, b] = [r, g, b].map((c, n) => mix(l, c, 0.8) * [2.5, 2.65, 2.45][n] * (1 - 0.45 * smooth(0.12, 0.4, l)))
        const cloud = smooth(0.1, 0.55, l), blue = mix3([0.72, 0.83, 0.93], [0.2, 0.42, 0.74], smooth(0.02, 0.4, el)), s = mix3(blue, [0.93, 0.95, 0.96], cloud * 0.75)
        const haze = (1 - smooth(0, 0.09, Math.abs(el))) * 0.16
        ;[r, g, b] = mix3(mix3([r, g, b], [0.74, 0.81, 0.87], haze), s, sky)
      }
      out[o] = clamp(r) ** (1 / 2.2) * 255; out[o + 1] = clamp(g) ** (1 / 2.2) * 255; out[o + 2] = clamp(b) ** (1 / 2.2) * 255
    }
  }
  const img = sharp(out, { raw: { width: W, height: H, channels: 3 } }).blur(0.8)
  return { full: await img.clone().webp({ quality: 80 }).toBuffer(), low: await img.clone().resize(W / 2).webp({ quality: 78 }).toBuffer() }
}

export async function makeTextures() {
  const jobs = {
    walnut: () => scan('walnut_veneer', { size: 2048, gain: [0.95, 0.93, 0.92], sat: 0.96, rough: 1024, q: 82 }),
    greywood: () => scan('grey_oak_veneer_01', { sat: 0.55, gain: [1.06, 1.06, 1.08], rough: 512 }),
    oakfloor: () => scan('laminate_floor_02', { size: 2048, gain: [1.12, 1.12, 1.12], sat: 0.95, rough: 1024, q: 80 }),
    tile: () => finish(marble(31, [226, 218, 205], [176, 160, 140], [196, 182, 162], { strength: 0.5, tile: 4 }), { q: 84, rough: polish(5, 4) }),
    calacatta: () => finish(marble(47, [238, 234, 226], [150, 134, 116], [184, 160, 128], { strength: 0.85 }), { q: 86, rough: polish(8, 0) }),
    darkstone: () => finish(marble(63, [148, 140, 130], [198, 190, 178], [104, 97, 88], { strength: 0.4, tile: 2, grout: [92, 86, 79], size: 1024, speck: 4 }), { normal: 0.35, rough: polish(12, 2) }),
    wool: () => scan('poly_wool_herringbone', { neutral: true, contrast: 0.9 }),
    linen: () => scan('rough_linen', { neutral: true, contrast: 0.8 }),
    boucle: () => scan('curly_teddy_natural', { neutral: true, contrast: 1.1, level: 0.84 }),
    velvet: () => scan('velour_velvet', { neutral: true, contrast: 0.55, size: 512, normal: 512 }),
    plaster: () => scan('beige_wall_001', { neutral: true, level: 0.965, contrast: 0.35, size: 512, normal: 1024 }),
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
