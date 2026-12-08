"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { renderCertificate } from "@/lib/certificates/render";
import type { CertificateTemplate, CertificateValues } from "@/lib/certificates/types";

export default function VerifyPreview({ template, values, allowDownload }: { template: CertificateTemplate; values: CertificateValues; allowDownload: boolean }) {
  const [image, setImage] = useState("");
  useEffect(() => {
    let current = true;
    void renderCertificate(template, values).then((canvas) => {
      if (current) setImage(canvas.toDataURL("image/png"));
    }).catch(() => { if (current) setImage(""); });
    return () => { current = false; };
  }, [template, values]);
  if (!image) return <p role="status" className="mt-4 text-sm text-mute">Loading certificate preview…</p>;
  return (
    <div className="mt-7">
      <h2 className="font-semibold">Certificate preview</h2>
      {/* This image comes from the shared renderer, including the native-resolution QR. */}
      <Image unoptimized width={template.width} height={template.height} src={image} alt="Certificate preview" className="mt-3 h-auto w-full rounded-xl border border-border bg-white" />
      {allowDownload && <a href={image} download={`${values.certId || "certificate"}.png`} className="mt-3 inline-block rounded-full border border-border px-4 py-2 text-sm">Download PNG</a>}
    </div>
  );
}
