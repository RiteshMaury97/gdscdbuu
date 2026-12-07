"use client";

import ErrorState from "@/components/ErrorState";
import "./globals.css";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="bg-paper font-sans text-ink antialiased">
        <ErrorState onRetry={reset} />
      </body>
    </html>
  );
}
