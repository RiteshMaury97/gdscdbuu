import type { Metadata } from "next";
import InvitationAcceptance from "./_components/InvitationAcceptance";

export const metadata: Metadata = { title: "Accept invitation" };
export default async function AcceptInvitationPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return <InvitationAcceptance token={token ?? ""} />;
}
