import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // No public home page yet: / goes to the dashboard, which sends signed-out visitors to /login.
  redirects: async () => [{ source: "/", destination: "/dashboard", permanent: false }],
  cacheComponents: true,
  experimental: {
    // Document uploads go through Server Actions: 5 MB files (models/upload.ts) plus form overhead.
    serverActions: { bodySizeLimit: "6mb" },
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
