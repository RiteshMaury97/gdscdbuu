"use client";
import { useEffect, useState } from "react";
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  linkWithCredential,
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
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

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

  async function sendCode() {
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/invitations/send-code", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const result = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!response.ok)
        throw new Error(
          result?.error || "Could not send the verification code.",
        );
      setCodeSent(true);
      setCode("");
      setNotice(
        `A six-digit code was sent to ${email}. It expires in 10 minutes.`,
      );
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Could not send the verification code.",
      );
    } finally {
      setBusy(false);
    }
  }

  function validateActivation() {
    if (!codeSent) {
      setNotice("Send a verification code to the invited email first.");
      return false;
    }
    if (!/^\d{6}$/.test(code)) {
      setNotice("Enter the six-digit code from your email.");
      return false;
    }
    if (!isStrongInvitationPassword(password)) {
      setNotice(
        "Use at least 12 characters with upper and lower case letters, a number and a symbol.",
      );
      return false;
    }
    if (password !== confirmPassword) {
      setNotice("Passwords do not match.");
      return false;
    }
    return true;
  }

  async function activate(user: User) {
    if ((user.email ?? "").trim().toLowerCase() !== email.trim().toLowerCase())
      throw new Error("Sign in with the invited email address to continue.");
    const idToken = await user.getIdToken(true);
    const response = await fetch("/api/invitations/redeem", {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ token, code }),
    });
    const result = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    if (!response.ok)
      throw new Error(
        result?.error || "Invitation activation could not be completed.",
      );

    const verifiedToken = await user.getIdToken(true);
    const session = await fetch("/api/auth/session", {
      method: "POST",
      credentials: "same-origin",
      headers: { authorization: `Bearer ${verifiedToken}` },
    });
    if (!session.ok)
      throw new Error(
        "Account activation succeeded, but sign-in could not finish. Sign in and open your profile.",
      );
    window.location.assign("/profile?onboarding=complete");
  }

  async function activateWithPassword() {
    setNotice("");
    if (!validateActivation()) return;
    setBusy(true);
    try {
      let user = auth.currentUser;
      if (!user || (user.email ?? "").toLowerCase() !== email.toLowerCase()) {
        try {
          user = (await createUserWithEmailAndPassword(auth, email, password))
            .user;
        } catch (error) {
          if ((error as { code?: string }).code !== "auth/email-already-in-use")
            throw error;
          user = (await signInWithEmailAndPassword(auth, email, password)).user;
        }
      } else if (
        !user.providerData.some(
          (provider) => provider.providerId === "password",
        )
      ) {
        await linkWithCredential(
          user,
          EmailAuthProvider.credential(email, password),
        );
      }
      await activate(user);
    } catch (error) {
      const codeValue = (error as { code?: string }).code;
      setNotice(
        codeValue === "auth/wrong-password" ||
          codeValue === "auth/invalid-credential"
          ? "That email already has an account. Enter its current password or continue with Google."
          : error instanceof Error
            ? error.message
            : "Could not activate this account.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function activateWithGoogle() {
    setNotice("");
    if (!validateActivation()) return;
    setBusy(true);
    try {
      const user = (await signInWithPopup(auth, new GoogleAuthProvider())).user;
      if ((user.email ?? "").toLowerCase() !== email.toLowerCase())
        throw new Error(
          "Choose the Google account that matches the invited email.",
        );
      try {
        await linkWithCredential(
          user,
          EmailAuthProvider.credential(email, password),
        );
      } catch (error) {
        if (
          (error as { code?: string }).code !== "auth/provider-already-linked"
        )
          throw error;
      }
      await activate(user);
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Google account activation failed.",
      );
    } finally {
      setBusy(false);
    }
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
              Permanent password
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
              Use at least 12 characters with upper and lower case letters, a
              number and a symbol.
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
                onClick={() => void sendCode()}
                className="rounded-full border border-line px-5 py-2.5 text-sm font-semibold text-ink disabled:opacity-60"
              >
                {codeSent ? "Send another code" : "Send verification code"}
              </button>
            </div>
            {codeSent && (
              <>
                <label className="mt-4 block text-sm font-medium text-ink">
                  Email verification code
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    value={code}
                    onChange={(event) =>
                      setCode(event.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    className="mt-1 h-11 w-full rounded-xl border border-line bg-paper px-3 tracking-[0.3em]"
                  />
                </label>
                <div className="mt-5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void activateWithPassword()}
                    className="rounded-full bg-gblue px-5 py-2.5 text-sm font-semibold text-on-blue disabled:opacity-60"
                  >
                    Activate account
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void activateWithGoogle()}
                    className="rounded-full border border-line px-5 py-2.5 text-sm font-semibold text-ink disabled:opacity-60"
                  >
                    Continue with Google and set password
                  </button>
                </div>
              </>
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
