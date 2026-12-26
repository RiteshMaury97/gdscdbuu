import type { Metadata } from "next";
import { after } from "next/server";
import { headers } from "next/headers";
import Link from "next/link";
import { cookies } from "next/headers";
import {
  verifySessionCookie,
  SESSION_COOKIE,
  getAdminFirestore,
} from "@/lib/auth/server";
import type {
  CertificateTemplate,
  CertificateValues,
  IssuedCertificate,
} from "@/lib/certificates/types";
import {
  allowVerifyRequest,
  isLikelyBot,
  recordVerification,
  tokensMatch,
} from "@/lib/certificates/verify.server";
import { serverEnv } from "@/lib/env";
import VerifyActions from "./_components/VerifyActions";
import VerifyPreview from "./_components/VerifyPreview";

export const metadata: Metadata = {
  title: "Certificate verification",
  description: "Verify a GDG on Campus DBUU certificate.",
  robots: { index: false, follow: false },
  openGraph: {
    title: "Certificate verification",
    description: "Verify a GDG on Campus DBUU certificate.",
  },
};

function maskEmail(value?: string) {
  if (!value || !value.includes("@")) return "";
  const [local, domain] = value.split("@");
  return `${local.slice(0, 1)}${"•".repeat(Math.max(4, Math.min(local.length - 1, 8)))}@${domain}`;
}
function maskEnrollment(value?: string) {
  if (!value) return "";
  return `${"•".repeat(Math.max(6, value.length - 4))}${value.slice(-4)}`;
}
function initials(value: string) {
  return (
    value
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => `${part[0]?.toUpperCase()}.`)
      .join(" ") || "—"
  );
}
function issuedDate(value: unknown) {
  const date =
    value &&
    typeof value === "object" &&
    "toDate" in value &&
    typeof value.toDate === "function"
      ? (value.toDate() as Date)
      : value instanceof Date
        ? value
        : null;
  return date
    ? new Intl.DateTimeFormat("en", {
        dateStyle: "medium",
        timeZone: "UTC",
      }).format(date)
    : "Not available";
}

