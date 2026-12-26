import type { NextConfig } from "next";
import { clientEnv } from "./src/lib/env";
const imageKitHost = clientEnv.imageKitUrlEndpoint
  ? new URL(clientEnv.imageKitUrlEndpoint).hostname
  : "ik.imagekit.io";
const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { protocol: "https", hostname: imageKitHost },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
    ],
  },
};
export default nextConfig;
