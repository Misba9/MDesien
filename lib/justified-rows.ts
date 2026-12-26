import ratios from '@/data/image-ratios.json'

type GalleryItem = { src: string; aspect?: 'portrait' | 'landscape' }

/** Width divided by height. Images not measured yet fall back to a typical shape and are cropped to it. */
export function imageRatio({ src, aspect }: GalleryItem) {
  const known = (ratios as Record<string, number>)[decodeURI(src)]
  return known ?? (aspect === 'portrait' ? 0.75 : 1.5)
}

/**
 * Group images, in order, into rows that fill the full width at equal height.
 * `target` is the combined ratio of a row: higher means smaller images.
 */
export function justifiedRows<T extends GalleryItem>(items: T[], target = 3.2, maxPerRow = 4) {
  const cells = items.map((item, index) => ({ item, index, ratio: imageRatio(item) }))
  // best[i]: lowest cost for the first i images, and where the last row starts.
  const best: { cost: number; from: number }[] = [{ cost: 0, from: 0 }]
  for (let end = 1; end <= cells.length; end++) {
    best[end] = { cost: Infinity, from: end - 1 }
    let sum = 0
    for (let from = end - 1; from >= Math.max(0, end - maxPerRow); from--) {
      sum += cells[from].ratio
      // Compare row heights, so one tall row costs more than several slightly low ones.
      const cost = best[from].cost + (target / sum - 1) ** 2
      if (cost < best[end].cost) best[end] = { cost, from }
    }
  }
  const rows: (typeof cells)[] = []
  for (let end = cells.length; end > 0; end = best[end].from) rows.unshift(cells.slice(best[end].from, end))
  // An image alone in its row is cropped to a wide format instead of filling the screen.
  for (const row of rows) if (row.length === 1) row[0].ratio = Math.max(row[0].ratio, 16 / 9)
  return rows
}
