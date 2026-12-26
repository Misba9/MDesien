import type { TourConfig } from './types'

/** Catches the mistakes that are easy to make when adding a property by hand. */
export function validateTour(c: TourConfig): string[] {
  const errors: string[] = []
  const roomIds = new Set(c.rooms.map((r) => r.id))
  if (roomIds.size !== c.rooms.length) errors.push('Room ids must be unique')
  if (!c.model?.src) errors.push('model.src is required')
  if (!c.poster) errors.push('poster is required (shown while loading and on the page)')
  if (!c.lighting.modes[c.lighting.defaultMode]) {
    errors.push(`lighting.defaultMode "${c.lighting.defaultMode}" is not defined`)
  }
  for (const r of c.rooms) {
    const [x0, z0, x1, z1] = r.bounds
    const [x, z] = r.spawn.position
    if (x1 <= x0 || z1 <= z0) errors.push(`${r.id}: bounds must be [minX, minZ, maxX, maxZ]`)
    if (x < x0 || x > x1 || z < z0 || z > z1) errors.push(`${r.id}: spawn is outside its bounds`)
  }
  for (const h of c.hotspots ?? []) {
    if (!roomIds.has(h.room)) errors.push(`Hotspot ${h.id}: unknown room "${h.room}"`)
  }
  return errors
}
