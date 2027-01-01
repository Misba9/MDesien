import type { Metadata } from 'next'
import { withSearchText } from '@/lib/page-metadata'
import Image from 'next/image'
import Link from 'next/link'
import { posts } from '@/lib/journal'
import { PageIntro } from '@/components/page-intro'
import { Reveal } from '@/components/reveal'
import { JsonLd } from '@/components/json-ld'
import { breadcrumbSchema } from '@/lib/schema'
import { brand, siteUrl } from '@/lib/site'

export const metadata: Metadata = withSearchText('/blog', {
  title: 'Blog',
  description:
    'Ideas and reflections from M Desien on interior design, architecture and creating meaningful spaces.',
  alternates: { canonical: '/blog' },
  openGraph: {
    title: 'Blog | M Desien',
    description:
      'Ideas and reflections from M Desien on interior design, architecture and creating meaningful spaces.',
    url: `${siteUrl}/blog`,
    siteName: brand.name,
    images: ['/blogs-img/blog-1.png'],
    type: 'website',
  },
})

function formatDate(date: string) {
  return new Date(date).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

export default function BlogPage() {
  return (
    <>
      <JsonLd nodes={[breadcrumbSchema(['Blog', '/blog'])]} />
      <PageIntro
        eyebrow="Journal &amp; Perspectives"
        title="Studio Blog"
        description="Ideas and reflections from M Desien on creating spaces that feel personal, purposeful and enduring."
      />

      <section className="mx-auto max-w-7xl px-6 section-space-bottom md:px-10">
        <div className="grid gap-8 md:grid-cols-2">
          {posts.map((post) => (
            <Reveal key={post.slug}>
              <Link
                href={`/blog/${post.slug}`}
                className="group flex h-full flex-col border border-border bg-ivory p-6 transition-all hover:border-bronze hover:shadow-md md:p-8"
              >
                <div className="relative aspect-[16/10] overflow-hidden bg-sand">
                  <Image
                    src={post.image}
                    alt={post.title}
                    fill
                    className="object-contain"
                    sizes="(min-width: 768px) 50vw, 100vw"
                  />
                </div>
                <p className="mt-6 text-xs uppercase tracking-[0.2em] text-bronze">
                  {post.category} — {formatDate(post.date)}
                </p>
                <h2 className="mt-3 font-serif text-2xl leading-snug text-espresso group-hover:text-bronze transition-colors">
                  {post.title}
                </h2>
                <p className="mt-3 flex-1 text-sm leading-relaxed text-muted-foreground">
                  {post.excerpt}
                </p>
                <span className="mt-6 border-t border-border/80 pt-4 text-xs uppercase tracking-[0.18em] text-foreground/80 group-hover:text-bronze transition-colors">
                  Read More &rarr;
                </span>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>
    </>
  )
}
