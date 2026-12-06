import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/server";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireRole(["admin", "lead"]);
  if (!user) redirect("/forbidden");
  return children;
}
