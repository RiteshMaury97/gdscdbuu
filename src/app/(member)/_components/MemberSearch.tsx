"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { memberNavigation } from "@/lib/nav";

const staffActions = [
  { href: "/admin/events/new", label: "New event" },
  { href: "/admin/certificates/issue", label: "Issue certificate" },
  { href: "/admin/certificates/templates/new", label: "New certificate template" },
  { href: "/admin/members", label: "Manage members" },
  { href: "/admin/subscribers", label: "Manage subscribers" },
];

export default function MemberSearch({
  open,
  onClose,
  role,
}: {
  open: boolean;
  onClose: () => void;
  role: string;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const admin = ["admin", "lead", "superadmin"].includes(role);
  const entries = useMemo(() => {
    const roleKey = role === "superadmin" ? "admin" : role;
    const pages = memberNavigation
      .filter((item) => item.roles.includes(roleKey as "member" | "core" | "lead" | "admin"))
      .map(({ label, href }) => ({ label, href }));
    return admin ? [...pages, ...staffActions] : pages;
  }, [admin, role]);
  const filtered = entries.filter((item) =>
    `${item.label} ${item.href}`.toLowerCase().includes(query.trim().toLowerCase()),
  );

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    input.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[80] flex items-start justify-center bg-overlay/50 px-4 pt-[12vh]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Search pages and actions"
        onKeyDown={(event) => {
          if (event.key !== "Tab") return;
          const focusable = event.currentTarget.querySelectorAll<HTMLElement>(
            'input:not([disabled]), button:not([disabled]), a[href]',
          );
          if (!focusable.length) return;
          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }}
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
      >
        <div className="flex items-center gap-3 border-b border-border px-4">
          <Search aria-hidden="true" className="size-5 shrink-0 text-mute" />
          <input
            ref={input}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search pages and actions"
            aria-label="Search pages and actions"
            className="h-14 min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-mute"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="grid size-8 place-items-center rounded-full text-mute hover:bg-wash"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>
        <div className="max-h-[55vh] overflow-y-auto p-2">
          {filtered.length ? (
            <ul>
              {filtered.map((item) => (
                <li key={`${item.href}-${item.label}`}>
                  <Link
                    href={item.href}
                    onClick={onClose}
                    className="flex items-center justify-between rounded-xl px-3 py-3 text-sm hover:bg-wash focus-visible:bg-wash"
                  >
                    <span>{item.label}</span>
                    <span className="text-xs text-mute">{item.href}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-3 py-8 text-center text-sm text-mute">
              No matching pages or actions.
            </p>
          )}
        </div>
        <div className="flex items-center justify-between border-t border-border px-4 py-2 text-xs text-mute">
          <span>Search pages and admin actions</span>
          <button
            type="button"
            onClick={() => {
              if (filtered[0]) router.push(filtered[0].href);
              onClose();
            }}
            disabled={!filtered.length}
            className="rounded-md border border-border px-2 py-1 disabled:opacity-50"
          >
            Open first result
          </button>
        </div>
      </section>
    </div>
  );
}
