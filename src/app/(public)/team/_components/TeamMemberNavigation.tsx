"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function TeamMemberNavigation({
  previousSlug,
  nextSlug,
  keyboard = false,
}: {
  previousSlug?: string;
  nextSlug?: string;
  keyboard?: boolean;
}) {
  const router = useRouter();

  useEffect(() => {
    if (!keyboard) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === "ArrowLeft" && previousSlug) {
        event.preventDefault();
        router.push(`/team/${previousSlug}`);
      }
      if (event.key === "ArrowRight" && nextSlug) {
        event.preventDefault();
        router.push(`/team/${nextSlug}`);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [keyboard, nextSlug, previousSlug, router]);

  if (!previousSlug && !nextSlug) return null;
  return (
    <nav
      aria-label="Team member navigation"
      className="mt-8 flex items-center justify-between gap-4 border-t border-line pt-5"
    >
      {previousSlug ? (
        <Link
          href={`/team/${previousSlug}`}
          className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium text-gblue hover:bg-wash"
        >
          <ArrowLeft aria-hidden="true" className="size-4" /> Previous member
        </Link>
      ) : (
        <span />
      )}
      {nextSlug && (
        <Link
          href={`/team/${nextSlug}`}
          className="inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-medium text-gblue hover:bg-wash"
        >
          Next member <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      )}
    </nav>
  );
}
