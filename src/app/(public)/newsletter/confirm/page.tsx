import Link from "next/link";
import { headers } from "next/headers";
import {
  checkPublicRateLimit,
  confirmSubscription,
} from "@/lib/mail/subscriptions";
import { requestIdentity } from "@/lib/request-security";
export const dynamic = "force-dynamic";
export const metadata = { title: "Confirm newsletter subscription" };
export default async function ConfirmNewsletter({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token = "" } = await searchParams;
  let result = {
    ok: false,
    message: "This confirmation link is invalid or expired.",
  };
  try {
    const ip = requestIdentity(await headers());
    await checkPublicRateLimit(ip, "confirm", 20, 60 * 60 * 1000);
    result = await confirmSubscription(token);
  } catch (error) {
    result = {
      ok: false,
      message:
        error instanceof Error
          ? error.message
          : "Could not confirm your subscription.",
    };
  }
  return (
    <section className="mx-auto max-w-2xl px-5 py-20">
      <div className="rounded-2xl border border-border bg-card p-8 text-center">
        <h1 className="text-3xl font-semibold">
          {result.ok ? "You’re subscribed" : "Subscription not confirmed"}
        </h1>
        <p role={result.ok ? "status" : "alert"} className="mt-3 text-mute">
          {result.message}
        </p>
        <Link
          href="/newsletter"
          className="mt-6 inline-flex rounded-full bg-gblue px-6 py-3 font-medium text-on-blue"
        >
          Newsletter preferences
        </Link>
      </div>
    </section>
  );
}
