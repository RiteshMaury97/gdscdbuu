"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  EmailAuthProvider,
  getMultiFactorResolver,
  GoogleAuthProvider,
  multiFactor,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  signOut,
  TotpMultiFactorGenerator,
  type MultiFactorError,
  type MultiFactorInfo,
  type MultiFactorResolver,
  type TotpSecret,
  type User,
} from "firebase/auth";
import QRCode from "qrcode";
import { auth } from "@/lib/firebase";

type Props = { role: string };
type PendingAction = "step-up" | "enroll" | "unenroll";
type SessionView = {
  idHash: string;
  device: string;
  platform: string;
  createdAt: number;
  lastActivityAt: number;
  expiresAt: number;
  mfaEnabled: boolean;
  current: boolean;
};

function safeReturnPath() {
  const value = new URLSearchParams(window.location.search).get("returnTo");
  return value &&
    value.startsWith("/") &&
    !value.startsWith("//") &&
    !value.includes("\\")
    ? value
    : "/dashboard";
}

function totpFactor(factors: MultiFactorInfo[]) {
  return factors.find(
    (factor) => factor.factorId === TotpMultiFactorGenerator.FACTOR_ID,
  );
}

export default function SecuritySettings({ role }: Props) {
  const searchParams = useSearchParams();
  const [user, setUser] = useState<User | null>(null);
  const [factors, setFactors] = useState<MultiFactorInfo[]>([]);
  const [password, setPassword] = useState("");
  const [secret, setSecret] = useState<TotpSecret | null>(null);
  const [qrCode, setQrCode] = useState("");
  const [code, setCode] = useState("");
  const [resolver, setResolver] = useState<MultiFactorResolver | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(
    null,
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [sessions, setSessions] = useState<SessionView[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [sessionsError, setSessionsError] = useState("");
  const isAdmin = role === "admin" || role === "lead" || role === "superadmin";
  const totp = totpFactor(factors);

  const refreshFactors = useCallback((current: User | null) => {
    setUser(current);
    setFactors(current ? multiFactor(current).enrolledFactors : []);
  }, []);

  useEffect(() => onAuthStateChanged(auth, refreshFactors), [refreshFactors]);

  const loadSessions = useCallback(async () => {
    try {
      const response = await fetch("/api/auth/sessions", { cache: "no-store" });
      const result = (await response.json()) as { sessions?: SessionView[] };
      if (!response.ok) throw new Error("Could not load active sessions.");
      setSessions(Array.isArray(result.sessions) ? result.sessions : []);
      setSessionsError("");
    } catch {
      setSessionsError("Session information is temporarily unavailable.");
    } finally {
      setSessionsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  async function refreshServerSession(current: User) {
    const token = await current.getIdToken(true);
    const response = await fetch("/api/auth/session", {
      method: "POST",
      credentials: "same-origin",
      headers: { authorization: `Bearer ${token}` },
    });
    if (!response.ok)
      throw new Error("Your secure session could not be refreshed.");
  }

  async function beginEnrollment(current: User) {
    const session = await multiFactor(current).getSession();
    const newSecret = await TotpMultiFactorGenerator.generateSecret(session);
    const uri = newSecret.generateQrCodeUrl(
      current.email ?? "GDG DBUU member",
      "GDG on Campus DBUU",
    );
    setSecret(newSecret);
    setQrCode(await QRCode.toDataURL(uri, { width: 240, margin: 1 }));
    setMessage(
      "Scan the QR code with an authenticator app, then enter its current code.",
    );
  }

  async function performAfterReauth(action: PendingAction, current: User) {
    await refreshServerSession(current);
    if (action === "step-up") {
      window.location.replace(safeReturnPath());
      return;
    }
    if (action === "enroll") {
      await beginEnrollment(current);
      return;
    }
    const factor = totpFactor(multiFactor(current).enrolledFactors);
    if (!factor) throw new Error("No authenticator factor is enrolled.");
    await multiFactor(current).unenroll(factor);
    setFactors(multiFactor(current).enrolledFactors);
    setMessage(
      "Authenticator removed. Sign in again to refresh your security session.",
    );
  }

  async function startProtectedAction(action: PendingAction) {
    if (!user) {
      setError("Sign in again before changing security settings.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const providers = user.providerData.map(
        (provider) => provider.providerId,
      );
      if (providers.includes("google.com")) {
        await reauthenticateWithPopup(user, new GoogleAuthProvider());
      } else if (providers.includes("password") && password) {
        await reauthenticateWithCredential(
          user,
          EmailAuthProvider.credential(user.email ?? "", password),
        );
        setPassword("");
      } else {
        setError("Enter your current password, or sign in with Google again.");
        setBusy(false);
        return;
      }
      await performAfterReauth(action, user);
    } catch (cause) {
      if (
        cause &&
        typeof cause === "object" &&
        "code" in cause &&
        cause.code === "auth/multi-factor-auth-required"
      ) {
        try {
          setResolver(getMultiFactorResolver(auth, cause as MultiFactorError));
          setPendingAction(action);
          setMessage("Enter your existing authenticator code to continue.");
        } catch {
          setError(
            "This account needs an authenticator method supported by this page.",
          );
        }
      } else if (
        cause &&
        typeof cause === "object" &&
        "code" in cause &&
        cause.code === "auth/operation-not-allowed"
      ) {
        setError(
          "TOTP is not enabled for this Firebase Authentication project. Enable it in Firebase Authentication with Identity Platform.",
        );
      } else {
        setError(
          cause instanceof Error
            ? cause.message
            : "Could not verify your identity.",
        );
      }
    } finally {
      setBusy(false);
    }
  }

  async function resolveReauth(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const currentResolver = resolver;
    const hint = currentResolver?.hints.find(
      (factor) => factor.factorId === TotpMultiFactorGenerator.FACTOR_ID,
    );
    if (!currentResolver || !hint || !/^\d{6}$/.test(code)) {
      setError("Enter a valid six-digit authenticator code.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const credential = await currentResolver.resolveSignIn(
        TotpMultiFactorGenerator.assertionForSignIn(hint.uid, code),
      );
      const action = pendingAction;
      setResolver(null);
      setCode("");
      if (action) await performAfterReauth(action, credential.user);
    } catch {
      setError("That authenticator code was not accepted.");
    } finally {
      setBusy(false);
    }
  }

  async function finishEnrollment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !secret || !/^\d{6}$/.test(code)) {
      setError("Enter a valid six-digit authenticator code.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await multiFactor(user).enroll(
        TotpMultiFactorGenerator.assertionForEnrollment(secret, code),
        "Authenticator app",
      );
      setFactors(multiFactor(user).enrolledFactors);
      setSecret(null);
      setQrCode("");
      setCode("");
      setMessage(
        isAdmin
          ? "Authenticator enabled. Sign out and sign in again with its code before using administrator changes."
          : "Authenticator enabled for your next sign-in.",
      );
    } catch {
      setError(
        "That code was not accepted. Check your device time and try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function signOutForMfa() {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      await signOut(auth);
      window.location.replace("/login?next=%2Fsettings%2Fsecurity");
    } catch {
      setError("Could not sign out. Use the account menu and sign in again.");
      setBusy(false);
    }
  }

  async function revokeSession(sessionId: string) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/sessions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sessionId }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok)
        throw new Error(result.error ?? "Could not revoke session.");
      if (sessions.find((session) => session.idHash === sessionId)?.current) {
        await signOut(auth);
        window.location.replace("/login");
        return;
      }
      setMessage("Session revoked.");
      await loadSessions();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not revoke session.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function revokeAllSessions() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/sessions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ revokeAll: true }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok)
        throw new Error(result.error ?? "Could not revoke sessions.");
      await signOut(auth);
      window.location.replace("/login");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not revoke sessions.",
      );
      setBusy(false);
    }
  }

  return (
    <section className="mt-8 space-y-5">
      <div className="rounded-2xl border border-line bg-card p-5 sm:p-6">
        <h2 className="text-lg font-semibold text-ink">Authenticator app</h2>
        <p className="mt-2 max-w-2xl text-sm text-mute">
          Use a time-based one-time code at sign-in. Administrator role changes,
          suspensions, SSO client changes, and certificate token rotations also
          require a recent sign-in with a second factor.
        </p>
        {totp ? (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <p className="text-sm text-ggreen">Authenticator is enrolled.</p>
            <button
              type="button"
              onClick={() => void startProtectedAction("unenroll")}
              disabled={busy || (isAdmin && factors.length <= 1)}
              className="rounded-full border border-line px-4 py-2 text-sm text-ink disabled:opacity-50"
            >
              Remove authenticator
            </button>
            {isAdmin && factors.length <= 1 && (
              <span className="text-sm text-mute">
                Admins must keep at least one second factor enrolled.
              </span>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => void startProtectedAction("enroll")}
            disabled={busy}
            className="mt-4 rounded-full bg-gblue px-5 py-2.5 text-sm font-medium text-on-blue disabled:opacity-60"
          >
            Set up authenticator
          </button>
        )}
        {secret && qrCode && (
          <form onSubmit={finishEnrollment} className="mt-5 max-w-sm space-y-3">
            <Image
              src={qrCode}
              alt="Authenticator setup QR code"
              width={240}
              height={240}
              unoptimized
              className="rounded-xl border border-line bg-white p-2"
            />
            <label
              htmlFor="totp-enrollment-code"
              className="block text-sm font-medium text-ink"
            >
              Current authenticator code
            </label>
            <input
              id="totp-enrollment-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              value={code}
              onChange={(event) =>
                setCode(event.target.value.replace(/\D/g, ""))
              }
              className="w-full rounded-xl border border-line bg-card px-4 py-3 text-ink"
            />
            <button
              type="submit"
              disabled={busy || code.length !== 6}
              className="rounded-full bg-gblue px-5 py-2.5 text-sm font-medium text-on-blue disabled:opacity-60"
            >
              {busy ? "Verifying…" : "Confirm authenticator"}
            </button>
          </form>
        )}
        {user &&
          user.providerData.some(
            (provider) => provider.providerId === "password",
          ) && (
            <div className="mt-4 max-w-sm">
              <label
                htmlFor="security-current-password"
                className="block text-sm font-medium text-ink"
              >
                Current password for security changes
              </label>
              <input
                id="security-current-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="mt-1 w-full rounded-xl border border-line bg-card px-4 py-3 text-ink"
              />
            </div>
          )}
        {resolver && (
          <form onSubmit={resolveReauth} className="mt-4 max-w-sm space-y-3">
            <label
              htmlFor="security-mfa-code"
              className="block text-sm font-medium text-ink"
            >
              Existing authenticator code
            </label>
            <input
              id="security-mfa-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              value={code}
              onChange={(event) =>
                setCode(event.target.value.replace(/\D/g, ""))
              }
              className="w-full rounded-xl border border-line bg-card px-4 py-3 text-ink"
            />
            <button
              type="submit"
              disabled={busy || code.length !== 6}
              className="rounded-full bg-gblue px-5 py-2.5 text-sm font-medium text-on-blue disabled:opacity-60"
            >
              Verify identity
            </button>
          </form>
        )}
        {isAdmin && totp && searchParams.get("stepUp") === "required" && (
          <button
            type="button"
            onClick={() => void startProtectedAction("step-up")}
            disabled={busy}
            className="mt-4 rounded-full border border-line px-5 py-2.5 text-sm font-medium text-ink disabled:opacity-60"
          >
            Verify again and continue
          </button>
        )}
        {isAdmin && totp && message.startsWith("Authenticator enabled.") && (
          <button
            type="button"
            onClick={() => void signOutForMfa()}
            disabled={busy}
            className="mt-4 rounded-full border border-line px-5 py-2.5 text-sm font-medium text-ink disabled:opacity-60"
          >
            Sign out and sign in with MFA
          </button>
        )}
        {message && (
          <p role="status" className="mt-3 text-sm text-ggreen">
            {message}
          </p>
        )}
        {error && (
          <p role="alert" className="mt-3 text-sm text-gred">
            {error}
          </p>
        )}
      </div>
      <div className="rounded-2xl border border-line bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-ink">Active sessions</h2>
            <p className="mt-1 text-sm text-mute">
              Review browsers signed in to your account and revoke sessions you
              do not recognize.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void revokeAllSessions()}
            disabled={busy || sessionsLoading || sessions.length === 0}
            className="rounded-full border border-gred px-4 py-2 text-sm font-medium text-gred disabled:opacity-50"
          >
            Sign out all sessions
          </button>
        </div>
        {sessionsLoading ? (
          <p role="status" className="mt-4 text-sm text-mute">
            Loading sessions…
          </p>
        ) : sessionsError ? (
          <p role="alert" className="mt-4 text-sm text-gred">
            {sessionsError}
          </p>
        ) : sessions.length ? (
          <ul className="mt-4 divide-y divide-line">
            {sessions.map((session) => (
              <li
                key={session.idHash}
                className="flex flex-wrap items-center justify-between gap-3 py-4"
              >
                <div className="min-w-0">
                  <p className="font-medium text-ink">
                    {session.device}
                    {session.current ? " · This device" : ""}
                  </p>
                  <p className="mt-1 text-sm text-mute">
                    Last active{" "}
                    {new Date(session.lastActivityAt).toLocaleString()} · Signed
                    in {new Date(session.createdAt).toLocaleString()} ·{" "}
                    {session.mfaEnabled ? "MFA sign-in" : "No MFA claim"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void revokeSession(session.idHash)}
                  disabled={busy}
                  className="rounded-full border border-line px-4 py-2 text-sm text-ink disabled:opacity-50"
                >
                  Revoke
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-mute">
            No active sessions were found.
          </p>
        )}
      </div>
    </section>
  );
}
