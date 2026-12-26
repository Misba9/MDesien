/**
 * Generates public/walkthroughs/luxury-apartment/{scene.glb, lightmap-*.webp, backdrop-*.webp}
 * and refreshes `floorplan.walls` in its config.json.
 *
 *   node tools/virtual-tour/demo-apartment/fetch-assets.mjs   once, to get the source materials
 *   npm run tour:demo              final quality (up to an hour of CPU time)
 *   npm run tour:demo -- --draft   quick preview
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { Color } from 'three'
import { Document, NodeIO } from '@gltf-transform/core'
import { EXTTextureWebP, KHRDracoMeshCompression, KHRMaterialsEmissiveStrength } from '@gltf-transform/extensions'
import draco3d from 'draco3dgltf'
import { buildApartment } from './apartment.mjs'
import { MATERIALS } from './materials.mjs'
import { makeTextures, backdrop } from './textures.mjs'
import { bake, layoutCharts } from './bake.mjs'
import { loadModels } from './models.mjs'

const draft = process.argv.includes('--draft')
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../public/walkthroughs/luxury-apartment')
const SIZE = draft ? 1024 : 4096
/** Lightmap value that maps to white. Must match `lighting.lightmapRange` in config.json. */
const RANGE = 4

const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l) }
const env = {
  sky: [4.6, 5.0, 5.6], ground: [1.5, 1.5, 1.35], sunDir: norm([-0.42, 0.66, -0.72]), sun: [12, 10.9, 9.1],
  day: { art: 0.5, sky: 2, sun: 1.3 }, evening: { art: 1.3, sky: 0.045, sun: 0 }, eveTint: [0.62, 0.8, 1.35],
}

await fs.mkdir(OUT, { recursive: true })
console.time('total')
const tex = await makeTextures()
const b = buildApartment(await loadModels(tex))
const before = b.patches.length
const { density, baked } = layoutCharts(b, SIZE)
console.log(`scene: ${b.patches.length} patches (${before - b.patches.length} hidden faces removed), ${density.toFixed(1)} texels/m`)

const lin = (hex) => new Color(hex).toArray()
const albedo = (p) => { const m = MATERIALS[p.mat]; let a = lin(m.color); if (m.tex) a = a.map((x, i) => x * tex[m.tex].avg[i]); if (m.vertex && p.color) a = lin(p.color).map((x, i) => x * a[i]); else if (p.mat === 'drape' && p.color) a = a.slice(); return a.map((x) => Math.min(0.9, x) * (m.metal ? 0.7 : 1)) }

const maps = await bake(b, baked, albedo, env, draft
  ? { size: SIZE, rays: 32, bounceRays: [12, 12], shadow: 2, skyGrid: 3 }
  : { size: SIZE, rays: 80, bounceRays: [8, 8, 12], shadow: 4, skyGrid: 4 })
const { levels } = maps; delete maps.levels
for (const [name, img] of Object.entries(maps)) {
  const px = Buffer.alloc(SIZE * SIZE * 3); const lum = []
  for (let i = 0; i < px.length; i++) { const v = Math.min(1, img[i] / RANGE), s = v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055; px[i] = Math.min(255, Math.max(0, s * 255 + ((i * 0.7548776662) % 1))) ; if (i % 301 === 0 && img[i] > 0) lum.push(img[i]) }
  lum.sort((x, y) => x - y)
  await sharp(px, { raw: { width: SIZE, height: SIZE, channels: 3 } }).webp({ quality: draft ? 90 : 93, smartSubsample: true, effort: 5 }).toFile(path.join(OUT, `lightmap-${name}-4k.webp`))
  // smaller copies for medium devices and phones
  await sharp(px, { raw: { width: SIZE, height: SIZE, channels: 3 } }).resize(SIZE / 2).webp({ quality: 93, smartSubsample: true }).toFile(path.join(OUT, `lightmap-${name}.webp`))
  await sharp(px, { raw: { width: SIZE, height: SIZE, channels: 3 } }).resize(SIZE / 4).webp({ quality: 92, smartSubsample: true }).toFile(path.join(OUT, `lightmap-${name}-1k.webp`))
  console.log(`  ${name}: median ${lum[lum.length >> 1].toFixed(2)}, p95 ${lum[(lum.length * 0.95) | 0].toFixed(2)}, p99.5 ${lum[(lum.length * 0.995) | 0].toFixed(2)}`)
}
for (const [name, evening] of [['day', false], ['evening', true]]) { const sky = await backdrop(evening); await fs.writeFile(path.join(OUT, `backdrop-${name}.webp`), sky.full); await fs.writeFile(path.join(OUT, `backdrop-${name}-2k.webp`), sky.low) }

