"use client";
import { useEffect, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { auth } from "@/lib/firebase";
import { isCertificateAdmin } from "@/lib/certificates/auth";

export default function AdminGate({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<"loading" | "allowed" | "denied">(
    "loading",
  );
  const router = useRouter();
  useEffect(
    () =>
      onAuthStateChanged(auth, async (user: User | null) => {
        if (!user) {
          router.replace(
            `/login?next=${encodeURIComponent(location.pathname)}`,
          );
          return;
        }
        try {
          setState((await isCertificateAdmin(user)) ? "allowed" : "denied");
        } catch {
          setState("denied");
        }
      }),
    [router],
  );
  if (state === "loading")
    return (
      <div
        className="mx-auto max-w-5xl px-5 py-20 text-center text-mute"
        role="status"
      >
        Checking administrator access…
      </div>
    );
  if (state === "denied")
    return (
      <div className="mx-auto max-w-5xl px-5 py-20 text-center">
        <h1 className="text-2xl font-semibold">
          Administrator access required
        </h1>
        <p className="mt-2 text-mute">
          This area is available to chapter leads and admins.
        </p>
        <Link className="mt-5 inline-block text-gblue" href="/">
          Return to home
        </Link>
      </div>
    );
  return <>{children}</>;
}
