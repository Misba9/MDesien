import Image from 'next/image'
import Link from 'next/link'
import { Reveal } from '@/components/reveal'
import type { TourConfig } from '@/lib/virtual-tour/types'

/** Virtual Tour invitation shown on a project page. Adds no 3D code to that page. */
export function TourLink({ slug, config }: { slug: string; config: TourConfig }) {
  const demo = config.kind === 'demo'
  return (
    <section id="virtual-tour" className="border-t border-border bg-white/40">
      <div className="section-space-y mx-auto grid max-w-7xl items-center gap-8 px-6 md:grid-cols-12 md:gap-10 md:px-10">
        <Reveal className="md:col-span-7">
          <Link href={`/projects/${slug}/virtual-tour`} className="group relative block aspect-[16/10] overflow-hidden bg-sand" tabIndex={-1} aria-hidden>
            <Image src={config.poster} alt="" fill sizes="(min-width: 768px) 55vw, 100vw" className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.02]" />
          </Link>
        </Reveal>
        <Reveal className="md:col-span-5" delay={0.05}>
          <h2 className="font-serif text-3xl font-light text-espresso text-balance md:text-4xl">
            {demo ? 'Walk through a home in this style' : 'Walk through this home'}
          </h2>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">
            {demo
              ? `${config.title} is a concept apartment in the same walnut, marble and brass palette. Move from room to room, change finishes, and see it by day and in the evening.`
              : 'Move from room to room at your own pace, change finishes, and see the space in different light.'}
          </p>
          <Link href={`/projects/${slug}/virtual-tour`} className="mt-7 inline-flex min-h-12 items-center justify-center bg-espresso px-8 py-3 text-xs uppercase tracking-[0.2em] text-ivory transition-colors hover:bg-bronze">
            Virtual Tour
          </Link>
          {demo && <p className="mt-4 text-xs leading-relaxed text-muted-foreground">Computer-generated concept, not a model of this residence.</p>}
        </Reveal>
      </div>
    </section>
  )
}
