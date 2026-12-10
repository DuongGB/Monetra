import type { NextConfig } from 'next';
import { DEV_ALLOWED_ORIGINS } from './src/lib/dev-origins';
import { getSecurityHeaders } from './src/lib/security-headers';

const nextConfig: NextConfig = {
  distDir: process.env.MONETRA_BUILD_DIR || '.next',
  allowedDevOrigins: DEV_ALLOWED_ORIGINS,
  typedRoutes: false,
  experimental: {
    staleTimes: {
      dynamic: 60,
      static: 300,
    },
  },
  async headers() {
    return [{ source: '/:path*', headers: getSecurityHeaders() }];
  },
};

export default nextConfig;
