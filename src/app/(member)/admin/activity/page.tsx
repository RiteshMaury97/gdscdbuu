import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/server";
import { isSuperadmin } from "@/lib/admin-access";
import CentralActivityClient from "./_components/CentralActivityClient";

export const metadata: Metadata = { title: "Central activity" };
export const dynamic = "force-dynamic";

export default async function CentralActivityPage() {
  const actor = await requireUser();
  if (!isSuperadmin(actor.uid)) redirect("/forbidden");
  return <CentralActivityClient />;
}
