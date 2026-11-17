import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

// In development the API is proxied to the local backend; the production
// build talks to the same-origin `/api/v1` path.
const defaultApiBaseUrl = isDev ? "http://localhost:5000/api/v1" : "/api/v1";

const apiBaseUrl = (process.env.API_BASE_URL ?? defaultApiBaseUrl).replace(
  /\/+$/,
  "",
);

const nextConfig: NextConfig = {
  /* config options here */
  ...(isDev ? {} : { output: "export" }),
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
