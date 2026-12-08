"use client";

import { useState } from "react";

export default function EventShareButton({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);

  async function share() {
    if (navigator.share) {
      await navigator.share({ url }).catch(() => undefined);
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => void share()}
      className="rounded-2xl border border-line px-3 py-3 text-center text-sm transition-colors hover:bg-wash"
    >
      {copied ? "Link copied" : "Share"}
    </button>
  );
}
