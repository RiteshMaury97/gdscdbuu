import { isIP } from "node:net";

export function trustedProxyAddress(headers: Headers, configured?: string) {
  configured = configured?.trim().toLowerCase();
  if (!configured || !/^[a-z0-9-]{1,64}$/.test(configured)) return "unknown";
  const address = headers.get(configured)?.split(",")[0]?.trim();
  return address && isIP(address) ? address : "unknown";
}
