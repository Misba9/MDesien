import type { TourConfig } from './types'
import { validateTour } from './validate'
import luxuryApartment from '@/public/walkthroughs/luxury-apartment/config.json'

/**
 * Every walkthrough on the site. To add a property, put its files in
 * public/walkthroughs/<id>/ and list its config here (see docs/virtual-tour.md).
 */
const tours: Record<string, TourConfig> = {
  'luxury-apartment': luxuryApartment as unknown as TourConfig,
}

/**
 * Project page slug -> tour id. The Virtual Tour button appears on these pages.
 * Aparna Serene Park currently opens the CONCEPT apartment. Once its own model
 * exists, add the tour above and change the id here.
 */
const projectTours: Record<string, string> = {
  'aparna-serene-park-residence': 'luxury-apartment',
}

if (process.env.NODE_ENV !== 'production') {
  for (const [id, tour] of Object.entries(tours)) {
    for (const e of validateTour(tour)) console.warn(`[virtual-tour] ${id}: ${e}`)
  }
}

/** Slugs that have a /projects/<slug>/virtual-tour page. */
export const tourSlugs = [
  ...new Set([...Object.keys(tours), ...Object.keys(projectTours)]),
]

/** Slugs that own their tour page (others point to these as canonical). */
export const canonicalTourSlugs = Object.keys(tours)

export function getTourForSlug(slug: string): TourConfig | undefined {
  return tours[projectTours[slug] ?? slug]
}

export function hasTour(slug: string) {
  return Boolean(getTourForSlug(slug))
}
