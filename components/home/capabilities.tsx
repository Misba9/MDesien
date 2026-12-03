import Image from 'next/image'
import Link from 'next/link'
import { Reveal } from '@/components/reveal'
import { services } from '@/lib/services'

export function Capabilities() {
  return (
    <section className="mx-auto max-w-7xl px-6 section-space-y md:px-10">
      <Reveal>
        <p className="mb-4 text-xs uppercase tracking-[0.3em] text-bronze">
          Services
        </p>
        <h2 className="mb-10 max-w-3xl font-serif text-4xl font-light text-espresso text-balance md:mb-12 md:text-5xl">
          Architecture, Interiors and Project Management.
        </h2>
      </Reveal>

      <div className="grid gap-x-10 gap-y-12 md:grid-cols-3">
        {services.map((s, i) => (
          <Reveal key={s.n} delay={i * 0.1}>
            <Link href={`/services/${s.slug}`} className="group block">
              <div className="relative mb-5 aspect-[16/10] overflow-hidden bg-sand">
                <Image
                  src={s.image}
                  alt=""
                  fill
                  className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  sizes="(min-width: 768px) 28vw, 100vw"
                />
              </div>
              <div className="border-t border-border pt-5">
                <span className="font-serif text-lg text-bronze">{s.n}</span>
                <h3 className="mt-3 text-lg text-espresso transition-colors group-hover:text-bronze">
                  {s.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {s.summary}
                </p>
              </div>
            </Link>
          </Reveal>
        ))}
      </div>
    </section>
  )
}
