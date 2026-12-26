/**
 * Imported CC0 models (Poly Haven, see fetch-assets.mjs) prepared for the apartment:
 * flattened, simplified for real time and converted to the generator's patch format.
 */
import path from 'node:path'
import sharp from 'sharp'
import { NodeIO } from '@gltf-transform/core'
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js'
import { Matrix3, Matrix4, Vector3 } from 'three'
import { ASSETS } from './fetch-assets.mjs'
import { MATERIALS } from './materials.mjs'

/** name -> source folder, nodes to keep, triangle budget, texture size, leaf materials (lit from both sides) */
const LIST = {
  plant_tall: { id: 'potted_plant_01', tris: 15000, tex: 1024 },
  plant_mid: { id: 'potted_plant_02', tris: 12000, tex: 1024 },
  plant_small: { id: 'potted_plant_04', tris: 2600, tex: 512 },
  pachira: { id: 'pachira_aquatica_01', only: /_a$/, tris: 14000, tex: 1024 },
  calathea: { id: 'calathea_orbifolia_01', only: /_a$/, tris: 7000, tex: 1024 },
  vase_tall: { id: 'ceramic_vase_01', tris: 2600, tex: 512 },
  vase_round: { id: 'ceramic_vase_03', tris: 2600, tex: 512 },
}
const LEAF = /leaves|calathea|plant_04/

export async function loadModels(textures) {
  await MeshoptSimplifier.ready
  const io = new NodeIO(), out = {}
  for (const [name, o] of Object.entries(LIST)) {
    const doc = await io.read(path.join(ASSETS, o.id, 'model.gltf')), groups = new Map()
    for (const node of doc.getRoot().listNodes()) {
      if (!node.getMesh() || (o.only && !o.only.test(node.getName()))) continue
      const M = new Matrix4().fromArray(node.getWorldMatrix()), N = new Matrix3().getNormalMatrix(M), v = new Vector3()
      for (const p of node.getMesh().listPrimitives()) {
        const mat = p.getMaterial().getName(); if (!groups.has(mat)) groups.set(mat, { src: p.getMaterial(), pos: [], nrm: [], uv: [], idx: [] })
        const g = groups.get(mat), base = g.pos.length / 3, P = p.getAttribute('POSITION'), Q = p.getAttribute('NORMAL'), T = p.getAttribute('TEXCOORD_0'), e = []
        for (let i = 0; i < P.getCount(); i++) { g.pos.push(...v.fromArray(P.getElement(i, e)).applyMatrix4(M).toArray()); g.nrm.push(...v.fromArray(Q.getElement(i, e)).applyMatrix3(N).normalize().toArray()); T.getElement(i, e); g.uv.push(e[0], e[1]) }
        for (const i of p.getIndices().getArray()) g.idx.push(base + i)
      }
    }
    const total = [...groups.values()].reduce((a, g) => a + g.idx.length, 0), parts = []
    let box = [1e9, 1e9, -1e9, -1e9, 1e9]
    for (const [mat, g] of groups) {
      const pos = new Float32Array(g.pos), attr = new Float32Array((pos.length / 3) * 5)
      for (let i = 0; i < pos.length / 3; i++) attr.set([g.nrm[i * 3], g.nrm[i * 3 + 1], g.nrm[i * 3 + 2], g.uv[i * 2], g.uv[i * 2 + 1]], i * 5)
      const want = Math.max(300, Math.floor((g.idx.length / total) * o.tris)) * 3
      let idx = new Uint32Array(g.idx)
      if (idx.length > want) [idx] = MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, attr, 5, [0.3, 0.3, 0.3, 0.6, 0.6], null, want, 0.05)
      // Drop vertices that are no longer used.
      const map = new Map(), P = [], N = [], U = []
      const I = Array.from(idx, (i) => { if (!map.has(i)) { map.set(i, map.size); P.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); N.push(...g.nrm.slice(i * 3, i * 3 + 3)); U.push(...g.uv.slice(i * 2, i * 2 + 2)) } return map.get(i) })
      for (let i = 0; i < P.length; i += 3) box = [Math.min(box[0], P[i]), Math.min(box[1], P[i + 2]), Math.max(box[2], P[i]), Math.max(box[3], P[i + 2]), Math.min(box[4], P[i + 1])]
      const key = `m_${mat}`
      parts.push({ mat: key, pos: P, nrm: N, uv: U, idx: I })
      if (textures[key]) continue
      const img = async (t, size, opt) => (t ? sharp(Buffer.from(t.getImage())).resize(size, size).webp(opt).toBuffer() : null), { src } = g
      const map0 = await sharp(Buffer.from(src.getBaseColorTexture().getImage())).resize(o.tex, o.tex).removeAlpha().raw().toBuffer()
      // Average colour of what the mesh actually shows, for bounced light.
      const avg = [0, 0, 0]; for (let i = 0; i < U.length; i += 2) { const x = Math.floor((((U[i] % 1) + 1) % 1) * o.tex), y = Math.floor((((U[i + 1] % 1) + 1) % 1) * o.tex), q = (y * o.tex + x) * 3; for (let c = 0; c < 3; c++) avg[c] += ((map0[q + c] / 255) ** 2.2) / (U.length / 2) }
      textures[key] = { map: await sharp(map0, { raw: { width: o.tex, height: o.tex, channels: 3 } }).webp({ quality: 82 }).toBuffer(), normal: await img(src.getNormalTexture(), o.tex / 2, { quality: 82 }), rough: null, avg }
      MATERIALS[key] = { tex: key, color: '#ffffff', rough: LEAF.test(mat) ? 0.5 : 0.62, nscale: 1, vlit: true, double: LEAF.test(mat), translucent: LEAF.test(mat) }
    }
    // Stand the model on the origin.
    const cx = (box[0] + box[2]) / 2, cz = (box[1] + box[3]) / 2
    for (const p of parts) for (let i = 0; i < p.pos.length; i += 3) { p.pos[i] -= cx; p.pos[i + 1] -= box[4]; p.pos[i + 2] -= cz }
    out[name] = parts
    let h = 0; for (const p of parts) for (let i = 1; i < p.pos.length; i += 3) h = Math.max(h, p.pos[i])
    console.log(`  ${name}: ${parts.reduce((a, p) => a + p.idx.length / 3, 0)} of ${total / 3} triangles, ${(box[2] - box[0]).toFixed(2)} x ${h.toFixed(2)} x ${(box[3] - box[1]).toFixed(2)} m`)
  }
  return out
}
