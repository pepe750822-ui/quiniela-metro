import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'flagcdn.com' },
    ],
  },
  // Pantallas del Mundial y del Apertura 2026: archivadas (ver lib/archivo.ts).
  async redirects() {
    return ['/mundial', '/grupos', '/bracket', '/posiciones-lmx'].map(source => ({
      source, destination: '/estadisticas', permanent: false,
    }));
  },
};

export default nextConfig;
