import type { CSSProperties } from 'react'
import { withSearchText } from '@/lib/page-metadata'
import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getProject, normalizeGallery, projects } from '@/lib/projects'
import type { NormalizedGalleryImage, Project } from '@/lib/projects'
import { Reveal } from '@/components/reveal'
import { ProjectGallery } from '@/components/projects/project-gallery'
import { ProjectWalkthrough } from '@/components/projects/project-walkthrough'
import { ThreeDWalkthrough } from '@/components/shared/three-d-walkthrough'
import { TourLink } from '@/components/virtual-tour/tour-link'
import { justifiedRows } from '@/lib/justified-rows'
import { getMassing } from '@/lib/massing'
import { getTourForSlug } from '@/lib/virtual-tour/registry'
import { HeroVideo } from '@/components/hero-video'
import { JsonLd } from '@/components/json-ld'
import { breadcrumbSchema, projectSchema } from '@/lib/schema'
import { email, phones, whatsapp } from '@/lib/site'

export function generateStaticParams() {
  return projects.map((p) => ({ slug: p.slug }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const project = getProject(slug)
  if (!project) return { title: 'Project not found' }
  return withSearchText(`/projects/${project.slug}`, {
    title: project.title,
    description: project.summary,
    alternates: { canonical: `/projects/${project.slug}` },
    openGraph: {
      title: `${project.title} | M Desien`,
      description: project.summary,
      url: `/projects/${project.slug}`,
      type: 'article',
      images: [project.image],
    },
    twitter: {
      card: 'summary_large_image',
      title: `${project.title} | M Desien`,
      description: project.summary,
      images: [project.image],
    },
  })
}

function SectionLabel({ text }: { text: string }) {
  return (
    <p className="mb-3 text-xs uppercase tracking-[0.3em] text-bronze">{text}</p>
  )
}

function SectionHeading({
  eyebrow,
  title,
  lede,
}: {
  eyebrow?: string
  title: string
  lede?: string
}) {
  return (
    <Reveal>
      <div className="max-w-3xl">
        {eyebrow && (
          <p className="text-xs uppercase tracking-[0.3em] text-bronze">
            {eyebrow}
          </p>
        )}
        <h2
          className={`font-serif text-3xl font-light text-espresso md:text-4xl ${
            eyebrow ? 'mt-3' : ''
          }`}
        >
          {title}
        </h2>
        {lede && (
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground md:text-base">
            {lede}
          </p>
        )}
      </div>
    </Reveal>
  )
}

function galleryByCategory(images: NormalizedGalleryImage[], category: string) {
  return images.filter((img) => img.category === category)
}

function galleryExcludingCategory(
  images: NormalizedGalleryImage[],
  category: string,
) {
  return images.filter((img) => img.category !== category)
}

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const project = getProject(slug)
  if (!project) notFound()

  const sameCategory = projects.filter(
    (p) => p.slug !== slug && p.category === project.category,
  )
  const otherProjects = projects.filter(
    (p) => p.slug !== slug && p.category !== project.category,
  )
  const related = [...sameCategory, ...otherProjects]
  const massing = getMassing(slug)
  const tour = getTourForSlug(slug)
  const gallery = normalizeGallery(project.gallery, project.title)

  // Split site/on-site working images from main gallery images
  const siteImages = galleryByCategory(gallery, 'On site')
  const mainGallery = galleryExcludingCategory(gallery, 'On site')

  // Further split main gallery by category if tagged
  const exterior = project.continuousGallery
    ? []
    : galleryByCategory(mainGallery, 'Exterior')
  const interior = project.continuousGallery
    ? []
    : galleryByCategory(mainGallery, 'Interior')
  const details = project.continuousGallery
    ? []
    : galleryByCategory(mainGallery, 'Details')
  const otherImages = project.continuousGallery
    ? mainGallery
    : mainGallery.filter(
        (img) =>
          !['Exterior', 'Interior', 'Details'].includes(img.category ?? ''),
      )

  // Resolve the best video source for the hero loop
  const heroVideo =
    project.walkthroughs?.[0]?.video ||
    project.walkthrough?.video ||
    project.walkthroughVideo ||
    null

  // Poster image for the video (shown before video loads / as fallback)
  const heroPoster =
    project.walkthroughs?.[0]?.poster ||
    project.walkthrough?.poster ||
    project.image

  return (
    <article>
      <JsonLd
        nodes={[
          projectSchema(project),
          breadcrumbSchema(['Projects', '/projects'], [project.title, `/projects/${project.slug}`]),
        ]}
      />
      {/* ─── HERO — full-screen looping video ──────────────────────── */}
      <Hero
        title={project.title}
        videoSrc={heroVideo}
        posterSrc={heroPoster}
        fallbackImage={project.image}
        imagePosition={project.imagePosition}
      />

      {/* ─── PROJECT OVERVIEW ───────────────────────────────────────── */}
      <section
        id="overview"
        className="section-space-y mx-auto max-w-7xl px-6 md:px-10"
      >
        <Reveal>
          <div className="max-w-3xl">
            <p className="text-xs uppercase tracking-[0.3em] text-bronze">
              Overview
            </p>
            <h1 className="mt-3 font-serif text-4xl font-light text-espresso text-balance md:text-5xl">
              {project.title}
            </h1>
          </div>
        </Reveal>
        <div className="mt-8 grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <Reveal>
              <p className="font-serif text-2xl font-light leading-snug text-espresso text-balance md:text-3xl">
                {project.summary}
              </p>
            </Reveal>
          </div>
          <div className="md:col-span-6 md:col-start-7">
            {project.description.map((para, i) => (
              <Reveal key={i} delay={i * 0.05}>
                <p className="mb-6 text-base leading-relaxed text-muted-foreground">
                  {para}
                </p>
              </Reveal>
            ))}
          </div>
        </div>

        {/* Facts inline under overview */}
        {project.facts.length > 0 && (
          <dl className="mt-10 grid grid-cols-2 gap-x-6 gap-y-8 border-t border-border pt-8 md:grid-cols-3 lg:grid-cols-4">
            {project.facts.map((fact) => (
              <div key={fact.label}>
                <dt className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                  {fact.label}
                </dt>
                <dd
                  className={`mt-2 whitespace-pre-line font-serif text-xl md:text-2xl ${
                    fact.pending ? 'text-muted-foreground' : 'text-espresso'
                  }`}
                >
                  {fact.value}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      {/* ─── INTERACTIVE 3D WALKTHROUGH ─────────────────────────────── */}
      {tour && <TourLink slug={slug} config={tour} />}

      {/* ─── PROJECT IMAGES (continuous, no empty spaces) ───────────── */}
      {mainGallery.length > 0 && (
        <section id="gallery" className="border-t border-border">
          {exterior.length > 0 && (
            <div className="mx-auto max-w-7xl px-6 pt-12 pb-0 md:px-10 md:pt-16">
              <Reveal>
                <SectionLabel text="Photography · Exterior" />
              </Reveal>
              <ProjectGallery
                images={exterior}
                title={project.title}
                sectionId="exterior-gallery"
              />
            </div>
          )}

          {interior.length > 0 && (
            <div className="mx-auto max-w-7xl px-6 pt-10 pb-0 md:px-10 md:pt-14">
              {exterior.length > 0 && (
                <Reveal>
                  <SectionLabel text="Photography · Interior" />
                </Reveal>
              )}
              <ProjectGallery
                images={interior}
                title={project.title}
                sectionId="interior-gallery"
              />
            </div>
          )}

          {otherImages.length > 0 && (
            <div className="mx-auto max-w-7xl px-6 pt-10 pb-0 md:px-10 md:pt-14">
              <ProjectGallery
                images={otherImages}
                title={project.title}
                heading={
                  project.continuousGallery ? 'Project Gallery' : undefined
                }
                sectionId="gallery-grid"
              />
            </div>
          )}

          {details.length > 0 && (
            <div className="mx-auto max-w-7xl px-6 pt-10 pb-0 md:px-10 md:pt-14">
              <Reveal>
                <SectionLabel text="Architectural Details" />
              </Reveal>
              <ProjectGallery
                images={details}
                title={project.title}
                sectionId="details-gallery"
              />
            </div>
          )}

          <div className="pb-8 md:pb-10" />
        </section>
      )}

      {/* ─── SITE WORKING IMAGES (small grid) ───────────────────────── */}
      {siteImages.length > 0 && (
        <section id="on-site" className="border-t border-border bg-white/40">
          <div className="section-space-y mx-auto max-w-7xl px-6 md:px-10">
            <Reveal>
              <SectionLabel text="On Site" />
              <h2 className="font-serif text-2xl font-light text-espresso md:text-3xl">
                Construction Progress
              </h2>
            </Reveal>
            {/* Two columns on phones; from sm up, rows of equal height that fill the width. */}
            <div className="mt-8 grid grid-cols-2 gap-3 sm:flex sm:flex-col sm:gap-5">
              {justifiedRows(siteImages, 4.6, 6).map((row) => (
                <div key={row[0].item.src} className="contents sm:flex sm:gap-3">
                  {row.map(({ item: img, index, ratio }) => {
                    const wide = index === siteImages.length - 1 && index % 2 === 0
                    return (
                      <div
                        key={img.src}
                        className={`min-w-0 sm:flex-[var(--ratio)_1_0%] ${wide ? 'col-span-2' : ''}`}
                        style={{ '--ratio': ratio } as CSSProperties}
                      >
                        <Reveal delay={(index % 5) * 0.04}>
                          <div className={`relative overflow-hidden bg-sand sm:aspect-[var(--ratio)] ${wide ? 'aspect-[2/1]' : 'aspect-square'}`}>
                            <Image
                              src={img.src || '/placeholder.svg'}
                              alt={img.alt}
                              fill
                              className="object-cover"
                              sizes="(min-width: 640px) 33vw, 50vw"
                            />
                          </div>
                          {img.alt && (
                            <p className="mt-1.5 text-[10px] leading-tight text-muted-foreground line-clamp-2">
                              {img.alt}
                            </p>
                          )}
                        </Reveal>
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ─── REMAINING PROJECT INFO ─────────────────────────────────── */}

      {project.concept && (
        <section id="concept" className="section-space-y mx-auto max-w-7xl px-6 md:px-10">
          <SectionHeading
            eyebrow="Intent"
            title={project.concept.title}
            lede={project.concept.description}
          />
          {project.concept.body && project.concept.body.length > 0 && (
            <div className="mt-10 max-w-3xl space-y-6">
              {project.concept.body.map((para, i) => (
                <Reveal key={i} delay={i * 0.05}>
                  <p className="text-base leading-relaxed text-muted-foreground">
                    {para}
                  </p>
                </Reveal>
              ))}
            </div>
          )}
          {project.concept.points && project.concept.points.length > 0 && (
            <ul className="mt-8 grid gap-8 sm:grid-cols-2">
              {project.concept.points.map((point, i) => (
                <Reveal key={point} delay={(i % 2) * 0.05}>
                  <li className="border-t border-border pt-5">
                    <span className="font-serif text-lg text-bronze">
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <p className="mt-3 text-sm leading-relaxed text-espresso">
                      {point}
                    </p>
                  </li>
                </Reveal>
              ))}
            </ul>
          )}
        </section>
      )}

      {project.features && project.features.length > 0 && (
        <section id="features" className="section-space-y border-t border-border mx-auto max-w-7xl px-6 md:px-10">
          <SectionHeading eyebrow="Character" title="Design Features" />
          <ul className="mt-8 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {project.features.map((feature, i) => (
              <Reveal key={feature.title} delay={(i % 3) * 0.05}>
                <li className="border-t border-border pt-5">
                  <h3 className="font-serif text-2xl font-light text-espresso">
                    {feature.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    {feature.description}
                  </p>
                </li>
              </Reveal>
            ))}
          </ul>
        </section>
      )}

      {project.outcome && (
        <section id="outcome" className="border-t border-border bg-white/40">
          <div className="section-space-y mx-auto grid max-w-7xl items-center gap-10 px-6 md:grid-cols-12 md:px-10">
            {project.outcome.src && (
              <Reveal className="md:col-span-7">
                <div className="overflow-hidden">
                  <Image
                    src={project.outcome.src}
                    alt={project.outcome.alt || project.outcome.title}
                    width={1600}
                    height={1067}
                    className="h-auto w-full object-contain"
                    sizes="(min-width: 768px) 55vw, 100vw"
                  />
                </div>
              </Reveal>
            )}
            <div className={project.outcome.src ? 'md:col-span-4 md:col-start-9' : 'md:col-span-8'}>
              <SectionHeading eyebrow="Outcome" title="Final Outcome" />
              <Reveal delay={0.05}>
                <p className="mt-6 font-serif text-2xl font-light leading-snug text-espresso text-balance md:text-3xl">
                  {project.outcome.title}
                </p>
              </Reveal>
              <Reveal delay={0.1}>
                <p className="mt-6 text-base leading-relaxed text-muted-foreground">
                  {project.outcome.body}
                </p>
              </Reveal>
            </div>
          </div>
        </section>
      )}

      {massing && (
        <section className="section-space-y border-t border-border mx-auto max-w-7xl px-6 md:px-10">
          <SectionHeading eyebrow="Model" title="Explore the massing" lede={massing.caption} />
          <div className="mt-10">
            <ProjectWalkthrough slug={slug} title={project.title} />
          </div>
        </section>
      )}

      {/* ─── REMAINING VIDEOS ───────────────────────────────────────── */}
      {(project.walkthroughs?.length || project.walkthrough) && (
        <ThreeDWalkthrough
          id="walkthrough"
          eyebrow="3D Visualization & Walkthroughs"
          heading={
            project.walkthroughs && project.walkthroughs.length > 1
              ? `${project.title} — Walkthroughs`
              : '3D Walkthrough'
          }
          description={project.walkthrough?.description}
          walkthrough={project.walkthrough}
          walkthroughs={project.walkthroughs}
        />
      )}

      {!project.walkthroughs &&
        project.films?.map((film, index) => (
          <ThreeDWalkthrough
            key={film.video ?? film.title}
            id={index === 0 ? 'study' : `study-${index + 1}`}
            eyebrow="Visualization"
            heading={film.title}
            description={film.description}
            walkthrough={film}
          />
        ))}

      {/* ─── RELATED PROJECTS ───────────────────────────────────────── */}
      <section id="related" className="border-t border-border">
        <div className="section-space-y mx-auto max-w-7xl px-6 md:px-10">
          <SectionHeading eyebrow="Continue" title="Related Projects" />
          {related.length > 0 ? (
            <div className="mt-8 grid gap-x-8 gap-y-12 md:grid-cols-2">
              {related.slice(0, 2).map((item) => (
                <Reveal key={item.slug}>
                  <Link href={`/projects/${item.slug}`} className="group block">
                    <div className="relative aspect-[3/2] overflow-hidden bg-sand">
                      <Image
                        src={item.image || '/placeholder.svg'}
                        alt={item.title}
                        fill
                        className="object-cover"
                        style={{ objectPosition: item.imagePosition }}
                        sizes="(min-width: 768px) 50vw, 100vw"
                      />
                    </div>
                    <div className="mt-5 border-t border-border pt-4">
                      <h3 className="font-serif text-2xl text-espresso">{item.title}</h3>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {item.subtitle || item.category}
                      </p>
                    </div>
                  </Link>
                </Reveal>
              ))}
            </div>
          ) : (
            <Reveal>
              <div className="mt-10 border border-border bg-ivory/70 px-8 py-12">
                <p className="max-w-lg font-serif text-2xl font-light leading-snug text-espresso text-balance md:text-3xl">
                  Further projects will appear here as they are published.
                </p>
                <Link
                  href="/projects"
                  className="mt-6 inline-flex text-xs uppercase tracking-[0.2em] text-bronze transition-colors hover:text-espresso"
                >
                  All projects &rarr;
                </Link>
              </div>
            </Reveal>
          )}
        </div>
      </section>

      {/* ─── CONTACT BUTTONS ────────────────────────────────────────── */}
      <section id="start" className="border-t border-border bg-ivory">
        <div className="section-space-y mx-auto max-w-7xl px-6 md:px-10">
          <Reveal>
            <p className="text-xs uppercase tracking-[0.3em] text-bronze">
              Start your project
            </p>
            <h2 className="mt-4 max-w-xl font-serif text-4xl font-light text-espresso text-balance md:text-5xl">
              Let&apos;s create a space worth experiencing.
            </h2>
          </Reveal>
          <Reveal delay={0.08}>
            <div className="mt-10 flex flex-wrap items-center gap-4">
              <Link
                href="/contact"
                className="inline-flex min-h-12 items-center justify-center bg-espresso px-8 py-3 text-xs uppercase tracking-[0.2em] text-ivory transition-colors hover:bg-bronze"
              >
                Start Your Project
              </Link>
              <a
                href={whatsapp.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-12 items-center justify-center bg-[#1FAF57] px-8 py-3 text-xs uppercase tracking-[0.2em] text-white transition-opacity hover:opacity-90"
              >
                Chat on WhatsApp
              </a>
              <a
                href={email.href}
                className="inline-flex min-h-12 items-center justify-center border border-espresso/30 px-8 py-3 text-xs uppercase tracking-[0.2em] text-espresso transition-colors hover:border-bronze hover:text-bronze"
              >
                {email.display}
              </a>
              <a
                href={phones[0].href}
                className="inline-flex min-h-12 items-center justify-center border border-espresso/30 px-8 py-3 text-xs uppercase tracking-[0.2em] text-espresso transition-colors hover:border-bronze hover:text-bronze"
              >
                {phones[0].display}
              </a>
            </div>
          </Reveal>
        </div>
      </section>
    </article>
  )
}

/* ─── HERO COMPONENT ──────────────────────────────────────────────── */
function Hero({
  title,
  videoSrc,
  posterSrc,
  fallbackImage,
  imagePosition,
}: {
  title: string
  videoSrc: string | null
  posterSrc: string
  fallbackImage: string
  imagePosition?: string
}) {
  return (
    <section className="relative w-full overflow-hidden bg-background pt-[calc(env(safe-area-inset-top,0px)+4.75rem)] sm:pt-[calc(env(safe-area-inset-top,0px)+5.25rem)] md:landscape:h-[100svh] md:landscape:min-h-[500px] md:landscape:pt-0">
      {/* ── Video loop — full width below navbar on mobile ── */}
      {videoSrc ? (
        <HeroVideo src={videoSrc} poster={posterSrc} />
      ) : (
        <div className="relative aspect-video w-full md:landscape:absolute md:landscape:inset-0 md:landscape:aspect-auto">
          <Image
            src={fallbackImage || '/placeholder.svg'}
            alt={title}
            fill
            priority
            className="object-cover"
            style={{ objectPosition: imagePosition }}
            sizes="100vw"
          />
        </div>
      )}
    </section>
  )
}
