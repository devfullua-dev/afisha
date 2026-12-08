import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // In-memory cache handler with logging (see cache-handler.cjs and README → "Кеш").
  cacheHandler: path.join(process.cwd(), "cache-handler.cjs"),
  // Disable Next's own in-process LRU layer so every lookup goes through our handler.
  cacheMaxMemorySize: 0,
  serverExternalPackages: ["better-sqlite3"],
  poweredByHeader: false,
  experimental: {
    // Enables forbidden() / forbidden.tsx → real 403 for /studio.
    authInterrupts: true,
  },
};

export default nextConfig;
