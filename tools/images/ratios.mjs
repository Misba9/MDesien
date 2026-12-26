/** Records the shape of every image in public/projects for the project galleries. Run after adding photos: npm run images:ratios */
import fs from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const PUBLIC = path.resolve(import.meta.dirname, '../../public')
const out = {}
const files = (await fs.readdir(path.join(PUBLIC, 'projects'), { recursive: true })).filter((f) => /\.(jpe?g|png|webp|avif)$/i.test(f)).sort()
for (const file of files) {
  const { width, height, orientation = 1 } = await sharp(path.join(PUBLIC, 'projects', file)).metadata()
  out[`/projects/${file.split(path.sep).join('/')}`] = Number((orientation > 4 ? height / width : width / height).toFixed(4))
}
await fs.writeFile(path.resolve(import.meta.dirname, '../../data/image-ratios.json'), JSON.stringify(out, null, 2) + '\n')
console.log(`${files.length} images measured`)
