"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { auth } from "@/lib/firebase";

export default function DocumentAcceptanceForm({
  type,
  documentId,
  versionId,
  contentHash,
  acceptedAt,
}: {
  type: "legal" | "offer-letter";
  documentId: string;
  versionId: string;
  contentHash: string;
  acceptedAt: string;
}) {
  const router = useRouter();
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function accept() {
    if (!consent) {
      setMessage(
        "Check the consent box after reviewing the complete document.",
      );
      return;
    }
    const user = auth.currentUser;
    if (!user) {
      setMessage("Sign in again before recording your acceptance.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const token = await user.getIdToken(true);
      const response = await fetch("/api/documents/accept", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          type,
          documentId,
          versionId,
          contentHash,
          consent,
        }),
      });
      const result = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!response.ok)
        throw new Error(result?.error || "Acceptance could not be recorded.");
      setMessage(
        "Your acceptance was recorded with the document version and timestamp.",
      );
      router.refresh();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Acceptance could not be recorded.",
      );
    } finally {
      setBusy(false);
    }
  }
  if (acceptedAt)
    return (
      <p
        role="status"
        className="rounded-xl border border-line bg-wash p-4 text-sm text-ggreen"
      >
        Accepted on{" "}
        {new Date(acceptedAt).toLocaleString("en-IN", {
          timeZone: "UTC",
          timeZoneName: "short",
        })}
        .
      </p>
    );
  return (
    <div className="space-y-3 rounded-2xl border border-line bg-card p-5">
      <label className="flex items-start gap-3 text-sm leading-6 text-ink">
        <input
          type="checkbox"
          checked={consent}
          onChange={(event) => setConsent(event.target.checked)}
          className="mt-1 accent-gblue"
        />
        <span>
          I have reviewed the complete document shown above and explicitly agree
          to this version.
        </span>
      </label>
      <p className="text-xs leading-5 text-mute">
        This records an electronic acceptance with your account and the document
        version. It is not a claim of a legally valid electronic signature in
        every jurisdiction.
      </p>
      <button
        type="button"
        disabled={busy || !consent}
        onClick={() => void accept()}
        className="rounded-full bg-gblue px-5 py-2.5 text-sm font-semibold text-on-blue disabled:opacity-60"
      >
        {busy
          ? "Recording…"
          : type === "offer-letter"
            ? "Accept offer letter"
            : "Accept this version"}
      </button>
      {message && (
        <p role="status" className="text-sm text-mute">
          {message}
        </p>
      )}
    </div>
  );
}
