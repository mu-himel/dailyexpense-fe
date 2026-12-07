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
  // In development the API is proxied through Next. Without this, the
  // `trailingSlash` redirect below turns every `/api/v1/...` request into a
  // 308 redirect (e.g. `/monthly-expenses` -> `/monthly-expenses/`), so each
  // call goes over the wire twice. Production is a static export, so the
  // Next server never handles API requests there.
  ...(isDev
    ? { skipTrailingSlashRedirect: true }
    : { output: "export" }),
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
