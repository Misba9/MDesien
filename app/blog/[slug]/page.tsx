import type { Metadata } from 'next'
import { withSearchText } from '@/lib/page-metadata'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { JsonLd } from '@/components/json-ld'
import { getPost, posts } from '@/lib/journal'
import { breadcrumbSchema, postSchema } from '@/lib/schema'

export function generateStaticParams() {
  return posts.map((post) => ({ slug: post.slug }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const post = getPost(slug)
  if (!post) return { title: 'Not found' }

  return withSearchText(`/blog/${post.slug}`, {
    title: post.title,
    description: post.excerpt,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: {
      title: post.title,
      description: post.excerpt,
      images: [post.image],
      type: 'article',
    },
  })
}

function formatDate(date: string) {
  return new Date(date).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

export default async function ArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const post = getPost(slug)
  if (!post) notFound()

  return (
    <article className="overflow-hidden">
      <JsonLd
        nodes={[postSchema(post), breadcrumbSchema(['Blog', '/blog'], [post.title, `/blog/${post.slug}`])]}
      />
      <header className="mx-auto max-w-4xl px-6 pb-10 pt-24 text-center md:px-10 md:pb-14 md:pt-32">
        <p className="text-[0.68rem] font-sans uppercase tracking-[0.32em] text-bronze">
          {post.category} — {formatDate(post.date)}
        </p>
        <h1 className="mt-5 font-serif text-5xl font-light leading-[0.95] text-espresso text-balance sm:text-6xl md:text-8xl">
          {post.title}
        </h1>
        <p className="mx-auto mt-6 max-w-2xl font-sans text-lg font-medium leading-relaxed text-espresso/80 md:text-xl">
          {post.excerpt}
        </p>
      </header>

      <section className="mx-auto max-w-6xl px-6 md:px-10">
        <div className="overflow-hidden">
          <Image
            src={post.image}
            alt={post.title}
            width={post.imageSize.width}
            height={post.imageSize.height}
            priority
            className="h-auto w-full object-contain"
            sizes="(min-width: 1280px) 1152px, 100vw"
          />
        </div>
      </section>

      <section className="mx-auto max-w-2xl px-6 pb-16 pt-10 md:px-10 md:pb-20 md:pt-14">
        <div className="mb-8 h-px w-16 bg-bronze/60" />
        <div className="font-sans text-[1.08rem] leading-[1.9] text-foreground/85 md:text-lg">
          {post.body.map((paragraph, index) => {
            const gallery = post.gallery?.filter(
              (image) => image.afterParagraph === index,
            )

            return (
              <div key={paragraph}>
                <p
                  className={`mb-8 ${
                    index === 0
                      ? 'first-letter:float-left first-letter:mr-2 first-letter:font-serif first-letter:text-6xl first-letter:leading-[0.8] first-letter:text-bronze'
                      : ''
                  }${
                    index === post.body.length - 1
                      ? ' font-semibold italic text-espresso'
                      : ''
                  }`}
                >
                  {paragraph}
                </p>
                {gallery?.map((image) => (
                  <div
                    key={image.src}
                    className="my-10 -mx-6 md:-mx-6 lg:-mx-24"
                  >
                    <Image
                      src={image.src}
                      alt={post.title}
                      width={image.width}
                      height={image.height}
                      className="h-auto w-full object-contain"
                      sizes="(min-width: 768px) 768px, 100vw"
                    />
                  </div>
                ))}
              </div>
            )
          })}
        </div>

        <div className="mt-8 border-t border-border pt-6">
          <p className="mb-4 text-xs uppercase tracking-[0.2em] text-bronze">
            Keywords
          </p>
          <div className="flex flex-wrap gap-2">
            {post.keywords.map((keyword) => (
              <span
                key={keyword}
                className="border border-border px-3 py-2 text-xs text-foreground/75"
              >
                {keyword}
              </span>
            ))}
          </div>
        </div>

        <Link
          href="/blog"
          className="mt-8 inline-flex text-xs uppercase tracking-[0.2em] text-bronze hover:underline"
        >
          &larr; Back to all articles
        </Link>
      </section>
    </article>
  )
}
