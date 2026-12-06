import MemberShell from "./_components/MemberShell";
import { requireUser } from "@/lib/auth/server";

export default async function MemberLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();
  return <MemberShell user={user}>{children}</MemberShell>;
}
