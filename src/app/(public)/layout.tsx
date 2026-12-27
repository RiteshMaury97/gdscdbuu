import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { cookies } from "next/headers";
import {
  activeSessionCookieName,
  verifySessionCookie,
} from "@/lib/auth/server";

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <Navbar
        initialUser={await verifySessionCookie(
          (await cookies()).get(activeSessionCookieName())?.value,
        )}
      />
      <main className="mx-auto w-full max-w-7xl flex-1">{children}</main>
      <Footer />
    </div>
  );
}
