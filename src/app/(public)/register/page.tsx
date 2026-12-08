import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, verifySessionCookie } from "@/lib/auth/server";
import RegisterForm from "./_components/RegisterForm";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const session = await verifySessionCookie(
    (await cookies()).get(SESSION_COOKIE)?.value,
  );
  if (session) redirect("/dashboard");

  const { next = "/dashboard" } = await searchParams;
  const nextPath =
    next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\")
      ? next
      : "/dashboard";
  return <RegisterForm nextPath={nextPath} />;
}
