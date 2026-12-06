"use client";
import { useState } from "react";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import PageHead from "@/components/PageHead";

export default function Newsletter() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">(
    "idle",
  );

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setState("loading");
    try {
      await addDoc(collection(db, "subscribers"), {
        email,
        createdAt: serverTimestamp(),
      });
      setState("done");
      setEmail("");
    } catch {
      setState("error");
    }
  }

  return (
    <>
      <PageHead
        title="Newsletter"
        sub="One email a month: events, resources and opportunities."
      />
      <div className="mx-auto max-w-xl px-5 py-16">
        <form onSubmit={onSubmit} className="space-y-4">
          <label htmlFor="email" className="block font-medium">
            Email address
          </label>
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@dbuu.ac.in"
            className="w-full rounded-xl border border-black/20 px-4 py-3"
          />
          <button
            disabled={state === "loading"}
            className="rounded-full bg-gblue px-7 py-3 font-medium text-white hover:bg-gblue/90 disabled:opacity-60"
          >
            {state === "loading" ? "Subscribing…" : "Subscribe"}
          </button>
          <p role="status" className="min-h-6">
            {state === "done" && (
              <span className="text-ggreen">
                You’re subscribed. Watch your inbox.
              </span>
            )}
            {state === "error" && (
              <span className="text-gred">
                Could not subscribe. Check your connection and try again.
              </span>
            )}
          </p>
        </form>
      </div>
    </>
  );
}
