/**
 * Crawls a running build and checks every page for SEO problems.
 *   npm run build && npm start        (in one terminal)
 *   npm run seo:check                 (in another; pass a URL to check another host)
 * Exits 1 when it finds an error. Warnings do not fail the run.
 */
const origin = (process.argv[2] ?? 'http://localhost:3000').replace(/\/$/, '')
const CONCURRENCY = 8
const errors = []
const warnings = []
const pages = new Map()
const links = new Map()
const images = new Set()

const decode = (s = '') =>
  s.replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
const text = (s = '') => decode(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
const attr = (tag, name) => {
  const m = tag.match(new RegExp(`\\s${name}="([^"]*)"`, 'i'))
  return m ? decode(m[1]) : undefined
}
const get = (url, init) => fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(20000), ...init })

async function pool(items, worker) {
  const queue = [...items]
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
    while (queue.length) await worker(queue.shift())
  }))
}

const sitemapRes = await get(`${origin}/sitemap.xml`)
const sitemapXml = await sitemapRes.text()
const sitemap = [...sitemapXml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => decode(m[1]))
if (!sitemap.length) errors.push('sitemap.xml has no URLs')
if (new Set(sitemap).size !== sitemap.length) errors.push('sitemap.xml lists a URL twice')
const siteOrigin = new URL(sitemap[0] ?? origin).origin
const pathOf = (url) => new URL(url, siteOrigin).pathname

const robots = await (await get(`${origin}/robots.txt`)).text()
if (!robots.includes(`Sitemap: ${siteOrigin}/sitemap.xml`)) errors.push('robots.txt does not name the sitemap')
if (/^Disallow:\s*\/\s*$/m.test(robots)) errors.push('robots.txt blocks the whole site')

