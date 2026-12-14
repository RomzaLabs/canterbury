import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Emits .next/standalone, the self-contained server the Docker image runs.
  output: "standalone",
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
