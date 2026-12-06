"use client";
import { useEffect, useState } from "react";
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import { auth } from "@/lib/firebase";
import Brackets from "@/components/Brackets";

export default function Login() {
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState("");

  useEffect(() => onAuthStateChanged(auth, setUser), []);

  async function signIn() {
    setError("");
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch {
      setError("Sign-in failed. Allow pop-ups and try again.");
    }
  }

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center px-5 text-center">
      <Brackets className="h-12" />
      {user ? (
        <>
          <h1 className="mt-6 text-3xl font-semibold">
            Welcome, {user.displayName?.split(" ")[0]}
          </h1>
          <p className="mt-2 text-mute">{user.email}</p>
          <button
            onClick={() => signOut(auth)}
            className="mt-8 rounded-full border border-black/15 px-7 py-3 font-medium hover:bg-wash"
          >
            Log out
          </button>
        </>
      ) : (
        <>
          <h1 className="mt-6 text-3xl font-semibold">Log in to GDG DBUU</h1>
          <p className="mt-2 text-mute">
            Use your Google account to join events and access member resources.
          </p>
          <button
            onClick={signIn}
            className="mt-8 w-full rounded-full bg-gblue px-7 py-3 font-medium text-white hover:bg-gblue/90"
          >
            Continue with Google
          </button>
          <p role="alert" className="mt-3 min-h-6 text-gred">
            {error}
          </p>
        </>
      )}
    </div>
  );
}
