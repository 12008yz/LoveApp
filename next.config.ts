import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Keep recently visited app tabs warm so bottom-nav switches feel instant
  experimental: {
    agentUpgrade: "security",
    optimizePackageImports: ["date-fns"],
    staleTimes: {
      dynamic: 60,
      static: 300,
    },
    // Chat media: up to 10 × 25MB videos via multipart route handlers
    proxyClientMaxBodySize: "50mb",
    serverActions: {
      bodySizeLimit: "50mb",
    },
  },
  async headers() {
    return [
      {
        source: "/art/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/icons/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/stickers/home-tiles/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=3600, must-revalidate",
          },
        ],
      },
    ];
  },
  // Keep SQLite + static Prisma engine next to the standalone server on Layero
  outputFileTracingIncludes: {
    "/**": [
      "./prisma/**/*",
      "./node_modules/.prisma/client/query-engine-linux-static-x64",
    ],
  },
  webpack: (config, { dev }) => {
    if (dev) {
      config.watchOptions = {
        ...config.watchOptions,
        ignored: [
          "**/node_modules/**",
          "**/.git/**",
          "**/.next/**",
          "**/prisma/*.db",
          "**/prisma/*.db-*",
          "**/public/uploads/**",
        ],
      };
    }
    return config;
  },
};

export default nextConfig;