async function checkPage(path, inSitemap) {
  if (pages.has(path)) return
  pages.set(path, null)
  const res = await get(origin + path)
  const type = res.headers.get('content-type') ?? ''
  if (res.status !== 200) {
    ;(inSitemap ? errors : warnings).push(`${path}: HTTP ${res.status}${inSitemap ? ' but listed in the sitemap' : ` ${res.headers.get('location') ?? ''}`}`)
    if (!inSitemap && res.status >= 400) errors.push(`${path}: linked from ${[...(links.get(path) ?? [])].join(', ')} but broken`)
    return
  }
  if (!type.includes('text/html')) return
  const raw = await res.text()
  const html = raw.replace(/<script(?![^>]*ld\+json)[\s\S]*?<\/script>/g, '')
  const metas = [...html.matchAll(/<meta\b[^>]*>/g)].map((m) => m[0])
  const meta = (key) => {
    const tag = metas.find((t) => attr(t, 'name') === key || attr(t, 'property') === key)
    return tag && attr(tag, 'content')
  }
  const title = text(html.match(/<title>([\s\S]*?)<\/title>/)?.[1])
  const description = meta('description')
  const canonicals = [...html.matchAll(/<link\b[^>]*rel="canonical"[^>]*>/g)].map((m) => attr(m[0], 'href'))
  const h1 = [...html.matchAll(/<h1\b[\s\S]*?<\/h1>/g)].map((m) => text(m[0]))
  const levels = [...html.matchAll(/<h([1-6])\b/g)].map((m) => Number(m[1]))
  const noindex = /noindex/.test(meta('robots') ?? '')
  const say = (list, message) => list.push(`${path}: ${message}`)

  if (!title) say(errors, 'no title')
  else if (title.length > 65) say(warnings, `title is ${title.length} characters`)
  if (/(M Desien).*\1/.test(title)) say(errors, `brand repeated in title "${title}"`)
  if (!description) say(errors, 'no meta description')
  else if (description.length > 165 || description.length < 70) say(warnings, `description is ${description.length} characters`)
  if (canonicals.length !== 1) say(errors, `${canonicals.length} canonical links`)
  if (h1.length !== 1) say(errors, `${h1.length} h1 elements`)
  levels.forEach((level, i) => {
    if (i && level > levels[i - 1] + 1) say(warnings, `heading jumps from h${levels[i - 1]} to h${level}`)
  })
  for (const key of ['og:title', 'og:description', 'og:image', 'og:url', 'twitter:card', 'twitter:image']) {
    if (!meta(key)) say(warnings, `no ${key}`)
  }
  if (inSitemap && noindex) say(errors, 'noindex but listed in the sitemap')
  if (inSitemap && canonicals[0] && pathOf(canonicals[0]) !== path) say(errors, `canonical points to ${canonicals[0]}`)

  const schema = []
  for (const [, json] of html.matchAll(/<script[^>]*ld\+json[^>]*>([\s\S]*?)<\/script>/g)) {
    try {
      const data = JSON.parse(json)
      for (const node of data['@graph'] ?? [data]) schema.push(...[node['@type']].flat())
    } catch {
      say(errors, 'JSON-LD does not parse')
    }
  }
  for (const [tag] of html.matchAll(/<img\b[^>]*>/g)) {
    const alt = tag.match(/\salt(="[^"]*")?/)
    if (!alt) say(errors, `image without alt: ${attr(tag, 'src')}`)
    const src = attr(tag, 'src')
    if (src?.startsWith('/')) images.add(src)
  }
  for (const key of ['og:image', 'twitter:image']) {
    const src = meta(key)
    if (src?.startsWith(siteOrigin)) images.add(src.slice(siteOrigin.length))
  }
  for (const [tag] of html.matchAll(/<(?:video|source)\b[^>]*>/g)) {
    for (const src of [attr(tag, 'src'), attr(tag, 'poster')]) if (src?.startsWith('/')) images.add(src)
  }
  for (const [tag] of html.matchAll(/<a\b[^>]*>/g)) {
    const href = attr(tag, 'href')
    if (!href || /^(#|mailto:|tel:)/.test(href)) continue
    const url = new URL(href, siteOrigin + path)
    if (url.origin !== siteOrigin) continue
    if (!links.has(url.pathname)) links.set(url.pathname, new Set())
    links.get(url.pathname).add(path)
  }
  const main = html.match(/<main[\s\S]*<\/main>/)?.[0] ?? html
  pages.set(path, { title, description, h1: h1[0], noindex, canonical: canonicals[0], schema: [...new Set(schema)], words: text(main.replace(/<script[\s\S]*?<\/script>/g, '')).split(' ').length })
}

await pool(sitemap.map(pathOf), (path) => checkPage(path, true))
// Follow internal links until no new page turns up.
for (let found = true; found; ) {
  const next = [...links.keys()].filter((path) => !pages.has(path))
  found = next.length > 0
  await pool(next, (path) => checkPage(path, false))
}
for (const path of sitemap.map(pathOf)) {
  if (path !== '/' && ![...(links.get(path) ?? [])].some((from) => from !== path)) errors.push(`${path}: in the sitemap but no page links to it`)
}
for (const field of ['title', 'description', 'h1']) {
  const seen = new Map()
  for (const [path, page] of pages) {
    if (!page || page.noindex || (page.canonical && pathOf(page.canonical) !== path) || !page[field]) continue
    if (seen.has(page[field])) errors.push(`${path}: same ${field} as ${seen.get(page[field])}`)
    seen.set(page[field], path)
  }
}
await pool(images, async (src) => {
  const res = await get(origin + src, { method: 'HEAD' })
  if (res.status !== 200) errors.push(`${src}: HTTP ${res.status} (media)`)
})
const missing = await get(`${origin}/this-page-does-not-exist`)
if (missing.status !== 404) errors.push(`unknown URLs return ${missing.status}, not 404`)

if (process.argv.includes('--pages')) {
  for (const [path, page] of [...pages].sort()) if (page) console.log(`${path}\n  ${page.title} (${page.title.length})\n  ${page.description} (${page.description?.length ?? 0})\n  h1: ${page.h1}\n  ${page.words} words; ${page.schema.join(', ')}${page.noindex ? '; NOINDEX' : ''}`)
}
console.log(`\n${[...pages.values()].filter(Boolean).length} pages, ${images.size} media files, ${sitemap.length} sitemap URLs`)
for (const w of warnings) console.log(`warning  ${w}`)
for (const e of errors) console.log(`ERROR    ${e}`)
console.log(`${errors.length} errors, ${warnings.length} warnings`)
process.exitCode = errors.length ? 1 : 0
