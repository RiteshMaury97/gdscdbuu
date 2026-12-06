"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { CircleCheck } from "lucide-react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { IssuedCertificate } from "@/lib/certificates/types";
export default function VerifyCertificate({ certId }: { certId: string }) {
  const [cert, setCert] = useState<IssuedCertificate | null>(null);
  const [done, setDone] = useState(false);
  useEffect(() => {
    void getDoc(doc(db, "certificates", certId))
      .then((s) => {
        if (s.exists())
          setCert({ certId: s.id, ...s.data() } as IssuedCertificate);
        setDone(true);
      })
      .catch(() => setDone(true));
  }, [certId]);
  return (
    <div className="mx-auto max-w-2xl px-5 py-16">
      {!done ? (
        <p role="status" className="text-center text-mute">
          Checking certificate…
        </p>
      ) : !cert ? (
        <section className="rounded-2xl border border-gred/20 bg-gred/5 p-8 text-center">
          <h1 className="text-2xl font-semibold text-gred">
            Certificate not found
          </h1>
          <p className="mt-2 text-mute">
            Check the certificate ID or contact the issuing GDG chapter.
          </p>
          <p className="mt-4 font-mono text-sm">{certId}</p>
        </section>
      ) : cert.status === "revoked" ? (
        <section className="rounded-2xl border border-gred/20 bg-gred/5 p-8 text-center">
          <h1 className="text-2xl font-semibold text-gred">
            This certificate has been revoked.
          </h1>
          <p className="mt-2 text-mute">
            Contact the issuing chapter if you believe this is an error.
          </p>
          <p className="mt-4 font-mono text-sm">{cert.certId}</p>
        </section>
      ) : (
        <section className="rounded-2xl border border-ggreen/20 bg-ggreen/5 p-8 text-center">
          <div
            className="mx-auto grid size-12 place-items-center rounded-full bg-ggreen/15 text-2xl text-ggreen"
            aria-hidden="true"
          >
            ✓
          </div>
          <h1 className="mt-4 text-2xl font-semibold text-ggreen">
            Valid certificate
          </h1>
          <p className="mt-2 text-mute">
            This certificate is recorded by GDG on Campus DBUU.
          </p>
          <dl className="mt-6 grid gap-4 text-left sm:grid-cols-2">
            <div>
              <dt className="text-xs text-mute">Recipient</dt>
              <dd className="font-medium">{cert.recipientName}</dd>
            </div>
            <div>
              <dt className="text-xs text-mute">Event</dt>
              <dd className="font-medium">{cert.event}</dd>
            </div>
            <div>
              <dt className="text-xs text-mute">Issue date</dt>
              <dd className="font-medium">{cert.date}</dd>
            </div>
            <div>
              <dt className="text-xs text-mute">Issuer</dt>
              <dd className="font-medium">{cert.issuer}</dd>
            </div>
            <div>
              <dt className="text-xs text-mute">Certificate ID</dt>
              <dd className="font-mono text-sm">{cert.certId}</dd>
            </div>
          </dl>
          <Link
            href={`/certificates/${encodeURIComponent(cert.certId)}`}
            className="mt-6 inline-block rounded-full bg-gblue px-5 py-2 text-sm font-medium text-on-blue"
          >
            View certificate
          </Link>
        </section>
      )}
    </div>
  );
}
