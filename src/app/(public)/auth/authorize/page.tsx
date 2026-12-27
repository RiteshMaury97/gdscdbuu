import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  activeSessionCookieName,
  verifySessionCookie,
} from "@/lib/auth/server";

export default async function BrokerAuthorizePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const query = new URLSearchParams();
  for (const key of [
    "response_type",
    "client_id",
    "redirect_uri",
    "scope",
    "state",
    "nonce",
    "code_challenge",
    "code_challenge_method",
  ] as const) {
    const value = params[key];
    if (typeof value === "string" && value.length <= 2048)
      query.set(key, value);
  }
  const target = `/api/sso/authorize?${query.toString()}`;
  const session = await verifySessionCookie(
    (await cookies()).get(activeSessionCookieName())?.value,
  );
  if (!session) redirect(`/login?next=${encodeURIComponent(target)}`);
  redirect(target);
}
