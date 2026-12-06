import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/server";
import Link from "next/link";
export const metadata: Metadata = { title: "My certificates" };
export default async function MyCertificatesPage() {
  const user = await requireUser();
  const items = Array.isArray(user.profile.certificates)
    ? user.profile.certificates
    : [];
  return (
    <section className="rounded-2xl border border-border bg-white p-7">
      <h1 className="text-2xl font-semibold">My certificates</h1>
      {items.length ? (
        <ul className="mt-5 divide-y divide-border">{items.map((item: { certId?: string; title?: string; date?: string }, index: number) => <li key={item.certId ?? index} className="flex flex-wrap items-center justify-between gap-3 py-4"><span><span className="block font-medium">{item.title || "GDG certificate"}</span><span className="text-sm text-mute">{item.date || "Issued"}</span></span>{item.certId && <Link href={`/certificates/${encodeURIComponent(item.certId)}`} className="text-sm font-medium text-gblue">View certificate →</Link>}</li>)}</ul>
      ) : (
        <p className="mt-2 text-mute">
          Your certificates will appear here when they are issued.
        </p>
      )}
    </section>
  );
}
