import type { Metadata } from 'next'
import { withSearchText } from '@/lib/page-metadata'
import { notFound } from 'next/navigation'
import { TourLauncher } from '@/components/virtual-tour/tour-launcher'
import { getTourForSlug, tourSlugs } from '@/lib/virtual-tour/registry'

type Props = { params: Promise<{ slug: string }> }

export function generateStaticParams() {
  return tourSlugs.map((slug) => ({ slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const tour = getTourForSlug(slug)
  if (!tour) return { title: 'Walkthrough not found' }
  const title = `${tour.title}: 3D Virtual Tour`
  return withSearchText(`/projects/${tour.id}/virtual-tour`, {
    title,
    description: tour.description,
    alternates: { canonical: `/projects/${tour.id}/virtual-tour` },
    openGraph: { title: `${title} | M Desien`, description: tour.description, url: `/projects/${tour.id}/virtual-tour`, type: 'website', images: [tour.poster] },
    twitter: { card: 'summary_large_image', title: `${title} | M Desien`, description: tour.description, images: [tour.poster] },
  })
}

export default async function VirtualTourPage({ params }: Props) {
  const { slug } = await params
  const tour = getTourForSlug(slug)
  if (!tour) notFound()

  return (
    <article>
      <TourLauncher config={tour} />
    </article>
  )
}
