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

export type JsonBodyResult =
  | { ok: true; value: unknown }
  | { ok: false; status: 400 | 413 };

export type RequestBytesResult =
  | { ok: true; bytes: Uint8Array }
  | { ok: false; status: 400 | 413 };

export async function readRequestBytes(
  request: Request,
  maxBytes: number,
): Promise<RequestBytesResult> {
  const reader = request.body?.getReader();
  if (!reader) return { ok: false, status: 400 };
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel();
        return { ok: false, status: 413 };
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return { ok: true, bytes };
  } catch {
    return { ok: false, status: 400 };
  }
}

export async function readJsonBody(
  request: Request,
  maxBytes = 16 * 1024,
): Promise<JsonBodyResult> {
  const body = await readRequestBytes(request, maxBytes);
  if (!body.ok) return body;
  try {
    return {
      ok: true,
      value: JSON.parse(new TextDecoder().decode(body.bytes)) as unknown,
    };
  } catch {
    return { ok: false, status: 400 };
  }
}

export function requestIdentity(source: Request | Headers) {
  const headers = source instanceof Request ? source.headers : source;
  const configured = serverEnv("TRUSTED_PROXY_IP_HEADER")?.trim().toLowerCase();
  return trustedProxyAddress(headers, configured);
}
