import type { Metadata } from 'next'
import { withSearchText } from '@/lib/page-metadata'
import { PageIntro } from '@/components/page-intro'
import { ProjectsGrid } from '@/components/projects/projects-grid'
import { projects } from '@/lib/projects'
import { JsonLd } from '@/components/json-ld'
import { breadcrumbSchema } from '@/lib/schema'
import { brand, siteUrl } from '@/lib/site'
import Link from 'next/link'

export const metadata: Metadata = withSearchText('/projects', {
  title: 'Projects',
  description:
    'Architecture and interior design projects by M Desien, based in Madhapur, Hyderabad. Work will be published here as it is ready to share.',
  alternates: { canonical: '/projects' },
  openGraph: {
    title: 'Projects | M Desien',
    description:
      'Architecture and interior design projects by M Desien, based in Madhapur, Hyderabad. Work will be published here as it is ready to share.',
    url: `${siteUrl}/projects`,
    siteName: brand.name,
    images: ['/images/hero-home.png'],
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Projects | M Desien',
    description:
      'Architecture and interior design projects by M Desien, based in Madhapur, Hyderabad. Work will be published here as it is ready to share.',
    images: ['/images/hero-home.png'],
  },
})

export default function ProjectsPage() {
  return (
    <>
      <JsonLd nodes={[breadcrumbSchema(['Projects', '/projects'])]} />
      <PageIntro
        eyebrow="Selected Work"
        title="Projects"
        description="A selection of M Desien work. Real project pages will be added here as photography and details are supplied."
      />
      <section className="mx-auto max-w-7xl px-6 section-space-bottom md:px-10">
        {projects.length === 0 ? (
          <div className="border border-border bg-white/60 px-8 py-12 md:px-12 md:py-16">
            <p className="text-xs uppercase tracking-[0.3em] text-bronze">
              Coming soon
            </p>
            <p className="mt-4 max-w-xl font-serif text-3xl font-light leading-snug text-espresso text-balance">
              Projects coming soon.
            </p>
            <p className="mt-6 max-w-md text-sm leading-relaxed text-muted-foreground">
              This page is ready for CMS entries — name, category, location,
              year and images — without changing the project template.
            </p>
            <Link
              href="/contact"
              className="mt-8 inline-flex text-xs uppercase tracking-[0.2em] text-bronze"
            >
              Start a project &rarr;
            </Link>
          </div>
        ) : (
          <ProjectsGrid />
        )}
      </section>
    </>
  )
}
