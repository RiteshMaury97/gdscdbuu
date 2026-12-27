import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  activeSessionCookieName,
  verifySessionCookie,
} from "@/lib/auth/server";
import LoginForm from "./_components/LoginForm";

export default async function LoginPage() {
  const session = await verifySessionCookie(
    (await cookies()).get(activeSessionCookieName())?.value,
  );
  if (session) redirect("/dashboard");
  return <LoginForm />;
}
