import { randomBytes } from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { verifyRequestUser, getAdminFirestore } from "@/lib/auth/server";
import { isSuperadmin } from "@/lib/admin-access";
import { serverEnv } from "@/lib/env";
import type {
  CertificateField,
  CertificateTemplate,
} from "@/lib/certificates/types";
import { createQrField } from "@/lib/certificates/types";
import { qrColorPassesContrast } from "@/lib/certificates/render";
import { DEFAULT_CERTIFICATE_PUBLIC_FIELDS } from "@/lib/certificates/privacy";
import { sendMail } from "@/lib/mail/send";
import { checkRateLimit } from "@/lib/rate-limit.server";
import { hasSameOrigin, readJsonBody, requestIdentity } from "@/lib/request-security";
import {
  hasSecondFactor,
  isRecentAuthentication,
} from "@/lib/auth/security-policy";

export const runtime = "nodejs";

function canonicalSiteUrl() {
  const value = serverEnv("NEXT_PUBLIC_SITE_URL")?.trim();
  if (!value)
    throw new Error("Set NEXT_PUBLIC_SITE_URL before issuing certificates.");
  const url = new URL(value);
  if (url.protocol !== "https:" && url.hostname !== "localhost") {
    throw new Error("NEXT_PUBLIC_SITE_URL must use HTTPS.");
  }
  if (url.hostname === "localhost" && serverEnv("NODE_ENV") === "production") {
    throw new Error(
      "Set NEXT_PUBLIC_SITE_URL to the production domain before issuing certificates.",
    );
  }
  return url.origin;
}

function withQr(template: CertificateTemplate): CertificateField[] {
  const fields = Array.isArray(template.fields) ? [...template.fields] : [];
  if (!fields.some((field) => field.type === "qr"))
    fields.push(createQrField(fields.length));
  return fields.map((field) =>
    field.type !== "qr"
      ? field
      : {
          ...field,
          w: Math.max(9, field.w),
          h: Math.max(9, field.w),
          qrForeground: qrColorPassesContrast(field.qrForeground ?? "#202124")
            ? (field.qrForeground ?? "#202124")
            : "#202124",
          qrErrorCorrection: field.qrBracketsLogo
            ? "H"
            : (field.qrErrorCorrection ?? "Q"),
        },
  );
}

