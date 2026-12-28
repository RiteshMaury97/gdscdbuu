import Link from "next/link";
import { headers } from "next/headers";
import {
  checkPublicRateLimit,
  unsubscribeWithToken,
} from "@/lib/mail/subscriptions";
import { requestIdentity } from "@/lib/request-security";
export const dynamic = "force-dynamic";
export const metadata = { title: "Unsubscribe" };
export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token = "" } = await searchParams;
  let message = "This unsubscribe link is invalid or expired.";
  let ok = false;
  try {
    const ip = requestIdentity(await headers());
    await checkPublicRateLimit(ip, "unsubscribe-page", 20, 60 * 60 * 1000);
    const result = await unsubscribeWithToken(token);
    ok = result.ok;
    message = result.message;
  } catch (error) {
    message = error instanceof Error ? error.message : "Could not unsubscribe.";
  }
  return (
    <section className="mx-auto max-w-2xl px-5 py-20">
      <div className="rounded-2xl border border-border bg-card p-8 text-center">
        <h1 className="text-3xl font-semibold">
          {ok ? "You’re unsubscribed" : "Unsubscribe failed"}
        </h1>
        <p role={ok ? "status" : "alert"} className="mt-3 text-mute">
          {message}
        </p>
        <Link
          href="/newsletter"
          className="mt-6 inline-flex rounded-full border border-border px-6 py-3 font-medium"
        >
          Resubscribe
        </Link>
      </div>
    </section>
  );
}
