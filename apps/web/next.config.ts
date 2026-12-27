import type { NextConfig } from 'next';

const config: NextConfig = {
  poweredByHeader: false,
  // The public Google audience must match the one verified by the API.
  env: { NEXT_PUBLIC_GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID ?? '' },
  serverExternalPackages: ['mongoose', 'google-auth-library'],
  async headers() {
    return [{
      source: '/api/:path*',
      headers: [
        { key: 'Cache-Control', value: 'private, no-store' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
      ],
    }];
  },
};

export default config;