export async function POST(request: Request) {
  if (!hasSameOrigin(request))
    return NextResponse.json({ error: "Request rejected." }, { status: 403 });
  const sessionUser = await verifyRequestUser(request);
  if (!sessionUser)
    return NextResponse.json(
      { error: "Sign in to issue certificates." },
      { status: 401 },
    );
  const roleDoc = await getAdminFirestore()
    .doc(`platforms/gdg/userAccess/${sessionUser.uid}`)
    .get();
  const role = isSuperadmin(sessionUser.uid)
    ? "admin"
    : String(roleDoc.data()?.organizations?.gdg?.role ?? "member");
  if (role !== "admin" && role !== "lead")
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (
    !isRecentAuthentication(sessionUser.auth_time) ||
    !hasSecondFactor(sessionUser.firebase?.sign_in_second_factor)
  )
    return NextResponse.json(
      {
        error: "Recent sign-in with MFA is required to issue certificates.",
        stepUpUrl: "/settings/security?stepUp=required",
      },
      { status: 403 },
    );
  try {
    const [uidAllowed, ipAllowed] = await Promise.all([
      checkRateLimit({
        prefix: "gdg:v1:certificate-issue-uid",
        identifier: sessionUser.uid,
        maximum: 20,
        windowMs: 60 * 60_000,
        algorithm: "sliding",
      }),
      checkRateLimit({
        prefix: "gdg:v1:certificate-issue-ip",
        identifier: requestIdentity(request),
        maximum: 40,
        windowMs: 60 * 60_000,
        algorithm: "sliding",
      }),
    ]);
    if (!uidAllowed || !ipAllowed)
      return NextResponse.json(
        { error: "Too many certificate issuance requests. Try again later." },
        { status: 429, headers: { "Retry-After": "3600" } },
      );
    const origin = canonicalSiteUrl();
    const parsedBody = await readJsonBody(request, 64 * 1024);
    if (!parsedBody.ok)
      return NextResponse.json(
        { error: "Certificate request is invalid or too large." },
        { status: parsedBody.status },
      );
    const body = parsedBody.value as {
      templateId?: string;
      recipient?: {
        name?: string;
        email?: string;
        enrollmentNo?: string;
        course?: string;
        branch?: string;
        year?: string | number;
        uid?: string;
        role?: string;
        achievement?: string;
      };
      event?: {
        title?: string;
        type?: string;
        date?: string;
        venue?: string;
        id?: string;
      };
      role?: string;
      achievement?: string;
      issuer?: string;
      issuerDesignation?: string;
      supersedes?: string;
      publicFields?: string[];
      sendEmail?: boolean;
    };
    const person = body.recipient ?? {};
    const event = body.event ?? {};
    if (
      !body.templateId ||
      !person.name?.trim() ||
      !event.title?.trim() ||
      !event.date
    ) {
      return NextResponse.json(
        { error: "Recipient, event and template are required." },
        { status: 400 },
      );
    }
    const recipientName = person.name.trim();
    const eventTitle = event.title.trim();
    const eventDate = event.date;
    const db = getAdminFirestore();
    const templateSnap = await db
      .doc(`platforms/gdg/certificateTemplates/${body.templateId}`)
      .get();
    if (!templateSnap.exists)
      return NextResponse.json(
        { error: "Certificate template not found." },
        { status: 404 },
      );
    const template = {
      id: templateSnap.id,
      ...templateSnap.data(),
    } as CertificateTemplate;
    const fields = withQr(template);
    const verificationToken = randomBytes(24).toString("base64url");
    const counterRef = db.doc("platforms/gdg/counters/certificates");
    const profileRef = person.uid
      ? db.doc(`platforms/gdg/users/${person.uid}`)
      : null;
    let certId = "";
    let verifyUrl = "";
    await db.runTransaction(async (transaction) => {
      const counter = await transaction.get(counterRef);
      const supersededRef = body.supersedes
        ? db.doc(`platforms/gdg/certificates/${body.supersedes}`)
        : null;
      const supersededSnapshot = supersededRef
        ? await transaction.get(supersededRef)
        : null;
      if (body.supersedes && !supersededSnapshot?.exists)
        throw new Error("The certificate being replaced could not be found.");
      const nextNumber = Number(counter.data()?.lastNumber ?? 0) + 1;
      const year = new Date(`${eventDate}T00:00:00Z`).getUTCFullYear();
      certId = `GDG-DBUU-${year}-${String(nextNumber).padStart(5, "0")}`;
      verifyUrl = `${origin}/verify/${encodeURIComponent(certId)}?k=${encodeURIComponent(verificationToken)}`;
      const certRef = db.doc(`platforms/gdg/certificates/${certId}`);
      const recipientYear =
        person.year === undefined || person.year === ""
          ? undefined
          : Number(person.year);
      const recipient = {
        ...(person.uid ? { uid: person.uid } : {}),
        name: recipientName,
        ...(person.email ? { email: person.email.trim() } : {}),
        ...(person.enrollmentNo
          ? { enrollmentNo: person.enrollmentNo.trim() }
          : {}),
        ...(person.course ? { course: person.course.trim() } : {}),
        ...(person.branch ? { branch: person.branch.trim() } : {}),
        ...(recipientYear !== undefined &&
        Number.isInteger(recipientYear) &&
        recipientYear >= 1 &&
        recipientYear <= 8
          ? { year: recipientYear }
          : {}),
        college: "Dev Bhoomi Uttarakhand University",
      };
      const certificate = {
        certId,
        token: verificationToken,
        templateId: templateSnap.id,
        recipientName: recipient.name,
        ...(recipient.uid ? { recipientUid: recipient.uid } : {}),
        ...(recipient.email ? { recipientEmail: recipient.email } : {}),
        ...(recipient.enrollmentNo
          ? { enrollmentNo: recipient.enrollmentNo }
          : {}),
        ...(recipient.course ? { course: recipient.course } : {}),
        college: recipient.college,
        event: eventTitle,
        role: person.role?.trim() || body.role?.trim() || "Participant",
        date: eventDate,
        issuer: body.issuer?.trim() || "Chapter Lead",
        status: "valid",
        issuedBy: sessionUser.uid,
        createdAt: FieldValue.serverTimestamp(),
        issuedAt: FieldValue.serverTimestamp(),
        recipient,
        eventRecord: {
          ...(event.id ? { id: event.id } : {}),
          title: eventTitle,
          ...(event.type ? { type: event.type } : {}),
          date: eventDate,
          ...(event.venue ? { venue: event.venue } : {}),
          organizer: "GDG on Campus DBUU",
        },
        achievement:
          person.achievement?.trim() || body.achievement?.trim() || "",
        issuerRecord: {
          name: body.issuer?.trim() || "Chapter Lead",
          designation: body.issuerDesignation?.trim() || "Chapter Lead",
        },
        templateSnapshot: {
          imageUrl: template.image?.url ?? template.imageUrl,
          ...(template.image ? { image: template.image } : {}),
          width: template.width,
          height: template.height,
          fields,
        },
        publicFields: body.publicFields
          ? body.publicFields.filter(
              (field) =>
                DEFAULT_CERTIFICATE_PUBLIC_FIELDS.includes(field) &&
                (
                  template.publicFields ?? DEFAULT_CERTIFICATE_PUBLIC_FIELDS
                ).includes(field),
            )
          : [...(template.publicFields ?? DEFAULT_CERTIFICATE_PUBLIC_FIELDS)],
        stats: { scans: 0 },
        version: Number(supersededSnapshot?.data()?.version ?? 0) + 1,
        ...(body.supersedes ? { supersedes: body.supersedes } : {}),
      };
      transaction.set(counterRef, {
        lastNumber: nextNumber,
        updatedAt: FieldValue.serverTimestamp(),
      });
      transaction.create(certRef, certificate);
      if (supersededRef && supersededSnapshot?.exists) {
        transaction.update(supersededRef, {
          status: "revoked",
          revokedAt: FieldValue.serverTimestamp(),
          revokedBy: sessionUser.uid,
          revokeReason: `Replaced by ${certId}.`,
          replacedBy: certId,
        });
      }
      if (profileRef) {
        transaction.set(
          profileRef,
          {
            certificates: FieldValue.arrayUnion({
              title: eventTitle,
              date: eventDate,
              url: `/certificates/${encodeURIComponent(certId)}`,
              certId,
            }),
          },
          { merge: true },
        );
      }
    });
    let emailStatus: "not_requested" | "missing_address" | "sent" | "failed" =
      "not_requested";
    let emailError: string | undefined;
    if (body.sendEmail) {
      if (!person.email?.trim()) {
        emailStatus = "missing_address";
      } else {
        const escapeHtml = (value: string) =>
          value.replace(
            /[&<>"']/g,
            (character) =>
              ({
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;",
              })[character]!,
          );
        try {
          await sendMail({
            to: person.email.trim(),
            subject: `Your certificate for ${eventTitle}`,
            text: `Hi ${recipientName},\n\nYour certificate for ${eventTitle} has been issued. View and verify it here: ${verifyUrl}\n\nCertificate ID: ${certId}\n\nGDG on Campus DBUU`,
            html: `<p>Hi ${escapeHtml(recipientName)},</p><p>Your certificate for <strong>${escapeHtml(eventTitle)}</strong> has been issued.</p><p><a href="${escapeHtml(verifyUrl)}">View and verify your certificate</a></p><p>Certificate ID: ${escapeHtml(certId)}</p><p>GDG on Campus DBUU</p>`,
          });
          emailStatus = "sent";
        } catch (error) {
          console.error("Certificate email delivery failed", error);
          emailStatus = "failed";
          emailError =
            error instanceof Error
              ? error.message
              : "Certificate email could not be sent.";
        }
      }
    }
    return NextResponse.json({
      certId,
      verifyUrl,
      fields,
      emailStatus,
      ...(emailError ? { emailError } : {}),
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not issue certificate.";
    const status = message.includes("NEXT_PUBLIC_SITE_URL") ? 503 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
