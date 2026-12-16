import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Tailwind CSSを、Next.jsのビルド（Turbopack）でCSSに変換する
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
      },
    },
  },
};

export default nextConfig;
