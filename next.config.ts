import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["mammoth"],
  turbopack: { root: __dirname },
};

export default nextConfig;
