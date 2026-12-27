'use client'

import dynamic from 'next/dynamic'
import Image from 'next/image'
import { useCallback, useState } from 'react'
import { Reveal } from '@/components/reveal'
import type { TourConfig } from '@/lib/virtual-tour/types'

const TourViewer = dynamic(() => import('./viewer'), {
  ssr: false,
  loading: () => <div className="fixed inset-0 z-[200] bg-[#17110d]" />,
})

/** Virtual Tour invitation shown on a project page. Launches the 3D walkthrough directly on click. */
export function TourLink({ slug: _slug, config }: { slug: string; config: TourConfig }) {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  const demo = config.kind === 'demo'
  return (
    <section id="virtual-tour" className="border-t border-border bg-white/40">
      <div className="section-space-y mx-auto grid max-w-7xl items-center gap-8 px-6 md:grid-cols-12 md:gap-10 md:px-10">
        <Reveal className="md:col-span-7">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="group relative block w-full aspect-[16/10] overflow-hidden bg-sand text-left"
            tabIndex={-1}
            aria-hidden
          >
            <Image src={config.poster} alt="" fill sizes="(min-width: 768px) 55vw, 100vw" className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.02]" />
          </button>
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
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="mt-7 inline-flex min-h-12 items-center justify-center bg-espresso px-8 py-3 text-xs uppercase tracking-[0.2em] text-ivory transition-colors hover:bg-bronze"
          >
            Virtual Tour
          </button>
          {demo && <p className="mt-4 text-xs leading-relaxed text-muted-foreground">Computer-generated concept, not a model of this residence.</p>}
        </Reveal>
      </div>
      {open && <TourViewer config={config} onExit={close} />}
    </section>
  )
}
