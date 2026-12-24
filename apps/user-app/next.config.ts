import { config } from "dotenv";
import type { NextConfig } from "next";
import path from "path";

// Fallback to packages/db/.env only during local development.
if (process.env.NODE_ENV !== "production" && !process.env.VERCEL) {
  config({ path: path.resolve(__dirname, "../../packages/db/.env") });
}

const nextConfig: NextConfig = {
  transpilePackages: ["@repo/ui"],
  serverExternalPackages: ["@repo/db", "@prisma/client"],
  outputFileTracingIncludes: {
    "/*": [
      "../../packages/db/package.json",
      "../../packages/db/dist/**/*",
    ],
    "/api/**/*": [
      "../../packages/db/package.json",
      "../../packages/db/dist/**/*",
    ],
  },
  webpack: (config, { isServer }) => {
    if (isServer) {
      const existing = Array.isArray(config.externals)
        ? config.externals
        : config.externals
          ? [config.externals]
          : [];
      config.externals = [
        ...existing,
        (
          { request }: { request?: string },
          callback: (err?: Error | null, result?: string) => void
        ) => {
          if (request === "@repo/db" || request?.startsWith("@repo/db/")) {
            callback(null, `commonjs ${request}`);
            return;
          }
          callback();
        },
      ];
    }
    return config;
  },
};

export default nextConfig;
