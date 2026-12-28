"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import styles from "./NotFoundExperience.module.css";

export type NotFoundPageLink = {
  label: string;
  href: string;
};

export default function NotFoundExperience({
  pages,
}: {
  pages: NotFoundPageLink[];
}) {
  const [query, setQuery] = useState("");
  const [spinningDigit, setSpinningDigit] = useState<number | null>(null);
  const [status, setStatus] = useState("");
  const results = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return pages.slice(0, 4);
    return pages.filter(
      (page) =>
        page.label.toLowerCase().includes(term) ||
        page.href.toLowerCase().includes(term),
    );
  }, [pages, query]);

  async function copyBrokenLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setStatus("Broken link copied. Send it to your chapter web team.");
    } catch {
      setStatus(
        "Could not copy the link. You can copy it from the address bar.",
      );
    }
  }

  return (
    <main className="flex min-h-[70vh] items-center justify-center px-4 py-12 sm:px-6 sm:py-16">
      <section className="w-full max-w-xl rounded-3xl border border-line bg-card p-5 text-center shadow-sm sm:p-8">
        <div
          aria-hidden="true"
          className="mb-7 grid h-1.5 grid-cols-4 overflow-hidden rounded-full"
        >
          <span className="bg-gblue" />
          <span className="bg-gred" />
          <span className="bg-gyellow" />
          <span className="bg-ggreen" />
        </div>
        <p className="text-xs font-semibold uppercase tracking-[.16em] text-gblue">
          GDG on Campus DBUU
        </p>
        <div className={`${styles.digits} mt-5`} role="group" aria-label="Error 404">
          {["4", "0", "4"].map((digit, index) => (
            <button
              key={`${digit}-${index}`}
              type="button"
              className={`${styles.digit} ${spinningDigit === index ? styles.spin : ""}`}
              aria-label={`Animate ${digit}`}
              onClick={() => {
                if (
                  window.matchMedia("(prefers-reduced-motion: reduce)").matches
                ) {
                  setSpinningDigit(null);
                  return;
                }
                setSpinningDigit(index);
              }}
              onAnimationEnd={() => setSpinningDigit(null)}
            >
              {digit}
            </button>
          ))}
        </div>
        <h1 className="mt-5 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          Page not found
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-mute sm:text-base">
          That page may have moved or no longer exists. Search for the page you
          wanted.
        </p>

        <label className="mt-6 block text-left text-sm font-medium text-ink">
          Search pages
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Try events, team or certificates"
            className="mt-1.5 w-full rounded-full border border-line bg-card px-4 py-3 text-ink placeholder:text-mute"
          />
        </label>
        <ul className="mt-3 space-y-1 text-left">
          {results.length ? (
            results.map((page) => (
              <li key={page.href}>
                <Link
                  href={page.href}
                  className="block rounded-xl px-4 py-2.5 text-sm font-medium text-ink hover:bg-wash"
                >
                  {page.label}
                  <span className="ml-2 text-xs font-normal text-mute">
                    {page.href}
                  </span>
                </Link>
              </li>
            ))
          ) : (
            <li className="rounded-xl px-4 py-2.5 text-sm text-mute">
              No matching pages. Try another search.
            </li>
          )}
        </ul>

        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-full bg-gblue px-5 py-2.5 text-sm font-semibold text-on-blue hover:opacity-90"
          >
            Go to home
          </Link>
          <button
            type="button"
            onClick={() => window.history.back()}
            className="min-h-11 rounded-full border border-line px-5 py-2.5 text-sm font-semibold text-ink hover:bg-wash"
          >
            Go back
          </button>
          <button
            type="button"
            onClick={() => void copyBrokenLink()}
            className="min-h-11 rounded-full border border-line px-5 py-2.5 text-sm font-semibold text-ink hover:bg-wash"
          >
            Copy broken link
          </button>
        </div>
        <p role="status" className="mt-4 min-h-5 text-xs text-mute">
          {status || ""}
        </p>
      </section>
    </main>
  );
}
