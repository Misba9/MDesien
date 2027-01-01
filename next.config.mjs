/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    minimumCacheTTL: 60 * 60 * 24 * 31,
    remotePatterns: [{ protocol: 'https', hostname: 'images.unsplash.com' }],
  },
  allowedDevOrigins: ['192.168.0.108'],
  devIndicators: false,
  async redirects() {
    return [
      // One host only. https is enforced by the hosting platform.
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'www.mdesien.com' }],
        destination: 'https://mdesien.com/:path*',
        permanent: true,
      },
      // Pages of the previous static site, still indexed and linked from elsewhere.
      ...Object.entries({
        '/index.html': '/',
        '/about.html': '/about',
        '/architecture.html': '/services/architecture',
        '/rennovation.html': '/services/architecture',
        '/interior.html': '/services/interiors',
        '/project_management.html': '/services/project-management',
        '/project.html': '/projects',
        '/blog.html': '/blog',
        '/contact.html': '/contact',
      }).map(([source, destination]) => ({ source, destination, permanent: true })),
      {
        source: '/journal',
        destination: '/blog',
        permanent: true,
      },
      {
        source: '/journal/:slug',
        destination: '/blog/:slug',
        permanent: true,
      },
      {
        source: '/insights',
        destination: '/blog',
        permanent: true,
      },
      {
        source: '/insights/:slug',
        destination: '/blog/:slug',
        permanent: true,
      },
      {
        source: '/studio',
        destination: '/about',
        permanent: true,
      },
      {
        source: '/services/interior-design',
        destination: '/services/interiors',
        permanent: true,
      },
    ]
  },
}

export default nextConfig
