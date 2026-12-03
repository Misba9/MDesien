import { Reveal } from '@/components/reveal'

type PageIntroProps = {
  eyebrow: string
  title: string
  description?: string
}

export function PageIntro({ eyebrow, title, description }: PageIntroProps) {
  return (
    <section className="mx-auto max-w-7xl px-6 pb-10 pt-24 md:px-10 md:pb-14 md:pt-32">
      <Reveal>
        <p className="mb-4 text-xs uppercase tracking-[0.3em] text-bronze">
          {eyebrow}
        </p>
      </Reveal>
      <Reveal delay={0.05}>
        <h1 className="max-w-4xl font-serif text-[clamp(2.5rem,10vw,3rem)] font-light leading-[1] text-espresso text-balance md:text-7xl">
          {title}
        </h1>
      </Reveal>
      {description && (
        <Reveal delay={0.1}>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-muted-foreground">
            {description}
          </p>
        </Reveal>
      )}
    </section>
  )
}
