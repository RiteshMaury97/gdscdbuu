"use client";
import { useEffect, useState } from "react";
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  type User,
} from "firebase/auth";
import { auth } from "@/lib/firebase";
import { isStrongInvitationPassword } from "@/lib/invitation-policy";

type Invitation =
  | {
      valid: true;
      state: "ready";
      email: string;
      name: string;
      title: string;
      platform: string;
    }
  | { valid: false; state: "invalid" | "expired" | "revoked" | "redeemed" };
export default function InvitationAcceptance({ token }: { token: string }) {
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [needsVerification, setNeedsVerification] = useState(false);
  useEffect(() => {
    let active = true;
    if (!token || token.length > 100) {
      setInvitation({ valid: false, state: "invalid" });
      return;
    }
    void fetch("/api/invitations/validate", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (response) =>
        response.ok
          ? ((await response.json()) as Invitation)
          : ({ valid: false, state: "invalid" } as Invitation),
      )
      .then((value) => {
        if (active) {
          setInvitation(value);
          if (value.valid) setEmail(value.email);
        }
      })
      .catch(() => {
        if (active) setInvitation({ valid: false, state: "invalid" });
      });
    return () => {
      active = false;
    };
  }, [token]);

  async function activate(user: User) {
    setBusy(true);
    setNotice("");
    try {
      await user.reload();
      if (!user.emailVerified) {
        await sendEmailVerification(user).catch(() => undefined);
        setNeedsVerification(true);
        setNotice(
          "Check your inbox and verify this email, then return here and choose Finish activation.",
        );
        return;
      }
      const idToken = await user.getIdToken(true);
      const response = await fetch("/api/invitations/redeem", {
        method: "POST",
        credentials: "same-origin",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ token }),
      });
      if (!response.ok)
        throw new Error("Invitation is invalid or unavailable.");
      const session = await fetch("/api/auth/session", {
        method: "POST",
        credentials: "same-origin",
        headers: { authorization: `Bearer ${idToken}` },
      });
      if (!session.ok)
        throw new Error(
          "Account activation succeeded, but sign-in could not finish. Sign in and open your profile.",
        );
      window.location.assign("/profile?onboarding=complete");
    } catch (error) {
      setNotice(
        error instanceof Error ? error.message : "Could not finish activation.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function createAccount() {
    setNotice("");
    if (!isStrongInvitationPassword(password)) {
      setNotice(
        "Use at least 12 characters with upper and lower case letters, a number and a symbol.",
      );
      return;
    }
    if (password !== confirmPassword) {
      setNotice("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const credential = await createUserWithEmailAndPassword(
        auth,
        email.trim(),
        password,
      );
      await sendEmailVerification(credential.user);
      setNeedsVerification(true);
      setNotice(
        "A verification email was sent. Verify it, then return here to finish activation.",
      );
    } catch {
      setNotice(
        "We couldn’t create an account with these details. If you already have an account, use the sign-in option below.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function signInExisting() {
    setBusy(true);
    setNotice("");
    try {
      const credential = await signInWithEmailAndPassword(
        auth,
        email.trim(),
        password,
      );
      await activate(credential.user);
    } catch {
      setNotice(
        "Sign-in could not be completed. Check your details or use Google with the invited email.",
      );
      setBusy(false);
    }
  }
  async function googleSignIn() {
    setBusy(true);
    setNotice("");
    try {
      const credential = await signInWithPopup(auth, new GoogleAuthProvider());
      await activate(credential.user);
    } catch {
      setNotice("Google sign-in could not be completed with this invitation.");
      setBusy(false);
    }
  }
  async function finishVerification() {
    const user = auth.currentUser;
    if (!user) {
      setNotice("Sign in with the invited account to continue.");
      return;
    }
    await activate(user);
  }
  return (
    <section className="mx-auto w-full max-w-xl px-4 py-12 sm:py-20">
      <div className="rounded-2xl border border-line bg-card p-6 sm:p-8">
        <p className="text-sm font-semibold text-gblue">GDG on Campus DBUU</p>
        <h1 className="mt-2 text-3xl font-semibold text-ink">
          Accept your invitation
        </h1>
        {invitation === null ? (
          <p role="status" className="mt-5 text-mute">
            Checking invitation…
          </p>
        ) : !invitation.valid ? (
          <p
            role="alert"
            className="mt-5 rounded-xl bg-wash p-4 text-sm text-mute"
          >
            {invitation.state === "expired"
              ? "This invitation has expired."
              : invitation.state === "revoked"
                ? "This invitation has been revoked."
                : invitation.state === "redeemed"
                  ? "This invitation has already been used."
                  : "This invitation is invalid or no longer active."}
          </p>
        ) : (
          <>
            <p className="mt-3 text-sm leading-6 text-mute">
              Welcome, {invitation.name}. You’re invited as {invitation.title}.
              Continue with{" "}
              <strong className="text-ink">{invitation.email}</strong>.
            </p>
            <label className="mt-6 block text-sm font-medium text-ink">
              Invited email
              <input
                type="email"
                value={email}
                readOnly
                className="mt-1 h-11 w-full rounded-xl border border-line bg-wash px-3"
              />
            </label>
            <label className="mt-4 block text-sm font-medium text-ink">
              Password
              <input
                type="password"
                autoComplete="new-password"
                minLength={12}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3"
              />
            </label>
            <p className="mt-1 text-xs text-mute">
              For a new account: 12 or more characters with upper and lower case
              letters, a number and a symbol.
            </p>
            <label className="mt-4 block text-sm font-medium text-ink">
              Confirm password
              <input
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3"
              />
            </label>
            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void createAccount()}
                className="rounded-full bg-gblue px-5 py-2.5 text-sm font-semibold text-on-blue disabled:opacity-60"
              >
                Create account
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void signInExisting()}
                className="rounded-full border border-line px-5 py-2.5 text-sm font-semibold text-ink disabled:opacity-60"
              >
                Sign in to existing account
              </button>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void googleSignIn()}
              className="mt-3 rounded-full border border-line px-5 py-2.5 text-sm font-semibold text-ink disabled:opacity-60"
            >
              Continue with Google
            </button>
            {needsVerification && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void finishVerification()}
                className="mt-3 ml-2 rounded-full border border-line px-5 py-2.5 text-sm font-semibold text-ink disabled:opacity-60"
              >
                Finish activation
              </button>
            )}
            {notice && (
              <p
                role="status"
                className="mt-4 rounded-xl bg-wash p-3 text-sm text-ink"
              >
                {notice}
              </p>
            )}
          </>
        )}
      </div>
    </section>
  );
}
