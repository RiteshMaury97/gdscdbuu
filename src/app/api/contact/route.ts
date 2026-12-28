import { NextResponse } from "next/server";
import { checkPublicRateLimit } from "@/lib/mail/subscriptions";
import { MailSendError, sendMail } from "@/lib/mail/send";
import { contactEmail, contactInquiryForms, contactTopics } from "@/lib/data";
import {
  hasSameOrigin,
  readRequestBytes,
  requestIdentity,
} from "@/lib/request-security";

export const runtime = "nodejs";

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function textValue(value: FormDataEntryValue | null) {
  return typeof value === "string" ? value.trim() : "";
}

function validWebUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  if (!hasSameOrigin(request))
    return NextResponse.json({ error: "Request rejected." }, { status: 403 });

  const boundedBody = await readRequestBytes(request, 5_750_000);
  if (!boundedBody.ok)
    return NextResponse.json(
      {
        error:
          boundedBody.status === 413
            ? "Supporting proof must be 5 MB or smaller."
            : "Invalid form submission.",
      },
      { status: boundedBody.status },
    );

  let formData: FormData;
  try {
    const headers = new Headers(request.headers);
    headers.delete("content-length");
    formData = await new Request(request.url, {
      method: "POST",
      headers,
      body: boundedBody.bytes as BodyInit,
    }).formData();
  } catch {
    return NextResponse.json(
      { error: "Invalid form submission." },
      { status: 400 },
    );
  }

  if (textValue(formData.get("websiteConfirm")))
    return NextResponse.json({ message: "Your message has been sent." });

  const topicValue = textValue(formData.get("topic"));
  if (!(contactTopics as readonly string[]).includes(topicValue))
    return NextResponse.json(
      { error: "Choose an inquiry type and try again." },
      { status: 400 },
    );
  const topic = topicValue as keyof typeof contactInquiryForms;
  const inquiry = contactInquiryForms[topic];
  const allowedFields = new Set([
    "topic",
    "name",
    "email",
    "phone",
    "message",
    "consent",
    "websiteConfirm",
    ...inquiry.fields.map((field) => field.name),
  ]);
  if (
    [...formData.keys()].some((key) => !allowedFields.has(key)) ||
    ["topic", "name", "email", "phone", "message", "consent", "websiteConfirm"]
      .some((key) => formData.getAll(key).length > 1) ||
    inquiry.fields.some(
      (field) =>
        (field.kind !== "checkboxes" &&
          formData.getAll(field.name).length > 1) ||
        (field.kind === "checkboxes" &&
          new Set(formData.getAll(field.name)).size !==
            formData.getAll(field.name).length),
    )
  )
    return NextResponse.json(
      { error: "Invalid form submission." },
      { status: 400 },
    );
  const name = textValue(formData.get("name"));
  const email = textValue(formData.get("email"));
  const phone = textValue(formData.get("phone"));
  const message = textValue(formData.get("message"));
  const consent = textValue(formData.get("consent"));
  const commonValid =
    name.length >= 2 &&
    name.length <= 80 &&
    email.length <= 320 &&
    /^\S+@\S+\.\S+$/.test(email) &&
    phone.length >= 7 &&
    phone.length <= 30 &&
    /^[+()\d.\s-]+$/.test(phone) &&
    phone.replace(/\D/g, "").length >= 7 &&
    message.length >= 10 &&
    message.length <= 1000 &&
    consent === "yes";
  if (!commonValid)
    return NextResponse.json(
      {
        error:
          "Check the required contact details, message, and privacy consent, then try again.",
      },
      { status: 400 },
    );

  const answers: Array<[string, string]> = [];
  for (const field of inquiry.fields) {
    if (field.kind === "file") continue;
    const values =
      field.kind === "checkboxes"
        ? formData
            .getAll(field.name)
            .filter((value): value is string => typeof value === "string")
            .map((value) => value.trim())
        : [textValue(formData.get(field.name))];
    if (field.required && values.every((value) => !value))
      return NextResponse.json(
        { error: `Please answer “${field.label}”.` },
        { status: 400 },
      );
    if (field.kind === "select") {
      const selected = values[0];
      const options: readonly string[] = field.options;
      if (selected && !options.includes(selected))
        return NextResponse.json(
          { error: `Choose a valid answer for “${field.label}”.` },
          { status: 400 },
        );
    }
    if (field.kind === "checkboxes") {
      const options: readonly string[] = field.options;
      if (values.some((value) => !options.includes(value)))
        return NextResponse.json(
          { error: `Choose valid answers for “${field.label}”.` },
          { status: 400 },
        );
    }
    if (field.kind === "url" && values[0] && !validWebUrl(values[0]))
      return NextResponse.json(
        { error: `Enter a valid web address for “${field.label}”.` },
        { status: 400 },
      );
    for (const value of values)
      if (value.length > 1000)
        return NextResponse.json(
          { error: `Keep “${field.label}” under 1,000 characters.` },
          { status: 400 },
        );
    if (values.some(Boolean))
      answers.push([field.label, values.filter(Boolean).join(", ")]);
  }

  const proofValue = formData.get("supportingProof");
  if (proofValue && typeof proofValue === "string")
    return NextResponse.json(
      { error: "Invalid supporting proof file." },
      { status: 400 },
    );
  let attachment:
    | { filename: string; content: Buffer; contentType: string }
    | undefined;
  if (proofValue && typeof proofValue !== "string" && proofValue.size > 0) {
    const allowedTypes: Record<string, string> = {
      "application/pdf": ".pdf",
      "image/png": ".png",
      "image/jpeg": ".jpg",
      "image/webp": ".webp",
    };
    const extension = allowedTypes[proofValue.type];
    if (!extension || proofValue.size > 5 * 1024 * 1024)
      return NextResponse.json(
        { error: "Upload a PDF, PNG, JPG, or WebP file up to 5 MB." },
        { status: 400 },
      );
    const proofBytes = new Uint8Array(await proofValue.arrayBuffer());
    const startsWith = (signature: number[]) =>
      signature.every((byte, index) => proofBytes[index] === byte);
    const isPng =
      proofBytes.length >= 8 &&
      startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const isJpeg = startsWith([0xff, 0xd8, 0xff]);
    const isWebp =
      proofBytes.length >= 12 &&
      String.fromCharCode(...proofBytes.subarray(0, 4)) === "RIFF" &&
      String.fromCharCode(...proofBytes.subarray(8, 12)) === "WEBP";
    const isPdf = String.fromCharCode(...proofBytes.subarray(0, 5)) === "%PDF-";
    if (
      (proofValue.type === "application/pdf" && !isPdf) ||
      (proofValue.type === "image/png" && !isPng) ||
      (proofValue.type === "image/jpeg" && !isJpeg) ||
      (proofValue.type === "image/webp" && !isWebp)
    )
      return NextResponse.json(
        {
          error:
            "The uploaded file contents do not match the selected file type.",
        },
        { status: 400 },
      );
    const baseName = proofValue.name
      .replace(/[^a-zA-Z0-9._-]+/g, "_")
      .slice(0, 80);
    attachment = {
      filename: baseName.endsWith(extension)
        ? baseName
        : `supporting-proof${extension}`,
      content: Buffer.from(proofBytes),
      contentType: proofValue.type,
    };
  }

  const ip = requestIdentity(request);

  try {
    await checkPublicRateLimit(ip, "contact", 5, 60 * 60 * 1000);
    const detailText = answers
      .map(([label, value]) => `${label}: ${value}`)
      .join("\n");
    const safeName = escapeHtml(name);
    const safeEmail = escapeHtml(email);
    const safePhone = escapeHtml(phone);
    const safeMessage = escapeHtml(message).replaceAll("\n", "<br>");
    const detailHtml = answers
      .map(
        ([label, value]) =>
          `<p><strong>${escapeHtml(label)}:</strong> ${escapeHtml(value).replaceAll("\n", "<br>")}</p>`,
      )
      .join("");
    await sendMail({
      to: contactEmail,
      replyTo: email,
      subject: `[Contact] ${topic}: ${name.slice(0, 60).replace(/[\r\n]+/g, " ")}`,
      text: `New contact inquiry\n\nInquiry: ${topic}\nName: ${name}\nEmail: ${email}\nPhone: ${phone}\nPrivacy consent: yes\n\n${detailText}\n\n${inquiry.messageLabel}:\n${message}${attachment ? `\n\nSupporting proof attached: ${attachment.filename}` : ""}`,
      html: `<h2>New contact inquiry: ${escapeHtml(topic)}</h2><p><strong>Name:</strong> ${safeName}</p><p><strong>Email:</strong> ${safeEmail}</p><p><strong>Phone:</strong> ${safePhone}</p><p><strong>Privacy consent:</strong> Yes</p>${detailHtml}<h3>${escapeHtml(inquiry.messageLabel)}</h3><p>${safeMessage}</p>`,
      attachments: attachment ? [attachment] : undefined,
    });
    return NextResponse.json({ message: "Your inquiry has been sent." });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Too many requests"))
      return NextResponse.json(
        { error: "Too many messages. Please wait a while and try again." },
        { status: 429 },
      );
    if (error instanceof MailSendError) {
      console.error("Contact form email could not be delivered.", error.kind);
      return NextResponse.json(
        {
          error: `We couldn't send your message right now. Email ${contactEmail} instead.`,
        },
        { status: 503 },
      );
    }
    console.error("Contact form request failed.");
    return NextResponse.json(
      {
        error: `We couldn't send your message right now. Email ${contactEmail} instead.`,
      },
      { status: 503 },
    );
  }
}
