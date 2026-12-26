/**
 * Downloads the photographed source materials for the demo apartment from Poly Haven
 * (https://polyhaven.com, licence CC0: free for commercial use, no credit required).
 *
 *   node tools/virtual-tour/demo-apartment/fetch-assets.mjs
 *
 * Files go to .assets/ beside this script (git-ignored). Existing files are kept.
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { createHash } from 'node:crypto'

export const ASSETS = path.join(import.meta.dirname, '.assets')
const TEXTURES = ['walnut_veneer', 'walnut_veneer_02', 'european_walnut_veneer_05', 'natural_walnut_veneer', 'american_walnut_veneer', 'grey_oak_veneer_01', 'washed_grey_oak_veneer', 'laminate_floor_02', 'laminate_floor_03', 'marble_01', 'grey_cartago_01', 'wool_boucle', 'rough_linen', 'poly_wool_herringbone', 'cotton_jersey', 'curly_teddy_natural', 'painted_plaster_wall', 'white_plaster_02', 'beige_wall_001', 'fabric_leather_02', 'velour_velvet']
const MODELS = ['potted_plant_01', 'potted_plant_02', 'potted_plant_04', 'pachira_aquatica_01', 'calathea_orbifolia_01', 'decorative_book_set_01', 'ceramic_vase_01', 'ceramic_vase_03']
const SKIES = ['homecoming_center_rooftop', 'sunset_jhbcentral', 'modern_buildings_night', 'rooftop_day']

const get = async (url) => { const r = await fetch(url, { headers: { 'User-Agent': 'demo-apartment-builder' } }); if (!r.ok) throw new Error(`${r.status} ${url}`); return Buffer.from(await r.arrayBuffer()) }
const files = async (id) => JSON.parse(await get(`https://api.polyhaven.com/files/${id}`))
const jobs = []
const add = (f, to) => jobs.push({ url: f.url, md5: f.md5, size: f.size, to: path.join(ASSETS, to) })

async function plan() {
  await Promise.all([
    ...TEXTURES.map(async (id) => { const d = await files(id); for (const [k, n] of [['Diffuse', 'color'], ['nor_gl', 'normal'], ['Rough', 'rough']]) if (d[k]?.['2k']?.jpg) add(d[k]['2k'].jpg, `${id}/${n}.jpg`) }),
    ...MODELS.map(async (id) => { const d = await files(id); if (!d.gltf) { console.warn(`  ${id}: no glTF version, skipped`); return } const g = d.gltf['1k'].gltf; add(g, `${id}/model.gltf`); for (const [p, f] of Object.entries(g.include)) { if (path.normalize(p).startsWith('..') || path.isAbsolute(p)) throw new Error(`Unsafe path ${p}`); add(f, `${id}/${p}`) } }),
    ...SKIES.map(async (id) => { const d = await files(id); add(d.hdri['2k'].hdr, `${id}.hdr`); if (d.tonemapped) add(d.tonemapped, `${id}.jpg`) }),
  ])
}

if (process.argv[1] === import.meta.filename) {
  await plan()
  let bytes = 0, done = 0
  const work = async () => {
    for (let j; (j = jobs.pop());) {
      if (!j.url.startsWith('https://dl.polyhaven.org/')) throw new Error(`Unexpected host: ${j.url}`)
      const have = await fs.readFile(j.to).catch(() => null)
      const ok = (b) => !j.md5 || createHash('md5').update(b).digest('hex') === j.md5
      if (have && ok(have)) { done++; continue }
      const b = await get(j.url); if (!ok(b)) throw new Error(`Checksum mismatch: ${j.url}`)
      await fs.mkdir(path.dirname(j.to), { recursive: true }); await fs.writeFile(j.to, b); bytes += b.length; done++
    }
  }
  const total = jobs.length, size = jobs.reduce((a, j) => a + j.size, 0)
  console.log(`${total} files, ${(size / 1e6).toFixed(0)} MB`)
  await Promise.all(Array.from({ length: 6 }, work))
  console.log(`${done} ready, ${(bytes / 1e6).toFixed(0)} MB downloaded to ${ASSETS}`)
}
