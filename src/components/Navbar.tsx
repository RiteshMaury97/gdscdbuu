"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import Brackets from "./Brackets";

const links = [
  ["/", "Home"],
  ["/about", "About"],
  ["/events", "Events"],
  ["/faq", "FAQ"],
  ["/newsletter", "Newsletter"],
  ["/team", "Team"],
];

export default function Navbar() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-50 border-b border-black/10 bg-white/90 backdrop-blur">
      <nav
        className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3"
        aria-label="Main"
      >
        <Link href="/" className="flex items-center gap-3">
          <Brackets className="h-7" />
          <span className="leading-tight">
            <span className="block font-semibold">GDG on Campus</span>
            <span className="block text-xs text-mute">DBUU</span>
          </span>
        </Link>
        <ul className="hidden items-center gap-1 md:flex">
          {links.map(([href, label]) => (
            <li key={href}>
              <Link
                href={href}
                className={`rounded-full px-4 py-2 text-sm transition-colors hover:bg-wash ${path === href ? "bg-gblue/10 font-medium text-gblue" : "text-mute"}`}
              >
                {label}
              </Link>
            </li>
          ))}
          <li>
            <Link
              href="/login"
              className="ml-2 rounded-full bg-gblue px-5 py-2 text-sm font-medium text-white hover:bg-gblue/90"
            >
              Log in
            </Link>
          </li>
        </ul>
        <button
          className="rounded-lg p-2 md:hidden"
          aria-expanded={open}
          aria-label="Toggle menu"
          onClick={() => setOpen(!open)}
        >
          <span className="block h-0.5 w-6 bg-ink" />
          <span className="mt-1.5 block h-0.5 w-6 bg-ink" />
          <span className="mt-1.5 block h-0.5 w-6 bg-ink" />
        </button>
      </nav>
      {open && (
        <ul className="border-t border-black/10 px-5 pb-4 md:hidden">
          {[...links, ["/login", "Log in"]].map(([href, label]) => (
            <li key={href}>
              <Link
                href={href}
                onClick={() => setOpen(false)}
                className="block py-3 text-mute"
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </header>
  );
}
