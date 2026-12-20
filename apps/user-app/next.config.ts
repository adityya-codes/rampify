import { config } from "dotenv";
import type { NextConfig } from "next";
import path from "path";

// Fallback to packages/db/.env in local dev if apps/user-app/.env omits DATABASE_URL.
config({ path: path.resolve(__dirname, "../../packages/db/.env") });

const nextConfig: NextConfig = {
  transpilePackages: ["@repo/ui", "@repo/db"],
  outputFileTracingIncludes: {
    "/*": ["../../packages/db/src/generated/client/**/*"],
    "/api/**/*": ["../../packages/db/src/generated/client/**/*"],
  },
};

export default nextConfig;
