'use client'

import { X } from 'lucide-react'
import { motion } from 'framer-motion'
import type { TourConfig } from '@/lib/virtual-tour/types'
import { useTour } from '../engine/store'
import { IconButton, Label } from './controls'

type Props = { config: TourConfig; onStart: () => void; onExit: () => void; onRetry: () => void }

const cta = 'inline-flex min-h-12 items-center justify-center px-9 text-xs font-medium uppercase tracking-[0.2em] outline-none transition-colors duration-300 focus-visible:ring-1 focus-visible:ring-ivory focus-visible:ring-offset-2 focus-visible:ring-offset-espresso'

export function LoadingScreen({ config, onStart, onExit, onRetry }: Props) {
  const { phase, progress, stage, error, touch } = useTour()
  const percent = Math.round(progress * 100)
  return (
    <motion.div exit={{ opacity: 0 }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} className="absolute inset-0 z-30 overflow-y-auto bg-[#17110d] text-ivory">
      <div aria-hidden className="absolute inset-0 bg-cover bg-center opacity-45" style={{ backgroundImage: `url("${config.poster}")` }} />
      <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#17110d] via-[#17110d]/60 to-[#17110d]/30" />
      <div className="absolute right-3 top-3 z-10 sm:right-6 sm:top-4">
        <IconButton label="Exit walkthrough" onClick={onExit}><X className="size-5" strokeWidth={1.5} /></IconButton>
      </div>
      <div className="relative flex min-h-full flex-col justify-end px-6 pb-[max(2rem,env(safe-area-inset-bottom))] pt-20 sm:px-12 sm:pb-14 lg:px-20">
        <div className="max-w-2xl">
          {config.tagline && <Label className="text-ivory/75">{config.tagline}</Label>}
          <h1 className="mt-3 text-balance font-serif text-5xl font-light leading-none sm:text-7xl">{config.title}</h1>
          <p className="mt-5 max-w-lg text-sm leading-relaxed text-ivory/80 sm:text-base">{config.description}</p>

          <div className="mt-8 min-h-28" aria-live="polite">
            {phase === 'loading' && (
              <div className="max-w-md">
                <div role="progressbar" aria-label="Loading walkthrough" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="h-px w-full bg-ivory/25">
                  <div className="h-px origin-left bg-ivory transition-transform duration-300 ease-out" style={{ transform: `scaleX(${progress})` }} />
                </div>
                <p className="mt-3 flex justify-between text-xs text-ivory/70">
                  <span>{stage}</span>
                  <span className="tabular-nums">{percent}%</span>
                </p>
              </div>
            )}
            {phase === 'ready' && (
              <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
                <button type="button" autoFocus onClick={onStart} className={`${cta} bg-ivory text-espresso hover:bg-white`}>Start exploring</button>
                <p className="mt-4 text-xs text-ivory/70">
                  {touch ? 'Left stick to walk. Right stick, or drag anywhere, to look around.' : 'W A S D to walk, mouse to look, Esc to release the mouse.'}
                </p>
              </motion.div>
            )}
            {phase === 'error' && (
              <div role="alert">
                <p className="font-serif text-2xl font-light">The walkthrough could not start.</p>
                <p className="mt-2 max-w-md text-sm text-ivory/75">{error}. Check your connection and try again, or see the photographs on the project page.</p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <button type="button" onClick={onRetry} className={`${cta} bg-ivory text-espresso hover:bg-white`}>Try again</button>
                  <button type="button" onClick={onExit} className={`${cta} border border-ivory/40 hover:bg-ivory hover:text-espresso`}>Back to the page</button>
                </div>
              </div>
            )}
          </div>
          {config.disclaimer && <p className="mt-6 max-w-lg text-xs leading-relaxed text-ivory/60">{config.disclaimer}</p>}
        </div>
      </div>
    </motion.div>
  )
}
