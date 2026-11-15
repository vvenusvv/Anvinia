import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "tsdav", "pg"],
  experimental: { serverActions: { bodySizeLimit: "10mb" } },
};

export default nextConfig;
