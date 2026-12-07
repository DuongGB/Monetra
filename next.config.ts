import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  typedRoutes: false,
  experimental: {
    staleTimes: {
      dynamic: 60,
      static: 300,
    },
  },
};

export default nextConfig;
