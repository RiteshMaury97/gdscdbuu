import { clientEnv, serverEnv } from "@/lib/env";
import { trustedProxyAddress } from "@/lib/proxy-identity";

export function hasSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).origin === new URL(clientEnv.siteUrl).origin;
  } catch {
    return false;
  }
}

export function requestIdentity(source: Request | Headers) {
  const headers = source instanceof Request ? source.headers : source;
  const configured = serverEnv("TRUSTED_PROXY_IP_HEADER")?.trim().toLowerCase();
  return trustedProxyAddress(headers, configured);
}
