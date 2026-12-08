import type { Metadata } from "next";
export const metadata: Metadata = { title: "Certificate verification sample", robots: { index: false, follow: false } };
export default function VerificationSamplePage() {
  return <main className="mx-auto max-w-2xl px-5 py-16"><section role="status" className="rounded-2xl border border-ggreen/30 bg-ggreen/5 p-8"><p className="font-semibold text-ggreen">Valid certificate · sample</p><h1 className="mt-2 text-2xl font-semibold">R. M.</h1><p className="mt-4">Flutter Study Jam · Participant · 20 Dec 2026</p><p className="mt-3 text-sm text-mute">This is a sample verification link shown from the certificate editor. It does not refer to a real certificate.</p></section></main>;
}
