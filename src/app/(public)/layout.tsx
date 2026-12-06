import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySessionCookie } from "@/lib/auth/server";

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <Navbar initialUser={await verifySessionCookie((await cookies()).get(SESSION_COOKIE)?.value)} />
      <main>{children}</main>
      <Footer />
    </>
  );
}
