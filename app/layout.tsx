import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Inter, Cormorant_Garamond } from 'next/font/google'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { ContactFloat } from '@/components/contact-float'
import { Cursor } from '@/components/cursor'
import { GoogleAnalytics } from '@/components/google-analytics'
import { JsonLd } from '@/components/json-ld'
import { siteSchema } from '@/lib/schema'
import { brand, siteUrl } from '@/lib/site'
import './globals.css'

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
})

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600'],
  variable: '--font-cormorant',
  display: 'swap',
})

const ogImage = '/images/hero-home.png'

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'M Desien | Architecture & Interior Design Studio in Hyderabad',
    template: '%s | M Desien',
  },
  description:
    'M Desien is an Architecture and Interior Design Studio in Madhapur, Hyderabad, led by Manisha. Residential, corporate and hospitality projects.',
  keywords: [
    'M Desien',
    'Architecture Firms in Hyderabad',
    'Interior Designers in Hyderabad',
    'interior design studio Hyderabad',
    'architecture studio Madhapur',
    'residential architecture Hyderabad',
  ],
  authors: [{ name: brand.name }],
  alternates: { canonical: '/' },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
  openGraph: {
    title: 'M Desien | Architecture & Interior Design Studio in Hyderabad',
    description:
      'Architecture and interior design shaped around people, purpose and possibility. Studio in Madhapur, Hyderabad.',
    type: 'website',
    url: siteUrl,
    siteName: brand.name,
    images: [ogImage],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'M Desien | Architecture & Interior Design Studio in Hyderabad',
    description:
      'Architecture and interior design shaped around people, purpose and possibility. Studio in Madhapur, Hyderabad.',
    images: [ogImage],
  },
  generator: 'v0.app',
  // Search Console "HTML tag" method. Not needed when the domain is verified by DNS.
  verification: { google: process.env.GOOGLE_SITE_VERIFICATION },
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#f2ede4',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`bg-background ${inter.variable} ${cormorant.variable}`}
    >
      <body className="antialiased">
        <JsonLd nodes={siteSchema} />
        {/* Scroll reveals start hidden; show everything when JavaScript is off. */}
        <noscript>
          <style>{'[style*="opacity:0"]{opacity:1!important;transform:none!important}'}</style>
        </noscript>
        <Cursor />
        <SiteHeader />
        <main id="main-content">{children}</main>
        <SiteFooter />
        <ContactFloat />
        <GoogleAnalytics />
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}

