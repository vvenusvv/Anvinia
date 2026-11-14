import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "tsdav"],
  experimental: { serverActions: { bodySizeLimit: "10mb" } },
};

export default nextConfig;
