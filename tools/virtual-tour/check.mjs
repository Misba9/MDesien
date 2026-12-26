/**
 * Navigation check for a walkthrough property.
 *   npm run tour:check -- <id>        (default: every folder in public/walkthroughs)
 *
 * Uses the same controller as the website against the collision mesh in scene.glb:
 *   1. config is consistent            3. every room can be reached on foot
 *   2. every room spawn has clearance  4. visitors cannot leave through walls or fall
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import draco3d from 'draco3dgltf'
import { BufferAttribute, BufferGeometry, Matrix4, Vector3 } from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import { Player } from '../../components/virtual-tour/engine/player.ts'
import { roomAt, spawnY } from '../../lib/virtual-tour/types.ts'
import { validateTour } from '../../lib/virtual-tour/validate.ts'

const PUBLIC = path.resolve(import.meta.dirname, '../../public')
const ids = process.argv.slice(2).filter((a) => !a.startsWith('-'))
const list = ids.length ? ids : await fs.readdir(path.join(PUBLIC, 'walkthroughs'))
let failed = 0
const report = (ok, text) => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${text}`); if (!ok) failed++ }

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule() })

async function collision(cfg) {
  const doc = await io.read(path.join(PUBLIC, decodeURIComponent(cfg.model.src)))
  const nodes = doc.getRoot().listNodes()
  const only = cfg.collision.node && nodes.find((n) => n.getName() === cfg.collision.node)
  if (cfg.collision.node) report(Boolean(only), `collision node "${cfg.collision.node}" exists`)
  const place = new Matrix4().makeRotationY(((cfg.model.rotationY ?? 0) * Math.PI) / 180).scale(new Vector3().setScalar(cfg.model.scale ?? 1)).setPosition(...(cfg.model.position ?? [0, 0, 0]))
  const out = [], v = new Vector3()
  for (const n of only ? [only] : nodes) {
    const m = place.clone().multiply(new Matrix4().fromArray(n.getWorldMatrix()))
    for (const p of n.getMesh()?.listPrimitives() ?? []) {
      const pos = p.getAttribute('POSITION'), idx = p.getIndices(), e = []
      for (let i = 0; i < (idx ?? pos).getCount(); i++) { pos.getElement(idx ? idx.getScalar(i) : i, e); v.fromArray(e).applyMatrix4(m); out.push(v.x, v.y, v.z) }
    }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(out), 3))
  return new MeshBVH(g)
}

for (const id of list) {
  const file = path.join(PUBLIC, 'walkthroughs', id, 'config.json')
  const cfg = JSON.parse(await fs.readFile(file, 'utf8').catch(() => { throw new Error(`Missing ${file}`) }))
  console.log(`\n${id}`)
  const errors = validateTour(cfg); report(!errors.length, `config is valid ${errors.join('; ')}`)
  const player = new Player(await collision(cfg), cfg.collision)
  const lowest = Math.min(...cfg.rooms.map((r) => r.floor ?? 0))
  const [sx, sy, sz] = cfg.player.start.position
  report(player.isClear(sx, sy, sz), 'start position has clearance')
  for (const r of cfg.rooms) report(player.isClear(r.spawn.position[0], spawnY(r), r.spawn.position[1]), `${r.label}: spawn has clearance`)

  // Walk a 12 cm grid outwards from the start, moving with the real controller.
  const STEP = 0.12, seen = new Map(), queue = [[0, 0, sy]], reached = new Set()
  const keyOf = (i, j, y) => `${i},${j},${Math.round(y / 1.5)}`
  seen.set(keyOf(0, 0, sy), true)
  const still = { forward: 0, strafe: 0, run: false }, go = { ...still, forward: 1 }
  while (queue.length && seen.size < 60000) {
    const [i, j, y] = queue.pop(), x = sx + i * STEP, z = sz + j * STEP
    const room = roomAt(cfg.rooms, x, y, z); if (room) reached.add(room.id)
    for (const [di, dj, yaw] of [[0, -1, 0], [-1, 0, Math.PI / 2], [0, 1, Math.PI], [1, 0, -Math.PI / 2]]) {
      const key = keyOf(i + di, j + dj, y); if (seen.has(key)) continue
      const tx = x + di * STEP, tz = z + dj * STEP
      if (!player.isClear(tx, y + 0.13, tz)) continue
      player.place(x, y, z, yaw)
      for (let k = 0; k < 14 && Math.hypot(player.position.x - x, player.position.z - z) < STEP; k++) player.update(1 / 60, go, 2)
      if (Math.hypot(player.position.x - tx, player.position.z - tz) > STEP * 0.8 || Math.abs(player.position.y - y) > 0.4) continue
      for (let k = 0; k < 6; k++) player.update(1 / 60, still, 2)
      seen.set(key, true); queue.push([i + di, j + dj, player.position.y])
    }
  }
  for (const r of cfg.rooms.filter((q) => !q.hidden)) report(reached.has(r.id), `${r.label}: reachable on foot`)

  // Push hard against everything at running speed from every room, with uneven frame times.
  let outside = 0, fell = 0, jumps = 0, s = 7
  const rnd = () => ((s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296)
  for (const r of cfg.rooms.filter((q) => !q.hidden)) for (let n = 0; n < 24; n++) {
    player.place(r.spawn.position[0], spawnY(r), r.spawn.position[1], rnd() * 6.28)
    for (let f = 0; f < 240; f++) {
      if (f % 40 === 0) player.yaw += (rnd() - 0.5) * 2.4
      const dt = rnd() < 0.05 ? 0.05 : 1 / 60, [px, py, pz] = player.position.toArray()
      player.update(dt, { forward: 1, strafe: rnd() - 0.5, run: true }, cfg.player.speed * 2)
      // Pushed out faster than anyone can run, or lifted abruptly: the view would jump.
      if (Math.hypot(player.position.x - px, player.position.z - pz) > cfg.player.speed * 2 * 1.9 * dt + 0.02 || player.position.y - py > 0.08) jumps++
      if (!roomAt(cfg.rooms, player.position.x, Math.max(player.position.y, lowest), player.position.z)) { outside++; break }
      if (player.position.y < lowest - 0.3) { fell++; break }
    }
  }
  report(!outside, `no escape through walls in ${cfg.rooms.filter((q) => !q.hidden).length * 24} runs ${outside ? `(${outside} escaped)` : ''}`)
  report(!jumps, `no sudden jumps ${jumps ? `(${jumps})` : ''}`)
  report(!fell, `no falls ${fell ? `(${fell})` : ''}`)
  const size = (await fs.stat(path.join(PUBLIC, decodeURIComponent(cfg.model.src)))).size / 1048576
  report(size < 40, `scene.glb is ${size.toFixed(1)} MB (keep under 40, ideally under 15)`)
}
console.log(failed ? `\n${failed} problem(s) found` : '\nAll checks passed')
process.exit(failed ? 1 : 0)
