import { NextResponse } from "next/server";
import { checkPublicRateLimit } from "@/lib/mail/subscriptions";
import { MailSendError, sendMail } from "@/lib/mail/send";
import { contactEmail, contactTopics } from "@/lib/data";
import { getAdminFirestore } from "@/lib/auth/server";
import { FieldValue } from "firebase-admin/firestore";

export const runtime = "nodejs";

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export async function POST(request: Request) {
  let body: {
    topic?: unknown;
    name?: unknown;
    email?: unknown;
    message?: unknown;
    website?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  if (typeof body.website === "string" && body.website.trim())
    return NextResponse.json({ message: "Your message has been sent." });

  const topic = typeof body.topic === "string" ? body.topic : "";
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim() : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";

  if (
    !(contactTopics as readonly string[]).includes(topic) ||
    name.length < 2 ||
    name.length > 80 ||
    email.length > 320 ||
    !/^\S+@\S+\.\S+$/.test(email) ||
    message.length < 10 ||
    message.length > 1000
  ) {
    return NextResponse.json(
      { error: "Check your name, email and message, then try again." },
      { status: 400 },
    );
  }

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";

  try {
    await checkPublicRateLimit(ip, "contact", 5, 60 * 60 * 1000);
    await getAdminFirestore().collection("contactMessages").add({
      topic,
      name,
      email,
      message,
      status: "new",
      createdAt: FieldValue.serverTimestamp(),
    });
    const safeName = escapeHtml(name);
    const safeEmail = escapeHtml(email);
    const safeMessage = escapeHtml(message).replaceAll("\n", "<br>");
    try {
      await sendMail({
        to: contactEmail,
        replyTo: email,
        subject: `[Contact] ${topic}: ${name.slice(0, 60).replace(/[\r\n]+/g, " ")}`,
        text: `New contact message\n\nTopic: ${topic}\nName: ${name}\nEmail: ${email}\n\n${message}`,
        html: `<h2>New contact message</h2><p><strong>Topic:</strong> ${escapeHtml(topic)}</p><p><strong>Name:</strong> ${safeName}</p><p><strong>Email:</strong> ${safeEmail}</p><p>${safeMessage}</p>`,
      });
    } catch (error) {
      console.error(
        "Contact message was saved, but its email notification failed.",
        error instanceof MailSendError ? error.kind : "unknown",
      );
    }
    return NextResponse.json({ message: "Your message has been sent." });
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
