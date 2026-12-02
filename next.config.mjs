/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'coin-images.coingecko.com' },
      { protocol: 'https', hostname: 'assets.coingecko.com' },
      { protocol: 'https', hostname: 'assets.geckoterminal.com' },
      { protocol: 'https', hostname: 'raw.githubusercontent.com' }
    ]
  }
};

export default nextConfig;
