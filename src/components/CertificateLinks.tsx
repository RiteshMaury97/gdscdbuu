import Link from "next/link";

export default function CertificateLinks({
  certId,
  fallbackUrl,
  compact = false,
}: {
  certId?: string;
  fallbackUrl?: string;
  compact?: boolean;
}) {
  if (!certId) {
    return fallbackUrl ? (
      <a href={fallbackUrl} className="text-sm text-gblue hover:underline">
        View certificate
      </a>
    ) : null;
  }
  return (
    <span
      className={`inline-flex flex-wrap gap-3 ${compact ? "text-xs" : "text-sm"}`}
    >
      <Link
        href={`/certificates/${encodeURIComponent(certId)}`}
        className="text-gblue hover:underline"
      >
        View and download
      </Link>
      <Link
        href={`/verify/${encodeURIComponent(certId)}`}
        className="text-gblue hover:underline"
      >
        Verify
      </Link>
    </span>
  );
}
