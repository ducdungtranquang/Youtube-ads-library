import path from 'path';

/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    // Card thumbnails go through /_next/image (lib/thumbnail-url.ts
    // builds 320w/480w srcsets) instead of shipping full-size
    // originals. AVIF first, WebP fallback; 320/480 must stay in
    // imageSizes or the optimizer rejects those widths with 400.
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [64, 96, 128, 256, 320, 480],
    minimumCacheTTL: 86400,
    // Thumbnails span R2, Facebook CDN and hundreds of Sheet hosts,
    // so any https host is allowed; components fall back to the
    // original URL when optimization fails. Note this makes
    // /_next/image an https image proxy — watch optimizer usage.
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
  },
  turbopack: {},
  webpack: (config, { dev }) => {
    if (!dev) {
      config.resolve.alias = {
        ...config.resolve.alias,
        'next/dist/compiled/react': path.resolve('./node_modules/react'),
      };
    }
    if (config.module) {
      config.module.strictExportPresence = false;
    }
    return config;
  },
  async rewrites() {
    return [
      {
        source: '/api/search/:path*',
        destination: 'https://youtube-ads-library.onrender.com/api/search/:path*',
        basePath: false,
      },
      {
        source: '/api/cache/:path*',
        destination: 'https://youtube-ads-library.onrender.com/api/cache/:path*',
        basePath: false,
      },
      {
        source: '/api/vidtao/:path*',
        destination: 'https://youtube-ads-library.onrender.com/api/vidtao/:path*',
        basePath: false,
      },
    ]
  },
}

export default nextConfig
