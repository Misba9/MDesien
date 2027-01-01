import type { MetadataRoute } from 'next'
import { posts } from '@/lib/journal'
import { projects } from '@/lib/projects'
import { absoluteUrl } from '@/lib/schema'
import { services } from '@/lib/services'
import { canonicalTourSlugs } from '@/lib/virtual-tour/registry'

/**
 * Built from the same data as the pages, so new projects and posts appear on the
 * next build. lastModified is given only where a real date exists: Google ignores
 * it site-wide once it finds dates that change on every build.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  // The sitemap is written as raw XML, so "&" in a file name has to be escaped here.
  const galleryUrls = (gallery: (typeof projects)[number]['gallery']) =>
    gallery.map((item) => absoluteUrl(typeof item === 'string' ? item : item.src).replaceAll('&', '&amp;'))

  return [
    ...['/', '/about', '/services', '/projects', '/blog', '/contact'].map((path) => ({ url: absoluteUrl(path) })),
    ...services.map((s) => ({ url: absoluteUrl(`/services/${s.slug}`) })),
    ...projects.map((p) => ({ url: absoluteUrl(`/projects/${p.slug}`), images: galleryUrls(p.gallery) })),
    ...canonicalTourSlugs.map((slug) => ({ url: absoluteUrl(`/projects/${slug}/virtual-tour`) })),
    ...posts.map((post) => ({ url: absoluteUrl(`/blog/${post.slug}`), lastModified: post.date })),
  ]
}
