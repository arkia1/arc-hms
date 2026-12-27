import type { NextConfig } from 'next';

const config: NextConfig = {
  poweredByHeader: false,
  // The browser tests build into their own folder, next to a running dev server.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  // The repository root, so Next.js finds the shared package.
  turbopack: { root: `${import.meta.dirname}/../..` },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default config;
