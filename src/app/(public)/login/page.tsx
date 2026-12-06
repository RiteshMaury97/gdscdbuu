import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, verifySessionCookie } from "@/lib/auth/server";
import LoginForm from "./_components/LoginForm";

export default async function LoginPage() {
  const session = await verifySessionCookie((await cookies()).get(SESSION_COOKIE)?.value);
  if (session) redirect("/dashboard");
  return <LoginForm />;
}
