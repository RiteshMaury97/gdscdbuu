"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { Award, X } from "lucide-react";
import { markDashboardCertificateSeen } from "../actions";

export default function CertificateNotice({
  certificate,
}: {
  certificate: { certId: string; title: string; date: string; href: string };
}) {
  const [open, setOpen] = useState(true);
  const [pending, startTransition] = useTransition();
  if (!open) return null;

  function markSeen() {
    startTransition(() => {
      void markDashboardCertificateSeen(certificate.certId)
        .then(() => setOpen(false))
        .catch(() => setOpen(false));
    });
  }

  return (
    <div
      className="fixed inset-0 z-[100] grid place-items-center bg-overlay/50 p-4"
      role="presentation"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="certificate-notice-title"
        className="relative w-full max-w-md rounded-2xl border border-line bg-card p-6 shadow-xl"
      >
        <button
          type="button"
          onClick={markSeen}
          disabled={pending}
          aria-label="Dismiss new certificate"
          className="absolute right-4 top-4 rounded-full p-2 text-mute hover:bg-wash hover:text-ink disabled:opacity-50"
        >
          <X aria-hidden="true" className="size-5" />
        </button>
        <span className="grid size-12 place-items-center rounded-full bg-gyellow/15 text-gyellow">
          <Award aria-hidden="true" className="size-6" />
        </span>
        <p className="mt-4 text-sm font-semibold text-ggreen">
          New certificate
        </p>
        <h2
          id="certificate-notice-title"
          className="mt-1 text-xl font-semibold text-ink"
        >
          You earned a certificate
        </h2>
        <p className="mt-2 text-sm text-mute">
          {certificate.title} · {certificate.date}
        </p>
        <Link
          href={certificate.href}
          onClick={markSeen}
          className="mt-5 inline-flex min-h-11 items-center rounded-full bg-gblue px-5 py-2.5 text-sm font-semibold text-on-blue hover:opacity-90"
        >
          View certificate
        </Link>
        <button
          type="button"
          onClick={markSeen}
          disabled={pending}
          className="ml-3 min-h-11 rounded-full border border-line px-4 py-2.5 text-sm font-semibold text-ink disabled:opacity-50"
        >
          Close
        </button>
      </section>
    </div>
  );
}
