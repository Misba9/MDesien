import type { Metadata } from 'next'
import { withSearchText } from '@/lib/page-metadata'
import { Hero } from '@/components/home/hero'
import { Intro } from '@/components/home/intro'
import { Capabilities } from '@/components/home/capabilities'
import { FeaturedProjects } from '@/components/home/featured-projects'
import { ThreeDWalkthrough } from '@/components/shared/three-d-walkthrough'
import { studioWalkthroughSection } from '@/lib/walkthrough'
import { DesignApproach } from '@/components/home/design-approach'
import { WhyMDesien } from '@/components/home/why-m-desien'
import { TestimonialsSection } from '@/components/home/testimonials'
import { FinalCta } from '@/components/home/final-cta'
import { HomeArchitectureStage } from '@/components/home/home-architecture-stage'
import { HomeContact } from '@/components/home/home-contact'
import { getHomeWalkthroughs, getProject } from '@/lib/projects'

export const metadata: Metadata = withSearchText('/', {
  title: {
    absolute: 'M Desien | Architecture & Interior Design Studio in Hyderabad',
  },
  description:
    'M Desien is an Architecture and Interior Design Studio in Madhapur, Hyderabad. Spaces designed with purpose — shaped around functionality, character and the way people experience space.',
  alternates: { canonical: '/' },
  openGraph: {
    title: 'M Desien | Architecture & Interior Design Studio in Hyderabad',
    description:
      'Architecture and interior design shaped around functionality, character and the way people experience space. Studio in Madhapur, Hyderabad.',
    url: '/',
    type: 'website',
    images: ['/images/hero-home.png'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'M Desien | Architecture & Interior Design Studio in Hyderabad',
    description:
      'Architecture and interior design shaped around functionality, character and the way people experience space.',
    images: ['/images/hero-home.png'],
  },
})

export default function HomePage() {
  const walkthroughs = getHomeWalkthroughs()
  const heroWalkthrough = getProject('aparna-synergy-park-residence')?.walkthrough

  return (
    <>
      {/* 1. Hero — project walkthrough video */}
      {heroWalkthrough?.video && (
        <Hero
          videoSrc={heroWalkthrough.video}
          poster={heroWalkthrough.poster}
          posterAlt={heroWalkthrough.posterAlt}
        />
      )}

      {/* Scroll-driven architectural model behind mid-page content */}
      <HomeArchitectureStage>
        {/* 2. Introduction / About M Desien */}
        <Intro />

        {/* 3. Services */}
        <Capabilities />

        {/* 4. Featured Projects */}
        <FeaturedProjects />

        {/* 5. 3D Visualization / Walkthrough — videos from project folders */}
        <ThreeDWalkthrough
          eyebrow={studioWalkthroughSection.eyebrow}
          heading={studioWalkthroughSection.heading}
          description={studioWalkthroughSection.description}
          walkthroughs={walkthroughs}
          walkthrough={walkthroughs[0]}
        />

        {/* 6. Design Approach */}
        <DesignApproach />

        {/* 7. Why M Desien */}
        <WhyMDesien />
      </HomeArchitectureStage>

      {/* Solid sections after the architectural journey settles */}
      {/* 8. Testimonials */}
      <TestimonialsSection />

      {/* 9. Final CTA */}
      <FinalCta />

      {/* 10. Contact Form */}
      <HomeContact />
    </>
  )
}
