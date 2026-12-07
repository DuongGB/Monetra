import type { NextConfig } from 'next';
import { DEV_ALLOWED_ORIGINS } from './src/lib/dev-origins';
import { SECURITY_HEADERS } from './src/lib/security-headers';

const nextConfig: NextConfig = {
  allowedDevOrigins: DEV_ALLOWED_ORIGINS,
  typedRoutes: false,
  experimental: {
    staleTimes: {
      dynamic: 60,
      static: 300,
    },
  },
  async headers() {
    return [{ source: '/:path*', headers: SECURITY_HEADERS }];
  },
};

export default nextConfig;
