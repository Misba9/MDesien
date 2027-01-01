import type { Metadata } from 'next'

/**
 * Titles and descriptions for search results and link previews only. Nothing
 * here is shown on a page, so visible text stays in the page and data files.
 * Use only facts the page itself states. Aim for a title of up to 65 characters
 * and a description of 110 to 160.
 */
const searchText: Record<string, { title?: string; description: string }> = {
  '/': {
    title: 'Interior Designers in Hyderabad | M Desien Architecture Studio',
    description:
      'M Desien is an architecture and interior design studio in Madhapur, Hyderabad, designing homes, offices and hospitality spaces. Explore our projects.',
  },
  '/about': {
    title: 'Interior Design Studio in Hyderabad | About M Desien',
    description:
      'M Desien is an architecture and interior design studio in Madhapur, Hyderabad, led by Manisha, with 15+ years across homes, offices and hospitality.',
  },
  '/services': {
    title: 'Architecture & Interior Design Services Hyderabad | M Desien',
    description:
      'Architecture, interior design and project management from one studio in Madhapur, Hyderabad, from the first idea to the final detail.',
  },
  '/services/architecture': {
    title: 'Architecture Services in Hyderabad | M Desien',
    description:
      'Residential, corporate and hospitality architecture from M Desien in Madhapur, Hyderabad, responding to context, purpose and local materials.',
  },
  '/services/interiors': {
    title: 'Home & Office Interior Design in Hyderabad | M Desien',
    description:
      'Residential, corporate and hospitality interior design in Hyderabad. M Desien balances layout, materials and finishes with the way you live and work.',
  },
  '/services/project-management': {
    title: 'Interior Project Management in Hyderabad | M Desien',
    description:
      'Project management in Hyderabad from concept to completion: design coordination, building codes, material sourcing, vendors and timelines.',
  },
  '/projects': {
    title: 'Interior Design Projects in Hyderabad | M Desien Portfolio',
    description:
      'See apartments, offices, a hotel and private homes by M Desien, an architecture and interior design studio based in Madhapur, Hyderabad.',
  },
  '/projects/aparna-serene-park-residence': {
    title: 'Apartment Interiors, Aparna Serene Park Hyderabad | M Desien',
    description:
      'A 2,000 sq ft apartment in Hyderabad with warm timber finishes, a slatted screen, a marble-arched pooja space and a U-shaped modular kitchen.',
  },
  '/projects/aparna-synergy-park-residence': {
    title: 'Apartment Interiors, Aparna Synergy Park Hyderabad | M Desien',
    description:
      'Interior design for a 2,200 sq ft Hyderabad apartment: open-plan living and dining, family lounge, handle-less kitchen, pooja space and master suite.',
  },
  '/projects/sumit-residence': {
    title: 'Full-Home Interior Design, Residence for Sumit | M Desien',
    description:
      'Interior design for a 3,000 sq ft home, from the entrance porch and formal living room to a parallel kitchen, study and double-height space.',
  },
  '/projects/tdca-corporate-interior': {
    title: 'TDCA Corporate Office Interior Design, Hyderabad | M Desien',
    description:
      'A 1,500 sq ft Hyderabad office for Tanya Dewani & Associates, with a branded reception, open-plan workstations, a café area and a world map wall.',
  },
  '/projects/hill-house-pinjore': {
    title: 'Hill House Pinjore, Contemporary House Design | M Desien',
    description:
      'A contemporary house in Pinjore with clean architectural lines, timber-clad ceilings, glass balconies, stone-clad pillars and a skylit corridor.',
  },
  '/projects/hospitality-interiors': {
    title: 'Hotel Interior Design in Hyderabad | M Desien',
    description:
      'A five-storey, 100-room hotel at Raheja Mindspace, Hyderabad, with a double-height reception, lounge, restaurant and calm, practical guest rooms.',
  },
  '/projects/oasis-corporate-office': {
    title: 'Oasis Office Interior Design, Jubilee Hills | M Desien',
    description:
      'A corporate office for Oasis and Sadguru Healthcare in Jubilee Hills, Hyderabad, with a marble reception, street-facing lounge and conference rooms.',
  },
  '/projects/farm-house-interiors': {
    title: 'Farm House Interior Design | M Desien',
    description:
      'A contemporary farmhouse villa with stone-clad feature walls, a linear fireplace and an open island kitchen overlooking the landscaped outdoors.',
  },
  '/projects/luxury-apartment/virtual-tour': {
    description:
      'Walk through a two-bedroom concept apartment in 3D. Move from room to room, change finishes and see the interiors by day and evening. By M Desien.',
  },
  '/blog': {
    title: 'Interior Design & Architecture Blog | M Desien Hyderabad',
    description:
      'Ideas and reflections from the M Desien studio in Hyderabad on interior design, architecture, materials and creating meaningful spaces.',
  },
  '/blog/the-art-of-creating-spaces-that-feel-right': {
    description:
      'Beyond aesthetics: how thoughtful interior design shapes everyday experiences and creates spaces that simply feel right. From the M Desien studio.',
  },
  '/blog/designing-for-today-creating-for-tomorrow': {
    description:
      'Why timeless design, functionality and thoughtful material choices matter when creating interiors that last. From the M Desien studio, Hyderabad.',
  },
  '/blog/the-little-details-that-make-a-big-difference': {
    description:
      'How materials, lighting, textures and detailing work together to create beautiful interiors. Notes from the M Desien studio in Hyderabad.',
  },
  '/blog/from-paper-to-reality': {
    description:
      'The journey of translating an architectural vision into a finished space, from first drawings to completion, by the M Desien studio in Hyderabad.',
  },
  '/blog/the-beauty-of-a-home-that-feels-like-you': {
    description:
      'Why personalisation matters more than following design trends, and how to create a home that feels like you. From the M Desien studio, Hyderabad.',
  },
  '/contact': {
    title: 'Contact M Desien | Interior Designers in Madhapur, Hyderabad',
    description:
      'Start a project with M Desien, an architecture and interior design studio in Madhapur, Hyderabad. Call +91 9811769424 or email info@mdesien.com.',
  },
}

/** Applies a page's search title and description to its metadata. Images, URLs and the rest are kept. */
export function withSearchText(path: string, page: Metadata): Metadata {
  const text = searchText[path]
  if (!text) return page
  const { title, description } = text
  const shared = { ...(title && { title }), description }
  // Pages without their own X card would otherwise show the home page's.
  const twitter = page.twitter ?? {
    card: 'summary_large_image',
    title: page.openGraph?.title ?? undefined,
    images: page.openGraph?.images,
  }
  return {
    ...page,
    ...(title && { title: { absolute: title } }),
    description,
    openGraph: { ...page.openGraph, ...shared },
    twitter: { ...twitter, ...shared },
  }
}
