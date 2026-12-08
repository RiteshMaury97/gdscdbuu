"use client";

import { useEffect, useRef } from "react";
import Brackets from "@/components/Brackets";
import { mountGdgLogo } from "./gdg-logo-3d";

export default function GdgLogo3D({
  className = "h-full w-full",
}: {
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const fallbackRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const fallback = fallbackRef.current;
    if (!container) return;

    try {
      const cleanup = mountGdgLogo(container);
      fallback?.setAttribute("hidden", "");
      return () => {
        cleanup();
        fallback?.removeAttribute("hidden");
      };
    } catch {
      fallback?.removeAttribute("hidden");
    }
  }, []);

  return (
    <div
      ref={containerRef}
      role="button"
      tabIndex={0}
      aria-label="Interactive 3D GDG brackets mark. Drag to spin or press Enter to burst."
      aria-describedby="home-logo-instructions"
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          event.currentTarget.click();
        }
      }}
      className={`relative touch-pan-y focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gblue ${className}`}
    >
      <span
        ref={fallbackRef}
        className="absolute inset-0 grid place-items-center"
        aria-hidden="true"
      >
        <Brackets className="h-24 w-48 sm:h-32 sm:w-64" />
      </span>
    </div>
  );
}
