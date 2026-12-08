import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, verifySessionCookie } from "@/lib/auth/server";
import ForgotPasswordForm from "./_components/ForgotPasswordForm";

export const metadata = { title: "Forgot password" };

export default async function ForgotPasswordPage() {
  const session = await verifySessionCookie(
    (await cookies()).get(SESSION_COOKIE)?.value,
  );
  if (session) redirect("/dashboard");

  return <ForgotPasswordForm />;
}
