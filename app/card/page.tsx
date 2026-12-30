import type { Metadata } from 'next'
import { ECard } from '@/components/card/e-card'

const title = 'M Desien | Digital Card'
const description =
  'Architecture & Interior Design Studio in Madhapur, Hyderabad. Save our contact, message us or visit the studio.'

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: '/card' },
  openGraph: {
    title,
    description,
    url: '/card',
    type: 'website',
    images: [{ url: '/card/share.png', width: 1200, height: 630 }],
  },
  twitter: {
    card: 'summary_large_image',
    title,
    description,
    images: ['/card/share.png'],
  },
}

export default function CardPage() {
  return <ECard />
}
