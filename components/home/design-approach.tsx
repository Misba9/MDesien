import Link from 'next/link'
import { Reveal } from '@/components/reveal'

const principles = [
  {
    n: '01',
    title: 'Context & Climate',
    body: "Understanding the site's surroundings, climate and natural conditions to create responsive spaces that maximise daylight, encourage natural ventilation and make thoughtful use of materials.",
  },
  {
    n: '02',
    title: 'Function Before Form',
    body: 'Every plan begins with how a space is experienced and used, ensuring intuitive layouts, seamless circulation, comfort and purpose.',
  },
  {
    n: '03',
    title: 'Material Integrity',
    body: 'An honest approach to materials such as stone, wood, metal and textiles, chosen for their character, quality and ability to age gracefully beyond changing trends.',
  },
]

export function DesignApproach() {
  return (
    <section className="section-space-y border-t border-border bg-ivory">
      <div className="mx-auto max-w-7xl px-6 md:px-10">
        <div className="mb-10 flex flex-col md:mb-12 md:flex-row md:items-end md:justify-between">
          <div>
            <Reveal>
              <p className="text-xs uppercase tracking-[0.3em] text-bronze">
                Methodology
              </p>
            </Reveal>
            <Reveal delay={0.05}>
              <h2 className="mt-3 font-serif text-3xl font-light text-espresso text-balance md:text-5xl">
                Our Design Approach
              </h2>
            </Reveal>
          </div>
          <Reveal delay={0.1}>
            <Link
              href="/about"
              className="mt-4 inline-flex text-xs uppercase tracking-[0.2em] text-foreground/70 transition-colors hover:text-bronze md:mt-0"
            >
              Our Philosophy &rarr;
            </Link>
          </Reveal>
        </div>

        <div className="grid gap-8 md:grid-cols-3">
          {principles.map((item, idx) => (
            <Reveal key={item.n} delay={idx * 0.1}>
              <div className="border-t border-border pt-8">
                <span className="font-serif text-lg text-bronze">{item.n}</span>
                <h3 className="mt-3 font-serif text-2xl text-espresso">
                  {item.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  {item.body}
                </p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
