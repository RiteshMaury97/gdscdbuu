import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Verify a certificate",
  robots: { index: false, follow: false },
};

export default async function VerifyLookupPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  if (id?.trim()) redirect(`/verify/${encodeURIComponent(id.trim())}`);
  return (
    <main className="mx-auto max-w-xl px-5 py-16">
      <h1 className="text-3xl font-semibold">Verify a certificate</h1>
      <p className="mt-2 text-mute">Enter the certificate ID to check whether it was issued by GDG on Campus DBUU.</p>
      <form action="/verify" method="get" className="mt-6 flex flex-col gap-3 sm:flex-row">
        <label className="sr-only" htmlFor="certificate-id">Certificate ID</label>
        <input id="certificate-id" name="id" required minLength={5} maxLength={100} placeholder="GDG-DBUU-2026-00042" className="min-w-0 flex-1 rounded-xl border border-border bg-card px-4 py-3" />
        <button className="rounded-full bg-gblue px-5 py-3 font-medium text-on-blue">Verify ID</button>
      </form>
      <p className="mt-3 text-sm text-mute">Entering an ID shows limited details. Scan the certificate QR to see details the recipient has chosen to share.</p>
    </main>
  );
}
