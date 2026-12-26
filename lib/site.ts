export const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? 'https://mdesien.com'

export const brand = {
  name: 'M Desien',
  legal: 'M Desien',
  tagline: 'Architecture & Interior Design Studio',
  locationBadge: 'Studio — Hyderabad, IN',
}

export const studioAddress = {
  heading: 'Studio',
  lines: [
    '3rd Floor, Sai Sudha Sadan',
    'Plot No. 15/1, Sector 3',
    'HUDA Techno Enclave',
    'Opp. Mindspace Raheja IT Park',
    'Madhapur, Hyderabad – 500081',
  ],
  singleLine:
    '3rd Floor, Sai Sudha Sadan, Plot No. 15/1, Sector 3, HUDA Techno Enclave, Opp. Mindspace Raheja IT Park, Madhapur, Hyderabad – 500081',
}

export const phones = [
  { display: '+91 9811769424', href: 'tel:+919811769424' },
] as const

/** Primary WhatsApp line — same number as phones[0]. */
export const whatsapp = {
  display: phones[0].display,
  href: `https://wa.me/919811769424?text=${encodeURIComponent(
    "Hi M Desien — I'd like to discuss a project.",
  )}`,
} as const

export const email = {
  display: 'info@mdesien.com',
  href: 'mailto:info@mdesien.com',
}

/** Shown with the social profiles on the contact page and in the footer. */
export const socialEmail = {
  display: 'socialmdesien@gmail.com',
  href: 'mailto:socialmdesien@gmail.com',
} as const

export const socialLinks = [
  {
    id: 'instagram',
    label: 'Instagram',
    handle: '@desiensbymanisha',
    href: 'https://www.instagram.com/desiensbymanisha',
  },
  {
    id: 'facebook',
    label: 'Facebook',
    handle: 'M Desien',
    href: 'https://www.facebook.com/profile.php?id=61597701523062',
  },
  {
    id: 'linkedin',
    label: 'LinkedIn',
    handle: 'M Desien',
    href: 'https://www.linkedin.com/company/mdesien/',
  },
] as const

export type SocialId = (typeof socialLinks)[number]['id']

export const serviceSubLinks = [
  {
    href: '/services/architecture',
    label: 'Architecture',
    description: 'Architecture that responds to context, purpose and character.',
  },
  {
    href: '/services/interiors',
    label: 'Interiors',
    description: 'Thoughtful interiors balancing aesthetics, comfort and functionality.',
  },
  {
    href: '/services/project-management',
    label: 'Project Management',
    description: 'Coordinated planning and execution from concept to completion.',
  },
] as const

export const navLinks = [
  { href: '/', label: 'Home' },
  { href: '/about', label: 'About' },
  {
    href: '/services',
    label: 'Services',
    subLinks: serviceSubLinks,
  },
  { href: '/projects', label: 'Projects' },
  { href: '/blog', label: 'Blog' },
  { href: '/contact', label: 'Contact' },
] as const

