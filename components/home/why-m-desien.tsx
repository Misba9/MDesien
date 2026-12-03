import Link from 'next/link'
import { Reveal } from '@/components/reveal'

const reasons = [
  {
    n: '01',
    title: 'Experience & Design Leadership',
    body: 'Led by Manisha, with over 15 years of experience in architecture and interior design, bringing a well-rounded understanding of residential, commercial and hospitality projects.',
  },
  {
    n: '02',
    title: 'From Concept to Completion',
    body: 'A seamless design journey, from initial concepts and detailed 3D visualisations to material selection, coordination, on-site execution and final handover.',
  },
  {
    n: '03',
    title: 'Thoughtful & Responsible Design',
    body: 'A commitment to functional planning, design detailing and safety, ensuring spaces are comfortable, practical and built to serve their purpose.',
  },
  {
    n: '04',
    title: 'Transparency & Project Management',
    body: 'Clear budgeting, careful resource planning and coordinated timelines, ensuring quality, accountability and attention to detail at every stage of execution.',
  },
]

export function WhyMDesien() {
  return (
    <section className="section-space-y border-t border-border bg-sand/20">
      <div className="mx-auto max-w-7xl px-6 md:px-10">
        <div className="mb-10 max-w-2xl md:mb-12">
          <Reveal>
            <p className="text-xs uppercase tracking-[0.3em] text-bronze">
              The M Desien Difference
            </p>
          </Reveal>
          <Reveal delay={0.05}>
            <h2 className="mt-4 font-serif text-3xl font-light text-espresso text-balance md:text-5xl">
              Why M Desien
            </h2>
          </Reveal>
          <Reveal delay={0.1}>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground md:text-base">
              A design approach that brings together experience, thoughtful planning and attention to detail — creating spaces that are as functional as they are inspiring.
            </p>
          </Reveal>
        </div>

        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {reasons.map((item, idx) => (
            <Reveal key={item.n} delay={idx * 0.08}>
              <div className="flex h-full flex-col border-t border-border bg-ivory/60 p-7 shadow-sm transition-all duration-300 hover:border-bronze hover:bg-ivory">
                <span className="font-serif text-lg text-bronze">{item.n}</span>
                <h3 className="mt-4 font-serif text-2xl text-espresso">
                  {item.title}
                </h3>
                <p className="mt-3 flex-1 text-sm leading-relaxed text-muted-foreground">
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
