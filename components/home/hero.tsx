'use client'

import Image from 'next/image'
import { motion, useReducedMotion } from 'framer-motion'
import { HeroVideo } from '@/components/hero-video'

type HeroProps = {
  videoSrc: string
  poster: string
  posterAlt?: string
}

function HeroMedia({
  reduceMotion,
  videoSrc,
  poster,
  posterAlt = 'Architectural space walkthrough',
}: {
  reduceMotion: boolean | null
} & HeroProps) {
  if (reduceMotion) {
    return (
      <Image
        src={poster}
        alt={posterAlt}
        width={1920}
        height={1080}
        priority
        className="block h-auto w-full md:landscape:absolute md:landscape:inset-0 md:landscape:h-full md:landscape:w-full md:landscape:object-contain md:landscape:object-center"
        sizes="100vw"
      />
    )
  }

  return <HeroVideo src={videoSrc} poster={poster} label={posterAlt} />
}

export function Hero({ videoSrc, poster, posterAlt }: HeroProps) {
  const reduceMotion = useReducedMotion()

  return (
    <section
      className="relative w-full overflow-hidden bg-background pt-[calc(env(safe-area-inset-top,0px)+4.75rem)] sm:pt-[calc(env(safe-area-inset-top,0px)+5.25rem)] md:landscape:h-[100svh] md:landscape:min-h-[500px] md:landscape:pt-0"
    >
      <div className="relative w-full md:landscape:absolute md:landscape:inset-0">
        <HeroMedia
          reduceMotion={reduceMotion}
          videoSrc={videoSrc}
          poster={poster}
          posterAlt={posterAlt}
        />
      </div>

      {/* Minimal scroll cue */}
      <motion.div
        initial={reduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{
          delay: reduceMotion ? 0 : 0.8,
          duration: reduceMotion ? 0 : 0.9,
        }}
        className="pointer-events-none absolute bottom-6 right-6 hidden items-center gap-3 bg-background/90 px-3 py-2 md:landscape:flex md:right-10"
        aria-hidden
      >
        <span className="text-xs uppercase tracking-[0.2em] text-espresso">
          Scroll
        </span>
        <span className="h-8 w-px bg-espresso/40" />
      </motion.div>
    </section>
  )
}
