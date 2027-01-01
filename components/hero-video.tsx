'use client'

import { getImageProps } from 'next/image'
import { useEffect, useRef } from 'react'
import { preload } from 'react-dom'

/**
 * Looping hero film. The poster is the page's largest element, so it is
 * compressed and preloaded; the film itself (several MB) starts downloading
 * only once the page has loaded. The box is fixed at 16:9, the shape of every
 * film, so the page does not jump when the film replaces the poster.
 */
export function HeroVideo({ src, poster, label }: { src: string; poster: string; label?: string }) {
  const ref = useRef<HTMLVideoElement>(null)
  const posterUrl = getImageProps({ src: poster, alt: '', width: 960, height: 540 }).props.src
  preload(posterUrl, { as: 'image', fetchPriority: 'high' })

  useEffect(() => {
    const video = ref.current
    if (!video) return
    const play = () => {
      video.muted = true
      void video.play().catch(() => {})
    }
    if (document.readyState === 'complete') play()
    else window.addEventListener('load', play, { once: true })
    return () => window.removeEventListener('load', play)
  }, [src])

  return (
    <video
      ref={ref}
      src={src}
      poster={posterUrl}
      loop
      muted
      playsInline
      preload="none"
      className="block aspect-video h-auto w-full md:landscape:absolute md:landscape:inset-0 md:landscape:h-full md:landscape:w-full md:landscape:object-contain md:landscape:object-center"
      {...(label ? { 'aria-label': label } : { 'aria-hidden': true })}
    />
  )
}
