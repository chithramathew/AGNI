import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  output: "standalone",
  serverExternalPackages: ["oci-common", "oci-secrets"],
  reactStrictMode: false,
  // Preview and local browsers hit the dev server as 127.0.0.1, not localhost.
  allowedDevOrigins: ["127.0.0.1", "localhost", "0.0.0.0"],
  turbopack: {
    root: path.join(__dirname),
  },
};

export default nextConfig;
