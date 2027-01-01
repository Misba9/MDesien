'use client'

import Script from 'next/script'
import { useEffect } from 'react'
import { track } from '@/lib/analytics'

// Each is optional. With neither set, no Google script is loaded.
const ids = [process.env.NEXT_PUBLIC_GA_ID, process.env.NEXT_PUBLIC_GOOGLE_ADS_ID].filter(Boolean) as string[]

/** Loads gtag.js once and reports clicks on phone, WhatsApp, email and directions links anywhere on the site. */
export function GoogleAnalytics() {
  useEffect(() => {
    if (!ids.length) return
    const onClick = (event: MouseEvent) => {
      const href = (event.target as Element | null)?.closest?.('a')?.href
      if (!href) return
      if (href.startsWith('tel:')) track('phone_click')
      else if (href.startsWith('https://wa.me/')) track('whatsapp_click')
      else if (href.startsWith('mailto:')) track('email_click')
      else if (href.startsWith('https://www.google.com/maps/')) track('directions_click')
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [])

  if (!ids.length) return null
  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${ids[0]}`} strategy="afterInteractive" />
      <Script id="gtag-init" strategy="afterInteractive">
        {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());${ids
          .map((id) => `gtag('config',${JSON.stringify(id)});`)
          .join('')}`}
      </Script>
    </>
  )
}