/* ---------- GLB ---------- */
const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene('luxury-apartment')
doc.createExtension(EXTTextureWebP).setRequired(true)
const es = doc.createExtension(KHRMaterialsEmissiveStrength)
doc.getRoot().getAsset().generator = 'M Desien demo apartment generator (procedural, not a client property)'
const texCache = {}, matCache = {}
const texture = (key, kind) => (texCache[key + kind] ??= doc.createTexture(`${key}_${kind}`).setImage(new Uint8Array(tex[key][kind])).setMimeType('image/webp'))
const material = (name) => (matCache[name] ??= (() => {
  const m = MATERIALS[name], c = lin(m.color)
  const M = doc.createMaterial(name).setBaseColorFactor([...c, m.alpha ?? 1]).setRoughnessFactor(m.rough ?? 0.8).setMetallicFactor(m.metal ?? 0)
  if (m.tex) { M.setBaseColorTexture(texture(m.tex, 'map')); if (tex[m.tex].normal) M.setNormalTexture(texture(m.tex, 'normal')).setNormalScale(m.nscale ?? 0.7); if (tex[m.tex].rough) M.setMetallicRoughnessTexture(texture(m.tex, 'rough')) }
  if (m.alpha) M.setAlphaMode('BLEND'); if (m.double) M.setDoubleSided(true)
  if (m.emissive) { M.setEmissiveFactor(lin(m.emissive)); if (m.emissiveTex) M.setEmissiveTexture(texture(m.tex, 'map')); if (m.strength > 1) M.setExtension('KHR_materials_emissive_strength', es.createEmissiveStrength().setEmissiveStrength(m.strength)); else M.setEmissiveFactor(lin(m.emissive).map((x) => x * m.strength)) }
  return M
})())
const groups = new Map()
for (const p of b.patches) { if (p.room === 'outside' && p.mat === 'black') continue; const key = [p.node?.name ?? '', p.room, p.detail ? 'detail' : '', p.mat].join('|'); if (!groups.has(key)) groups.set(key, []); groups.get(key).push(p) }
const parents = {}
let tris = 0
for (const [key, list] of groups) {
  const [node, room, detail, mat] = key.split('|'), m = MATERIALS[mat], nv = list.reduce((a, p) => a + p.pos.length / 3, 0)
  const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), uv0 = new Float32Array(nv * 2), uv1 = new Float32Array(nv * 2), col = m.vertex ? new Uint8Array(nv * 4) : null, idx = [], piv = list[0].node?.pivot ?? [0, 0, 0]
  let o = 0
  for (const p of list) {
    const n = p.pos.length / 3
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { pos[(o + i) * 3 + k] = p.pos[i * 3 + k] - piv[k]; nrm[(o + i) * 3 + k] = p.nrm[i * 3 + k] } }
    uv0.set(p.uv, o * 2); for (let i = 0; i < n * 2; i++) uv1[o * 2 + i] = p.uv1[i] / SIZE
    if (col) { const c = lin(p.color ?? '#ffffff'); for (let i = 0; i < n; i++) col.set([...c.map((x) => Math.round(x * 255)), 255], (o + i) * 4) }
    for (const i of p.idx) idx.push(i + o); o += n
  }
  tris += idx.length / 3
  const prim = doc.createPrimitive().setMaterial(material(mat)).setIndices(doc.createAccessor().setType('SCALAR').setArray(nv > 65535 ? new Uint32Array(idx) : new Uint16Array(idx)).setBuffer(buf))
  const acc = (type, arr, normd = false) => doc.createAccessor().setType(type).setArray(arr).setNormalized(normd).setBuffer(buf)
  prim.setAttribute('POSITION', acc('VEC3', pos)).setAttribute('NORMAL', acc('VEC3', nrm))
  if (m.tex) prim.setAttribute('TEXCOORD_0', acc('VEC2', uv0))
  if (!m.nobake && !m.vlit) prim.setAttribute('TEXCOORD_1', acc('VEC2', uv1))
  // Baked light per vertex, square-root encoded over the same range as the lightmap.
  if (m.vlit) for (const mode of ['day', 'evening']) { const L = new Uint8Array(nv * 3); let q = 0; for (const p of list) for (const x of p.light[mode]) L[q++] = Math.round(255 * Math.sqrt(Math.min(1, x / RANGE))); prim.setAttribute(`_LIGHT_${mode.toUpperCase()}`, acc('VEC3', L, true)) }
  if (col) prim.setAttribute('COLOR_0', acc('VEC4', col, true))
  const name = [node || room, detail, mat].filter(Boolean).join('__')
  const N = doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)).setExtras({ room, ...(detail ? { detail: true } : {}) })
  if (node) { parents[node] ??= (() => { const g = doc.createNode(node).setTranslation(piv); scene.addChild(g); return g })(); parents[node].addChild(N) } else scene.addChild(N)
}
{ // simplified collision volume
  const pos = [], idx = []
  for (const [x0, y0, z0, x1, y1, z1] of b.colliders) { const o = pos.length / 3; for (let i = 0; i < 8; i++) pos.push(i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0); for (const q of [[0, 2, 1, 3], [4, 5, 6, 7], [0, 1, 4, 5], [2, 6, 3, 7], [0, 4, 2, 6], [1, 3, 5, 7]]) idx.push(o + q[0], o + q[1], o + q[2], o + q[1], o + q[3], o + q[2]) }
  const prim = doc.createPrimitive().setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint16Array(idx)).setBuffer(buf)).setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(pos)).setBuffer(buf))
  scene.addChild(doc.createNode('COLLIDER').setMesh(doc.createMesh('COLLIDER').addPrimitive(prim)))
}
doc.createExtension(KHRDracoMeshCompression).setRequired(true).setEncoderOptions({ method: KHRDracoMeshCompression.EncoderMethod.EDGEBREAKER, encodeSpeed: 3, decodeSpeed: 5, quantizationBits: { POSITION: 15, NORMAL: 10, TEXCOORD: 14, COLOR: 8 } })
const io = new NodeIO().registerExtensions([EXTTextureWebP, KHRDracoMeshCompression, KHRMaterialsEmissiveStrength]).registerDependencies({ 'draco3d.encoder': await draco3d.createEncoderModule(), 'draco3d.decoder': await draco3d.createDecoderModule() })
const glb = await io.writeBinary(doc)
await fs.writeFile(path.join(OUT, 'scene.glb'), glb)

