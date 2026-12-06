"use client";
import Link from "next/link";
import ImageKitImage from "@/components/ImageKitImage";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { auth } from "@/lib/firebase";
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
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [profileMenu, setProfileMenu] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => onAuthStateChanged(auth, setUser), []);

  async function logOut() {
    const allowed = window.dispatchEvent(
      new Event("gdg:before-logout", { cancelable: true }),
    );
    if (!allowed) return;
    await signOut(auth);
    setProfileMenu(false);
    setOpen(false);
    router.replace("/");
  }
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
          {user ? (
            <li className="relative ml-2">
              <button
                type="button"
                aria-label="Open profile menu"
                aria-expanded={profileMenu}
                onClick={() => setProfileMenu((value) => !value)}
                className="flex size-10 items-center justify-center overflow-hidden rounded-full bg-gblue/10 font-semibold text-gblue ring-1 ring-ink/10"
              >
                {user.photoURL ? (
                  <ImageKitImage
                    src={user.photoURL}
                    alt=""
                    width={32}
                    height={32}
                    className="size-full object-cover"
                  />
                ) : (
                  (user.displayName || user.email || "M")
                    .slice(0, 1)
                    .toUpperCase()
                )}
              </button>
              {profileMenu && (
                <div className="absolute right-0 top-12 z-50 w-48 rounded-2xl border border-ink/10 bg-white p-2 shadow-lg">
                  <Link
                    href="/profile"
                    onClick={() => setProfileMenu(false)}
                    className="block rounded-xl px-3 py-2 text-sm hover:bg-wash"
                  >
                    Profile
                  </Link>
                  <button
                    type="button"
                    onClick={logOut}
                    className="block w-full rounded-xl px-3 py-2 text-left text-sm text-gred hover:bg-gred/10"
                  >
                    Log out
                  </button>
                </div>
              )}
            </li>
          ) : (
            <li>
              <Link
                href="/login"
                className="ml-2 rounded-full bg-gblue px-5 py-2 text-sm font-medium text-white hover:bg-gblue/90"
              >
                Log in
              </Link>
            </li>
          )}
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
          {[
            ...links,
            [user ? "/profile" : "/login", user ? "Profile" : "Log in"],
          ].map(([href, label]) => (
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
          {user && (
            <li>
              <button
                type="button"
                onClick={logOut}
                className="block py-3 text-gred"
              >
                Log out
              </button>
            </li>
          )}
        </ul>
      )}
    </header>
  );
}
