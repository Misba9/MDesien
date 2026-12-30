'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import {
  Globe,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  QrCode,
  Share2,
  UserPlus,
} from 'lucide-react'
import { SocialLinks } from '@/components/social-links'
import {
  brand,
  email,
  phones,
  siteUrl,
  socialLinks,
  studioAddress,
  whatsapp,
} from '@/lib/site'
import './e-card.css'

const directionsHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
  studioAddress.singleLine,
)}`

const siteHost = new URL(siteUrl).host.replace(/^(www\.)?/, 'www.')

/** "+91 9811769424" → "+91 98117 69424", as set on the printed card. */
const phoneDisplay = phones[0].display.replace(/(\d{5})(\d{5})$/, '$1 $2')

const work = [
  { slug: 'aparna-synergy-park-residence', title: 'Aparna Synergy', image: '/card/synergy.webp' },
  { slug: 'sumit-residence', title: 'Residence for Sumit', image: '/card/sumit.webp' },
  { slug: 'hill-house-pinjore', title: 'Hill House Pinjore', image: '/card/hill.webp' },
  { slug: 'hospitality-interiors', title: 'Hospitality Interiors', image: '/card/hospitality.webp' },
]

const details = [
  { icon: Phone, label: 'Call', text: phoneDisplay, href: phones[0].href },
  { icon: Mail, label: 'Email', text: email.display, href: email.href },
  { icon: Globe, label: 'Website', text: siteHost, href: '/' },
  {
    icon: MapPin,
    label: 'Get directions',
    text: studioAddress.singleLine,
    href: directionsHref,
    external: true,
  },
]

/**
 * The printed business card as a pair of doors. The paper face and the stone
 * strip part along the bronze rule to reveal the logo and contact details.
 */
export function ECard() {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const inside = useRef<HTMLDivElement>(null)
  const cover = useRef<HTMLButtonElement>(null)
  const qr = useRef<HTMLDialogElement>(null)
  const wasOpen = useRef(false)

  useEffect(() => {
    if (open) {
      inside.current?.focus({ preventScroll: true })
    } else if (wasOpen.current) {
      inside.current?.scrollTo({ top: 0 })
      cover.current?.focus({ preventScroll: true })
    }
    wasOpen.current = open
  }, [open])

  async function share() {
    const url = `${window.location.origin}/card`
    if (navigator.share) {
      try {
        await navigator.share({ title: brand.name, text: brand.tagline, url })
        return
      } catch (error) {
        if ((error as DOMException).name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2400)
    } catch {
      window.prompt('Copy this link', url)
    }
  }

  return (
    <div className="ecard" data-open={open}>
      <noscript>
        <style>{'.ecard-cover{display:none!important}'}</style>
      </noscript>

      <div className="ecard-shell">
        <div
          ref={inside}
          className="ecard-inside"
          tabIndex={-1}
          inert={!open}
          aria-label={`${brand.name} contact card`}
          role="region"
        >
          <div className="ecard-panel">
            <div className="ecard-brand">
              <Image
                src="/logo-mark.png"
                alt=""
                width={657}
                height={482}
                priority
                className="ecard-logo"
              />
              <h1 className="ecard-name">{brand.name}</h1>
              <p className="ecard-role">{brand.tagline}</p>
              <p className="ecard-lead">Founded and led by Manisha</p>
            </div>

            <div className="ecard-actions">
              <a href="/card/contact.vcf" className="ecard-btn ecard-btn-solid">
                <UserPlus aria-hidden /> Save contact
              </a>
              <a
                href={whatsapp.href}
                target="_blank"
                rel="noopener noreferrer"
                className="ecard-btn"
              >
                <MessageCircle aria-hidden /> WhatsApp
              </a>
            </div>

            <ul className="ecard-details">
              {details.map(({ icon: Icon, label, text, href, external }) => (
                <li key={label}>
                  <a
                    href={href}
                    aria-label={`${label}: ${text}`}
                    {...(external
                      ? { target: '_blank', rel: 'noopener noreferrer' }
                      : {})}
                  >
                    <Icon aria-hidden />
                    <span>{text}</span>
                  </a>
                </li>
              ))}
            </ul>

            <div className="ecard-social">
              <SocialLinks />
              <span>{socialLinks[0].handle}</span>
            </div>

            <h2 className="ecard-work-title">Selected work</h2>
          </div>

          <ul className="ecard-work">
            {work.map((p) => (
              <li key={p.slug}>
                <Link href={`/projects/${p.slug}`}>
                  <Image src={p.image} alt="" width={480} height={360} />
                  <span>{p.title}</span>
                </Link>
              </li>
            ))}
          </ul>

          <div className="ecard-foot">
            <button type="button" className="ecard-btn" onClick={share}>
              <Share2 aria-hidden />
              <span aria-live="polite">{copied ? 'Link copied' : 'Share card'}</span>
            </button>
            <button
              type="button"
              className="ecard-btn"
              onClick={() => qr.current?.showModal()}
            >
              <QrCode aria-hidden /> Show QR
            </button>
            <button type="button" className="ecard-close" onClick={() => setOpen(false)}>
              Close card
            </button>
          </div>
        </div>

        <button
          ref={cover}
          type="button"
          className="ecard-cover"
          onClick={() => setOpen(true)}
          inert={open}
          aria-label={`${brand.name}, ${brand.tagline}. Open card`}
        >
          <span className="ecard-door ecard-door-paper">
            <Image
              src="/logo-mark.png"
              alt=""
              width={657}
              height={482}
              priority
              className="ecard-mark"
            />
            <span className="ecard-wordmark">M Desien</span>
            <span className="ecard-cover-role">
              Architecture &amp;
              <br />
              Interior Design Studio
            </span>
            <span className="ecard-tagline">Spaces for a better tomorrow</span>
            <span className="ecard-hint">Tap to open</span>
            <span className="ecard-handle" />
          </span>
          <span className="ecard-door ecard-door-stone">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
              <path d="M0 25 100 52V100H0Z" className="ecard-stone-shade" />
              <path d="M0 25 100 52" className="ecard-stone-line" />
            </svg>
          </span>
        </button>
      </div>

      <dialog
        ref={qr}
        className="ecard-qr"
        aria-label="QR code for this card"
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close()
        }}
      >
        <div>
          <Image src="/card/qr.svg" alt="QR code that opens this card" width={232} height={232} />
          <p>Scan to open our card</p>
          <button type="button" className="ecard-close" onClick={() => qr.current?.close()}>
            Close
          </button>
        </div>
      </dialog>
    </div>
  )
}
