import type { Post } from '@/lib/journal'
import type { Project } from '@/lib/projects'
import type { getService } from '@/lib/services'
import { brand, email, phones, siteUrl, socialLinks } from '@/lib/site'

/**
 * Structured data, built from text and facts already published on the site.
 * Opening hours, map coordinates, price range and ratings are left out on
 * purpose: no page states them, so the studio has to confirm them first.
 */
const organizationId = `${siteUrl}/#organization`
const founderId = `${siteUrl}/#manisha`

/** Absolute URL for a site path. Leaves full URLs unchanged. */
export const absoluteUrl = (path: string) => new URL(path, siteUrl).href

export const siteSchema = [
  {
    '@type': 'ProfessionalService',
    '@id': organizationId,
    name: brand.name,
    alternateName: 'M Desien Architecture & Interior Design',
    url: absoluteUrl('/'),
    logo: absoluteUrl('/logo.png'),
    image: absoluteUrl('/images/hero-home.png'),
    description:
      'Architecture, interior design, and project management studio based in Madhapur, Hyderabad, led by Manisha.',
    email: email.display,
    telephone: phones.map((phone) => phone.href.replace('tel:', '')),
    address: {
      '@type': 'PostalAddress',
      streetAddress:
        '3rd Floor, Sai Sudha Sadan, Plot No. 15/1, Sector 3, HUDA Techno Enclave, Opp. Mindspace Raheja IT Park, Madhapur',
      addressLocality: 'Hyderabad',
      addressRegion: 'Telangana',
      postalCode: '500081',
      addressCountry: 'IN',
    },
    areaServed: ['Hyderabad', 'Telangana', 'Andhra Pradesh', 'India'],
    founder: { '@id': founderId },
    sameAs: socialLinks.map((link) => link.href),
  },
  {
    '@type': 'Person',
    '@id': founderId,
    name: 'Manisha',
    worksFor: { '@id': organizationId },
    url: absoluteUrl('/about'),
  },
  {
    '@type': 'WebSite',
    '@id': `${siteUrl}/#website`,
    url: absoluteUrl('/'),
    name: brand.name,
    inLanguage: 'en',
    publisher: { '@id': organizationId },
  },
]

/** Trail from the home page. Each crumb is a page's existing name and its path. */
export function breadcrumbSchema(...crumbs: [name: string, path: string][]) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: [['Home', '/'], ...crumbs].map(([name, path], i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name,
      item: absoluteUrl(path),
    })),
  }
}

export function serviceSchema(service: NonNullable<ReturnType<typeof getService>>) {
  return {
    '@type': 'Service',
    name: service.title,
    description: service.summary,
    url: absoluteUrl(`/services/${service.slug}`),
    provider: { '@id': organizationId },
  }
}

export function projectSchema(project: Project) {
  return {
    '@type': 'CreativeWork',
    name: project.title,
    description: project.summary,
    url: absoluteUrl(`/projects/${project.slug}`),
    image: absoluteUrl(project.image),
    creator: { '@id': organizationId },
  }
}

export function postSchema(post: Post) {
  const url = absoluteUrl(`/blog/${post.slug}`)
  return {
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.excerpt,
    url,
    mainEntityOfPage: url,
    image: absoluteUrl(post.image),
    datePublished: post.date,
    author: { '@id': organizationId },
    publisher: { '@id': organizationId },
  }
}
