import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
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
  async redirects() {
    return [
      { source: "/admin/:path*", destination: "/dashboard/admin/:path*", permanent: false },
      { source: "/admin", destination: "/dashboard/admin", permanent: false },
      { source: "/anggota", destination: "/dashboard/anggota", permanent: false },
      { source: "/riwayat", destination: "/dashboard/riwayat", permanent: false },
    ];
  },
};

export default nextConfig;
