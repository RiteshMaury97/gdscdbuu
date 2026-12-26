import MemberShell from "./_components/MemberShell";
import { requireUser } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

export default async function MemberLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { uid, email, name, photoURL, role } = await requireUser();
  return (
    <MemberShell user={{ uid, email, name, photoURL, role }}>
      {children}
    </MemberShell>
  );
}
