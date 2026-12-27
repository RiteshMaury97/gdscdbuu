import type { NextConfig } from "next";
import { clientEnv } from "./src/lib/env";
const imageKitHost = clientEnv.imageKitUrlEndpoint
  ? new URL(clientEnv.imageKitUrlEndpoint).hostname
  : "ik.imagekit.io";
const nextConfig: NextConfig = {
  distDir: process.env.NODE_ENV === "development" ? ".next-dev" : ".next",
  images: {
    remotePatterns: [{ protocol: "https", hostname: imageKitHost }],
  },
};
export default nextConfig;
