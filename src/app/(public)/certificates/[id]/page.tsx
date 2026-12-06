import type { Metadata } from "next";
import CertificateView from "./CertificateView";
export const metadata: Metadata = {
  title: "Certificate",
  description: "View and verify a GDG on Campus DBUU certificate.",
};
export default async function CertificatePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <CertificateView id={id} />;
}
