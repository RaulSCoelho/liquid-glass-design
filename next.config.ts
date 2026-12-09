import type { NextConfig } from "next";

// GitHub Pages serves a project site under /<repo>: build with PAGES_BASE_PATH=/liquid-glass-design.
const basePath = process.env.PAGES_BASE_PATH || undefined;

const nextConfig: NextConfig = {
  output: "export",
  basePath,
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
