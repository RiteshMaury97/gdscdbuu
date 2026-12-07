import "server-only";
import nodemailer from "nodemailer";
import type { Transporter } from "nodemailer";
import { serverEnv } from "@/lib/env";

let transporter: Transporter | undefined;
export function getMailTransport() {
  if (transporter) return transporter;
  const user = serverEnv("GMAIL_USER");
  const pass = serverEnv("GMAIL_APP_PASSWORD")?.replace(/\s/g, "");
  if (!user || !pass)
    throw new Error(
      "Gmail SMTP is not configured. Set GMAIL_USER and GMAIL_APP_PASSWORD.",
    );
  transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    pool: true,
    maxConnections: 1,
    maxMessages: 100,
    auth: { user, pass },
  });
  return transporter;
}
