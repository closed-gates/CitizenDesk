import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // No public home page yet: / goes to the dashboard, which sends signed-out visitors to /login.
  redirects: async () => [{ source: "/", destination: "/dashboard", permanent: false }],
  cacheComponents: true,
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
