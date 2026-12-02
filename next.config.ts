import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.join(process.cwd(), ".."),
  experimental: {
    agentUpgrade: "security",
    serverActions: {
      bodySizeLimit: "2mb",
    },
  },
};

export default nextConfig;
