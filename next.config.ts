import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Ruleta de la Posada Gamer 2026: sitio estático en public/rifa/
  async rewrites() {
    return [{ source: "/rifa", destination: "/rifa/index.html" }];
  },
};

export default nextConfig;
