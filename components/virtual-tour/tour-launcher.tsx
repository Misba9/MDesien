'use client'

import dynamic from 'next/dynamic'
import Image from 'next/image'
import { useCallback, useEffect, useState } from 'react'
import type { TourConfig } from '@/lib/virtual-tour/types'

// three.js and the viewer are only downloaded after the visitor asks for them.
const TourViewer = dynamic(() => import('./viewer'), {
  ssr: false,
  loading: () => <div className="fixed inset-0 z-[200] bg-[#17110d]" />,
})

function supportsWebGL() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    if (!gl) return false
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return true
  } catch {
    return false
  }
}

export function TourLauncher({ config }: { config: TourConfig }) {
  const [open, setOpen] = useState(false)
  const [supported, setSupported] = useState(true)
  useEffect(() => setSupported(supportsWebGL()), [])
  const close = useCallback(() => setOpen(false), [])

  return (
    <section aria-label="Start the walkthrough" className="relative flex min-h-[82svh] items-end overflow-hidden bg-espresso text-ivory md:min-h-[92svh]">
      <Image src={config.poster} alt={`${config.title}, interior view`} fill priority sizes="100vw" className="object-cover" />
      <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-espresso/90 via-espresso/25 to-espresso/15" />
      <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-espresso/80 via-espresso/40 to-transparent" />
      <div className="relative mx-auto w-full max-w-7xl px-6 pb-14 pt-32 md:px-10 md:pb-20">
        {config.tagline && <p className="text-xs uppercase tracking-[0.3em] text-ivory/85">{config.tagline}</p>}
        <h1 className="mt-4 max-w-4xl text-balance font-serif text-[clamp(2.75rem,10vw,3.25rem)] font-light leading-none md:text-7xl">{config.title}</h1>
        <p className="mt-5 max-w-xl text-base leading-relaxed text-ivory/85">{config.description}</p>
        {supported ? (
          <button type="button" onClick={() => setOpen(true)} className="hero-cta hero-cta-primary mt-8 max-w-xs">
            Enter the walkthrough
          </button>
        ) : (
          <div className="mt-8 max-w-xl border-t border-ivory/30 pt-5" role="status">
            <p className="text-sm leading-relaxed">This browser cannot show 3D graphics, so the walkthrough is not available here. The photographs below show the same style of work.</p>
            <a href="#tour-gallery" className="hero-cta hero-cta-secondary mt-5 max-w-xs">View the gallery</a>
          </div>
        )}
        {config.disclaimer && <p className="mt-6 max-w-xl text-xs leading-relaxed text-ivory/75">{config.disclaimer}</p>}
      </div>
      {open && <TourViewer config={config} onExit={close} />}
    </section>
  )
}
