import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Reveal } from '@/components/reveal'
import { TourLauncher } from '@/components/virtual-tour/tour-launcher'
import { getProject } from '@/lib/projects'
import { getTourForSlug, tourSlugs } from '@/lib/virtual-tour/registry'
import { roomDimensions } from '@/lib/virtual-tour/types'

type Props = { params: Promise<{ slug: string }> }

export function generateStaticParams() {
  return tourSlugs.map((slug) => ({ slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const tour = getTourForSlug(slug)
  if (!tour) return { title: 'Walkthrough not found' }
  const title = `${tour.title}: 3D Virtual Tour`
  return {
    title,
    description: tour.description,
    alternates: { canonical: `/projects/${tour.id}/virtual-tour` },
    openGraph: { title: `${title} | M Desien`, description: tour.description, url: `/projects/${tour.id}/virtual-tour`, type: 'website', images: [tour.poster] },
    twitter: { card: 'summary_large_image', title: `${title} | M Desien`, description: tour.description, images: [tour.poster] },
  }
}

export default async function VirtualTourPage({ params }: Props) {
  const { slug } = await params
  const tour = getTourForSlug(slug)
  if (!tour) notFound()
  const project = getProject(slug)
  const rooms = tour.rooms.filter((r) => !r.hidden)

  return (
    <article>
      <TourLauncher config={tour} />

      <section className="section-space-y mx-auto max-w-7xl px-6 md:px-10">
        <div className="grid gap-12 md:grid-cols-12">
          <div className="md:col-span-7">
            <h2 className="font-serif text-3xl font-light text-espresso md:text-4xl">Rooms and sizes</h2>
            <div className="mt-8 overflow-x-auto">
              <table className="w-full border-t border-border text-left">
                <thead className="sr-only">
                  <tr><th>Room</th><th>Size in metres</th><th>Area</th></tr>
                </thead>
                <tbody>
                  {rooms.map((r) => {
                    const d = roomDimensions(r)
                    return (
                      <tr key={r.id} className="border-b border-border">
                        <th scope="row" className="py-3.5 pr-3 font-serif text-lg font-normal sm:pr-4 sm:text-xl text-espresso">{r.label}</th>
                        <td className="whitespace-nowrap py-3.5 pr-3 text-right text-sm sm:pr-4 tabular-nums text-muted-foreground">{d.metric}</td>
                        <td className="whitespace-nowrap py-3.5 text-right text-sm tabular-nums text-muted-foreground">{d.areaSqft} sq ft</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
          <div className="md:col-span-4 md:col-start-9">
            <h2 className="font-serif text-3xl font-light text-espresso md:text-4xl">About this home</h2>
            <dl className="mt-8 border-t border-border">
              {tour.metadata.map((m) => (
                <div key={m.label} className="border-b border-border py-3.5">
                  <dt className="text-sm text-muted-foreground">{m.label}</dt>
                  <dd className="mt-0.5 text-espresso">{m.value}</dd>
                </div>
              ))}
            </dl>
            <h3 className="mt-10 font-serif text-2xl font-light text-espresso">Moving around</h3>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              On a computer, walk with W A S D and look with the mouse. On a phone, use the left stick to walk and drag to look. The floor plan takes you straight to any room.
            </p>
          </div>
        </div>
      </section>

      {tour.gallery && tour.gallery.length > 0 && (
        <section id="tour-gallery" className="border-t border-border bg-white/40">
          <div className="section-space-y mx-auto max-w-7xl px-6 md:px-10">
            <h2 className="font-serif text-3xl font-light text-espresso md:text-4xl">
              {tour.kind === 'demo' ? 'Our work in this palette' : 'Gallery'}
            </h2>
            {tour.kind === 'demo' && (
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">
                Images from the{' '}
                <Link href="/projects/aparna-serene-park-residence" className="link-editorial text-bronze">Aparna Serene Park Residence</Link>, which informed the materials in this concept.
              </p>
            )}
            <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
              {tour.gallery.map((g, i) => (
                <Reveal key={g.src} className={i < 2 ? 'lg:col-span-3' : 'lg:col-span-2'}>
                  <div className="relative aspect-[16/10] overflow-hidden bg-sand">
                    <Image src={g.src} alt={g.alt} fill sizes="(min-width: 1024px) 50vw, (min-width: 640px) 50vw, 100vw" className="object-cover" />
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="border-t border-border">
        <div className="section-space-y mx-auto flex max-w-7xl flex-wrap items-end justify-between gap-8 px-6 md:px-10">
          <h2 className="max-w-xl text-balance font-serif text-4xl font-light text-espresso md:text-5xl">See your own home this way before it is built.</h2>
          <div className="flex flex-wrap gap-4">
            <Link href="/contact" className="inline-flex min-h-12 items-center justify-center bg-espresso px-8 py-3 text-xs uppercase tracking-[0.2em] text-ivory transition-colors hover:bg-bronze">Start Your Project</Link>
            <Link href={project ? `/projects/${project.slug}` : '/projects'} className="inline-flex min-h-12 items-center justify-center border border-espresso/30 px-8 py-3 text-xs uppercase tracking-[0.2em] text-espresso transition-colors hover:border-bronze hover:text-bronze">
              {project ? 'Back to the Project' : 'All Projects'}
            </Link>
          </div>
        </div>
      </section>
    </article>
  )
}
