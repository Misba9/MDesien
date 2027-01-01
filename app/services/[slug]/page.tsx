import type { Metadata } from 'next'
import { withSearchText } from '@/lib/page-metadata'
import Link from 'next/link'
import Image from 'next/image'
import { notFound } from 'next/navigation'
import { PageIntro } from '@/components/page-intro'
import { DualCta } from '@/components/dual-cta'
import { Reveal } from '@/components/reveal'
import { getService, services } from '@/lib/services'
import { JsonLd } from '@/components/json-ld'
import { breadcrumbSchema, serviceSchema } from '@/lib/schema'
import { brand, siteUrl } from '@/lib/site'

export function generateStaticParams() {
  // Support both canonical slugs and legacy aliases
  return [
    { slug: 'architecture' },
    { slug: 'interiors' },
    { slug: 'interior-design' },
    { slug: 'project-management' },
  ]
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const service = getService(slug)
  if (!service) return { title: 'Service not found' }

  const canonicalUrl = `/services/${service.slug}`

  return withSearchText(canonicalUrl, {
    title: `${service.title} | M Desien`,
    description: service.subtitle,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title: `${service.title} | M Desien`,
      description: service.subtitle,
      url: `${siteUrl}${canonicalUrl}`,
      siteName: brand.name,
      images: [service.image],
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title: `${service.title} | M Desien`,
      description: service.subtitle,
      images: [service.image],
    },
  })
}

export default async function ServicePage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const service = getService(slug)
  if (!service) notFound()

  const others = services.filter((s) => s.slug !== service.slug)
  const isProjectManagement = service.slug === 'project-management'

  return (
    <>
      <JsonLd
        nodes={[
          serviceSchema(service),
          breadcrumbSchema(['Services', '/services'], [service.title, `/services/${service.slug}`]),
        ]}
      />
      {/* 1. Hero / Header */}
      <PageIntro
        eyebrow={`Services — ${service.n}`}
        title={service.title}
        description={service.subtitle}
      />

      {/* 2. Introduction & Body Content (Verbatim) */}
      <section className="mx-auto max-w-7xl px-6 pb-12 md:px-10 md:pb-16">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-start lg:gap-12">
          <div className="lg:col-span-7">
            <Reveal delay={0.08}>
              <p className="text-base leading-relaxed text-muted-foreground md:text-lg">
                {service.body}
              </p>
            </Reveal>

            {/* Project Types List / Scope */}
            {service.projectTypes && service.projectTypes.length > 0 && (
              <div className="mt-8 border-t border-border/80 pt-8">
                <h3 className="text-xs uppercase tracking-[0.2em] font-medium text-espresso mb-4">
                  {isProjectManagement ? 'Scope & Capabilities' : 'Project Types & Focus Areas'}
                </h3>
                <div className="flex flex-col gap-2">
                  {service.projectTypes.map((type) => (
                    <div
                      key={type}
                      className="flex items-center gap-2.5 text-sm text-foreground/90 py-1"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-bronze flex-shrink-0" />
                      <span>{type}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="mt-8">
              <DualCta />
            </div>
          </div>

          <div className="lg:col-span-5">
            <Reveal delay={0.15}>
              <div className="relative aspect-[4/5] w-full overflow-hidden border border-border bg-sand shadow-lg">
                <Image
                  src={service.image}
                  alt={service.title}
                  fill
                  sizes="(min-width: 1024px) 40vw, 100vw"
                  className="object-contain"
                />
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* 3. Other Services Navigation */}
      <section className="section-space-y border-t border-border bg-white/60">
        <div className="mx-auto max-w-7xl px-6 md:px-10">
          <h2 className="mb-10 font-serif text-3xl font-light text-espresso">
            Other Services
          </h2>
          <div className="grid gap-8 md:grid-cols-2">
            {others.map((s) => (
              <Link
                key={s.slug}
                href={`/services/${s.slug}`}
                className="group border-t border-border pt-6 transition-all"
              >
                <span className="font-serif text-lg text-bronze">{s.n}</span>
                <h3 className="mt-3 font-serif text-2xl text-espresso transition-colors group-hover:text-bronze">
                  {s.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  {s.summary}
                </p>
                <span className="mt-4 inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.16em] text-bronze group-hover:text-espresso transition-colors">
                  Explore {s.title} &rarr;
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}

