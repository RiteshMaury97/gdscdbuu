import type { Metadata } from "next";
import VerifyCertificate from "./VerifyCertificate";
export const metadata: Metadata = {
  title: "Verify certificate",
  description: "Verify a GDG on Campus DBUU certificate.",
};
export default async function VerifyPage({
  params,
}: {
  params: Promise<{ certId: string }>;
}) {
  const { certId } = await params;
  return <VerifyCertificate certId={certId} />;
}
