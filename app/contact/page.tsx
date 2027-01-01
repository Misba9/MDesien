import type { Metadata } from 'next'
import { withSearchText } from '@/lib/page-metadata'
import Link from 'next/link'
import { PageIntro } from '@/components/page-intro'
import { Reveal } from '@/components/reveal'
import { ContactForm } from '@/components/contact/contact-form'
import { SocialLinks } from '@/components/social-links'
import { JsonLd } from '@/components/json-ld'
import { breadcrumbSchema } from '@/lib/schema'
import { brand, email, phones, siteUrl, socialEmail, whatsapp } from '@/lib/site'

export const metadata: Metadata = withSearchText('/contact', {
  title: 'Contact',
  description:
    'Start a project with M Desien in Madhapur, Hyderabad. Email info@mdesien.com or call +91 9811769424.',
  alternates: { canonical: '/contact' },
  openGraph: {
    title: 'Contact | M Desien',
    description:
      'Start a project with M Desien in Madhapur, Hyderabad. Email info@mdesien.com or call +91 9811769424.',
    url: `${siteUrl}/contact`,
    siteName: brand.name,
    images: ['/images/hero-home.png'],
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Contact | M Desien',
    description:
      'Start a project with M Desien in Madhapur, Hyderabad. Email info@mdesien.com or call +91 9811769424.',
    images: ['/images/hero-home.png'],
  },
})

export default function ContactPage() {
  return (
    <>
      <JsonLd nodes={[breadcrumbSchema(['Contact', '/contact'])]} />
      <PageIntro
        eyebrow="Contact"
        title="Start a conversation."
        description="Tell us about your site, your brief and how you hope to live or work."
      />

      <section className="mx-auto max-w-7xl px-6 section-space-bottom md:px-10">
        <div className="grid min-w-0 gap-10 md:grid-cols-12 md:gap-x-12">
          <div className="min-w-0 md:col-span-7">
            <ContactForm />
          </div>

          <aside className="md:col-span-4 md:col-start-9">
            <Reveal>
              <div className="border-t border-border pt-6">
                <h2 className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                  Enquiries
                </h2>
                <a
                  href={email.href}
                  className="mt-3 block font-serif text-2xl text-espresso transition-colors hover:text-bronze"
                >
                  {email.display}
                </a>
                <a
                  href={socialEmail.href}
                  className="mt-2 block break-words font-serif text-xl text-espresso transition-colors hover:text-bronze"
                >
                  {socialEmail.display}
                </a>
                <a
                  href={phones[0].href}
                  className="mt-3 block text-sm text-espresso"
                >
                  {phones[0].display}
                </a>
                <div className="mt-6 flex flex-col gap-2.5">
                  <a
                    href={whatsapp.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center justify-center bg-[#1FAF57] px-5 text-xs font-medium uppercase tracking-[0.2em] text-white transition-transform hover:-translate-y-px active:scale-[0.98] outline-none focus-visible:ring-1 focus-visible:ring-[#1FAF57] focus-visible:ring-offset-2 focus-visible:ring-offset-ivory"
                  >
                    Chat on WhatsApp
                  </a>
                  <a
                    href={phones[0].href}
                    className="inline-flex min-h-11 items-center justify-center border border-espresso/30 px-5 text-xs font-medium uppercase tracking-[0.2em] text-espresso transition-colors hover:border-bronze hover:text-bronze active:scale-[0.98] outline-none focus-visible:ring-1 focus-visible:ring-bronze focus-visible:ring-offset-2 focus-visible:ring-offset-ivory"
                  >
                    Call now
                  </a>
                  <Link
                    href="/card"
                    className="inline-flex min-h-11 items-center justify-center border border-espresso/30 px-5 text-center text-xs font-medium uppercase tracking-[0.2em] text-espresso transition-colors hover:border-bronze hover:text-bronze active:scale-[0.98] outline-none focus-visible:ring-1 focus-visible:ring-bronze focus-visible:ring-offset-2 focus-visible:ring-offset-ivory"
                  >
                    Save our digital card
                  </Link>
                </div>
              </div>
            </Reveal>

            <Reveal delay={0.06}>
              <div className="mt-8 border-t border-border pt-6">
                <h2 className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                  Social
                </h2>
                <SocialLinks labelled className="mt-2" />
              </div>
            </Reveal>
          </aside>
        </div>
      </section>
    </>
  )
}