export default async function VerifyPage({
  params,
  searchParams,
}: {
  params: Promise<{ certId: string }>;
  searchParams: Promise<{ k?: string }>;
}) {
  const [{ certId }, { k }, requestHeaders, cookieStore] = await Promise.all([
    params,
    searchParams,
    headers(),
    cookies(),
  ]);
  const userAgent = requestHeaders.get("user-agent") ?? "";
  const forwarded = requestHeaders
    .get("x-forwarded-for")
    ?.split(",")[0]
    ?.trim();
  const ip = forwarded || requestHeaders.get("x-real-ip") || "unknown";
  let rate: Awaited<ReturnType<typeof allowVerifyRequest>>;
  try {
    rate = await allowVerifyRequest(ip);
  } catch {
    return (
      <main className="mx-auto max-w-2xl px-5 py-16">
        <section
          role="status"
          className="rounded-2xl border border-border bg-card p-8 text-center"
        >
          <h1 className="text-2xl font-semibold">
            Verification is temporarily unavailable
          </h1>
          <p className="mt-2 text-mute">Please try again shortly.</p>
        </section>
      </main>
    );
  }
  if (!rate.allowed)
    return (
      <main className="mx-auto max-w-2xl px-5 py-16">
        <section
          role="status"
          className="rounded-2xl border border-gyellow/40 bg-card p-8 text-center"
        >
          <h1 className="text-2xl font-semibold">
            Please wait before trying again
          </h1>
          <p className="mt-2 text-mute">
            Too many verification requests. Try again in a minute.
          </p>
        </section>
      </main>
    );

  const safeId = /^[A-Za-z0-9-]{1,100}$/.test(certId)
    ? certId
    : "invalid-certificate-id";
  const db = getAdminFirestore();
  const snapshot = await db
    .doc(`platforms/gdg/certificates/${safeId}`)
    .get();
  if (!snapshot.exists)
    return (
      <main className="mx-auto max-w-2xl px-5 py-16">
        <section
          role="status"
          className="rounded-2xl border border-border bg-card p-8 text-center"
        >
          <h1 className="text-2xl font-semibold text-mute">
            Certificate not found
          </h1>
          <p className="mt-2 text-mute">
            Check the certificate ID or contact the issuing chapter.
          </p>
          <Link
            href="/verify"
            className="mt-5 inline-block text-gblue underline"
          >
            Enter another certificate ID
          </Link>
        </section>
      </main>
    );

  const certificate = {
    certId: snapshot.id,
    ...snapshot.data(),
  } as IssuedCertificate;
  const hasToken = typeof k === "string" && k.length > 0;
  const tokenValid = tokensMatch(certificate.token, k);
  const source = hasToken ? "qr" : "manual";
  const isBot = isLikelyBot(userAgent);
  const isPrefetch =
    requestHeaders.has("next-router-prefetch") ||
    requestHeaders.get("purpose") === "prefetch";
  if (!isBot && !isPrefetch) {
    const result =
      !tokenValid && hasToken
        ? "bad_token"
        : certificate.status === "revoked"
          ? "revoked"
          : "valid";
    after(() =>
      recordVerification({
        certId: certificate.certId,
        result,
        source,
        ...(requestHeaders.get("x-vercel-ip-country")
          ? { country: requestHeaders.get("x-vercel-ip-country")! }
          : {}),
        userAgent,
        ipHash: rate.ipHash,
      }).catch(() => undefined),
    );
  }
  const recipient = certificate.recipient ?? {
    uid: certificate.recipientUid,
    name: certificate.recipientName,
    email: certificate.recipientEmail,
    enrollmentNo: certificate.enrollmentNo,
    course: certificate.course,
    college: certificate.college,
  };
  const profile = recipient.uid
    ? await db.doc(`platforms/gdg/users/${recipient.uid}`).get()
    : null;
  const linkVisible =
    profile?.data()?.settings?.privacy?.certificatesViewableByLink !== false;
  const detailed = tokenValid && linkVisible && certificate.status === "valid";
  const ownerToken = await verifySessionCookie(
    cookieStore.get(SESSION_COOKIE)?.value,
  );
  const isOwner = Boolean(
    ownerToken && recipient.uid && ownerToken.uid === recipient.uid,
  );
  const isStaff = Boolean(
    ownerToken &&
    (ownerToken.uid === "XvgBA2ImIDVf8444VvAhucvdFro1" ||
      ["admin", "lead"].includes(
        String(
          (await db.doc(`platforms/gdg/userAccess/${ownerToken.uid}`).get()).data()
            ?.organizations?.gdg?.role,
        ),
      )),
  );
  const status = certificate.status === "valid" ? "valid" : "revoked";
  const eventRecord = certificate.eventRecord;
  const eventTitle = eventRecord?.title ?? certificate.event;
  const role = certificate.role || "Participant";
  const eventDate = eventRecord?.date ?? certificate.date;
  const publicFields = new Set(certificate.publicFields ?? []);
  const rows: [string, string, string][] = [];
  const addRow = (field: string, label: string, value?: string) => {
    if (publicFields.has(field) && value) rows.push([field, label, value]);
  };
  if (detailed) {
    addRow("recipient.college", "College", recipient.college);
    addRow("recipient.course", "Course", recipient.course);
    addRow("recipient.branch", "Branch", recipient.branch);
    addRow("event.type", "Event type", eventRecord?.type);
    addRow("event.venue", "Venue", eventRecord?.venue);
    addRow("role", "Role", role);
    addRow("achievement", "Achievement", certificate.achievement);
    addRow(
      "issuer.name",
      "Issued by",
      certificate.issuerRecord?.name ?? certificate.issuer,
    );
    addRow(
      "issuer.designation",
      "Issuer designation",
      certificate.issuerRecord?.designation,
    );
    addRow(
      "recipient.enrollmentNo.masked",
      "Enrollment number",
      maskEnrollment(recipient.enrollmentNo),
    );
    addRow("recipient.email.masked", "Email", maskEmail(recipient.email));
    addRow("certId", "Certificate ID", certificate.certId);
    addRow(
      "issuedAt",
      "Issue date",
      issuedDate(certificate.issuedAt ?? certificate.createdAt),
    );
    addRow("status", "Status", status === "valid" ? "Valid" : "Revoked");
  } else {
    rows.push(
      ["event", "Event", eventTitle],
      ["role", "Role", role],
      ["date", "Date", eventDate],
    );
    rows.push(["recipient", "Recipient initials", initials(recipient.name)]);
  }
  const templateSnapshot = certificate.templateSnapshot;
  const previewTemplate = templateSnapshot
    ? ({
        id: certificate.templateId,
        name: "Certificate",
        imageUrl: templateSnapshot.imageUrl,
        width: templateSnapshot.width,
        height: templateSnapshot.height,
        fields: templateSnapshot.fields,
        isDefault: false,
        createdBy: "",
        ...("image" in templateSnapshot
          ? { image: templateSnapshot.image }
          : {}),
      } as CertificateTemplate)
    : null;
  const origin = serverEnv("NEXT_PUBLIC_SITE_URL")?.replace(/\/$/, "") ?? "";
  const previewValues: CertificateValues = {
    name: recipient.name,
    college: recipient.college ?? "",
    course: recipient.course ?? "",
    branch: recipient.branch ?? "",
    event: eventTitle,
    role,
    date: eventDate,
    issuer: certificate.issuerRecord?.name ?? certificate.issuer,
    certId: certificate.certId,
    verifyUrl: `${origin}/verify/${encodeURIComponent(certificate.certId)}?k=${encodeURIComponent(certificate.token ?? "")}`,
  };

  return (
    <main className="mx-auto max-w-4xl px-5 py-10 sm:py-16">
      <section
        role="status"
        className={`rounded-2xl border p-6 sm:p-8 ${status === "valid" ? "border-ggreen/30 bg-ggreen/5" : "border-gred/30 bg-gred/5"}`}
      >
        <p
          className={`text-sm font-semibold ${status === "valid" ? "text-ggreen" : "text-gred"}`}
        >
          {status === "valid"
            ? "Valid certificate"
            : "This certificate has been revoked"}
        </p>
        <h1 className="mt-2 text-2xl font-semibold">
          {detailed ? recipient.name : initials(recipient.name)}
        </h1>
        {status === "revoked" && (
          <p className="mt-2 text-sm text-mute">
            {certificate.revokeReason || "This certificate is no longer valid."}
            {certificate.revokedAt
              ? ` Revoked ${issuedDate(certificate.revokedAt)}.`
              : ""}
          </p>
        )}
        {tokenValid && !linkVisible && (
          <p className="mt-2 text-sm text-mute">
            The recipient has chosen not to publish certificate details.
          </p>
        )}
        <h2 className="mt-5 text-lg font-medium">{eventTitle}</h2>
        <dl className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2">
          {rows.map(([key, label, value]) => (
            <div key={key} className="border-b border-border pb-3">
              <dt className="text-xs text-mute">{label}</dt>
              <dd className="mt-1 break-words text-sm font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        {certificate.replacedBy && (
          <p className="mt-4 text-sm text-mute">
            This certificate was replaced by a newer one:{" "}
            <Link
              className="text-gblue underline"
              href={`/verify/${encodeURIComponent(certificate.replacedBy)}`}
            >
              {certificate.replacedBy}
            </Link>
            .
          </p>
        )}
        <p className="mt-5 text-xs text-mute">
          Verified on{" "}
          {new Intl.DateTimeFormat("en", {
            dateStyle: "medium",
            timeZone: "UTC",
          }).format(new Date())}
          . Issued by GDG on Campus DBUU.
        </p>
        <VerifyActions
          certId={certificate.certId}
          event={eventTitle}
          allowDownload={Boolean(isOwner || isStaff)}
        />
        <p className="mt-4 text-xs text-mute">
          <a
            href={`mailto:gdgdbuu@gmail.com?subject=${encodeURIComponent(`Certificate issue ${certificate.certId}`)}`}
            className="underline"
          >
            Report a problem
          </a>
        </p>
      </section>
      {detailed && previewTemplate && status === "valid" && (
        <VerifyPreview
          template={previewTemplate}
          values={previewValues}
          allowDownload={Boolean(isOwner || isStaff)}
        />
      )}
    </main>
  );
}