/* ---------- floor plan for the minimap ---------- */
const cfgPath = path.join(OUT, 'config.json')
try {
  const cfg = JSON.parse(await fs.readFile(cfgPath, 'utf8'))
  const r = (x) => Math.round(x * 100) / 100
  cfg.floorplan = { ...cfg.floorplan, walls: b.solids.filter((s, i) => s[1] <= 0.001 && s[4] > 0.4 && s[4] <= 2.81 && b.patches.some((p) => p.solid === i && /^(paint|stone_bath|wallpaper|marble|walnut)/.test(p.mat)) && Math.min(s[3] - s[0], s[5] - s[2]) <= 0.101 && Math.min(s[3] - s[0], s[5] - s[2]) >= 0.059 && s[4] > 2.7 && s[2] < 9.61).map((s) => [r(s[0]), r(s[2]), r(s[3]), r(s[5])]) }
  cfg.model.bytes = glb.byteLength
  // Eyes adapt from room to room. Half of the difference is kept, so dark rooms still feel darker.
  for (const [id, mode] of Object.entries(cfg.lighting.modes)) { const L = levels[id]; if (!L) continue; const ref = L.living; mode.roomExposure = Object.fromEntries(cfg.rooms.filter((q) => L[q.id]).map((q) => [q.id, r(Math.min(1.45, Math.max(0.55, (ref / L[q.id]) ** 0.55)))])) }
  await fs.writeFile(cfgPath, JSON.stringify(cfg, null, 2) + '\n')
} catch (e) { if (e.code !== 'ENOENT') throw e; console.warn('config.json not found, floor plan not written') }
console.log(`scene.glb: ${(glb.byteLength / 1048576).toFixed(2)} MB, ${Math.round(tris)} triangles, ${groups.size} draw calls, ${b.lights.length} baked lights`)
console.timeEnd('total')
