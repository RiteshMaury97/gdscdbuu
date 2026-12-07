"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { useRouter } from "next/navigation";

export default function TeamModal({
  children,
  slug,
  previousSlug,
  nextSlug,
}: {
  children: ReactNode;
  slug: string;
  previousSlug?: string;
  nextSlug?: string;
}) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const opener =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const body = document.body;
    const root = document.documentElement;
    const oldBodyOverflow = body.style.overflow;
    const oldRootOverflow = root.style.overflow;
    const oldPadding = body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - root.clientWidth;
    body.style.overflow = "hidden";
    root.style.overflow = "hidden";
    if (scrollbarWidth > 0) body.style.paddingRight = `${scrollbarWidth}px`;
    closeRef.current?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        router.back();
        return;
      }
      if (event.key === "ArrowLeft" && previousSlug) {
        event.preventDefault();
        router.push(`/team/${previousSlug}`);
        return;
      }
      if (event.key === "ArrowRight" && nextSlug) {
        event.preventDefault();
        router.push(`/team/${nextSlug}`);
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );
      const first = focusable[0];
      const last = focusable.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      body.style.overflow = oldBodyOverflow;
      root.style.overflow = oldRootOverflow;
      body.style.paddingRight = oldPadding;
      requestAnimationFrame(() => opener?.focus());
    };
  }, [nextSlug, previousSlug, router, slug]);

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-overlay/60 p-0 sm:items-center sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) router.back();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="team-member-dialog-title"
        className="animate-team-modal relative max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl border border-line bg-card shadow-xl sm:max-w-3xl sm:rounded-3xl"
      >
        <button
          ref={closeRef}
          type="button"
          onClick={() => router.back()}
          aria-label="Close profile"
          className="absolute right-4 top-4 z-10 inline-flex size-10 items-center justify-center rounded-full border border-line bg-card text-ink hover:bg-wash focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gblue"
        >
          <X aria-hidden="true" className="size-5" />
        </button>
        {children}
      </div>
    </div>
  );
}
