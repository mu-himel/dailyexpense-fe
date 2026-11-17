import type { NextConfig } from "next";

const apiBaseUrl = (
  process.env.API_BASE_URL ?? "/api/v1"
).replace(/\/+$/, "");
const isDev = process.env.NODE_ENV === 'development';
const nextConfig: NextConfig = {
  /* config options here */
    ...(isDev ? {} : { output: 'export' }),
  images: { unoptimized: true },
  trailingSlash: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        destination: `${apiBaseUrl}/:path*`,
      },
    ];
  },
};

export default nextConfig;
