import { config } from "dotenv";
import type { NextConfig } from "next";
import path from "path";

// Fallback to packages/db/.env only during local development.
if (process.env.NODE_ENV !== "production" && !process.env.VERCEL) {
  config({ path: path.resolve(__dirname, "../../packages/db/.env") });
}

const nextConfig: NextConfig = {
  transpilePackages: ["@repo/ui", "@repo/db"],
  outputFileTracingIncludes: {
    "/*": [
      "../../packages/db/src/generated/client/**/*",
      "../../packages/db/dist/generated/client/**/*",
    ],
    "/api/**/*": [
      "../../packages/db/src/generated/client/**/*",
      "../../packages/db/dist/generated/client/**/*",
    ],
  },
};

export default nextConfig;
