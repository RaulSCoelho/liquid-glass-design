import type { NextConfig } from "next";

// GitHub Pages serves a project site under /<repo>: build with PAGES_BASE_PATH=/liquid-glass-design.
const basePath = process.env.PAGES_BASE_PATH || undefined;

const nextConfig: NextConfig = {
  output: "export",
  // Each route exports as <route>/index.html, which GitHub Pages serves at /<route>/.
  trailingSlash: true,
  basePath,
  // next/image does not prefix static src strings with basePath in export mode.
  env: { NEXT_PUBLIC_BASE_PATH: basePath ?? "" },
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
