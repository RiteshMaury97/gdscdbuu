import type { NextConfig } from "next";
import { clientEnv } from "./src/lib/env";
import { securityHeaders } from "./src/lib/security-headers";
const imageKitHost = clientEnv.imageKitUrlEndpoint
  ? new URL(clientEnv.imageKitUrlEndpoint).hostname
  : "ik.imagekit.io";
const imageKitOrigin = `https://${imageKitHost}`;
const firebaseAuthOrigin = clientEnv.firebaseAuthDomain
  ? `https://${clientEnv.firebaseAuthDomain}`
  : undefined;
const nextConfig: NextConfig = {
  distDir: process.env.NODE_ENV === "development" ? ".next-dev" : ".next",
  images: {
    remotePatterns: [{ protocol: "https", hostname: imageKitHost }],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders({
          imageKitOrigin,
          firebaseAuthOrigin,
          production: process.env.NODE_ENV === "production",
        }),
      },
    ];
  },
};
export default nextConfig;
