import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Native module: keep it out of the server bundle.
  serverExternalPackages: ["better-sqlite3"],
  experimental: {
    serverActions: {
      // Photos are resized client-side to ~100-400 KB, this is headroom.
      bodySizeLimit: "8mb",
    },
  },
  // Dev server only: allow a phone on the LAN to load dev assets.
  // Add your machine's LAN IP / hostname here if you use `npm run dev:lan`.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "*.local"],
};

export default nextConfig;
