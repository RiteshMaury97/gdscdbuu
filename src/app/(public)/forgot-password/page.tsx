import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  activeSessionCookieName,
  verifySessionCookie,
} from "@/lib/auth/server";
import ForgotPasswordForm from "./_components/ForgotPasswordForm";

export const metadata = { title: "Forgot password" };

export default async function ForgotPasswordPage() {
  const session = await verifySessionCookie(
    (await cookies()).get(activeSessionCookieName())?.value,
  );
  if (session) redirect("/dashboard");

  return <ForgotPasswordForm />;
}
