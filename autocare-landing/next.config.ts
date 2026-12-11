import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Exported as static files and served from the app's own address (autocare-lk), next to
  // the app: scripts/deploy-web.sh in autocare-fe copies en.html to the root.
  output: 'export',
  images: { unoptimized: true },
};

export default nextConfig;
