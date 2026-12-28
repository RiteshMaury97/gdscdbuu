"use client";

import ImageKitImage from "@/components/ImageKitImage";
import ThemeToggle from "@/components/ThemeToggle";
import Brackets from "@/components/Brackets";
import { auth, isFirebaseConfigured } from "@/lib/firebase";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { ChevronDown, LayoutDashboard, LogOut, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

const links = [
  ["/", "Home"],
  ["/about", "About"],
  ["/events", "Events"],
  ["/team", "Team"],
  ["/faq", "FAQ"],
  ["/newsletter", "Newsletter"],
  ["/contact", "Contact"],
] as const;

type InitialUser = {
  uid: string;
  name?: string;
  email?: string;
  picture?: string;
} | null;

export default function Navbar({
  initialUser = null,
}: {
  initialUser?: InitialUser;
}) {
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [profileMenu, setProfileMenu] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLUListElement>(null);
  const [pill, setPill] = useState({ left: 0, width: 0 });
  const [user, setUser] = useState<{
    uid: string;
    displayName: string | null;
    email: string | null;
    photoURL: string | null;
  } | null>(
    initialUser
      ? {
          uid: initialUser.uid,
          displayName: initialUser.name ?? null,
          email: initialUser.email ?? null,
          photoURL: initialUser.picture ?? null,
        }
      : null,
  );

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    return onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        setUser({
          uid: firebaseUser.uid,
          displayName: firebaseUser.displayName,
          email: firebaseUser.email,
          photoURL: firebaseUser.photoURL,
        });
      }
    });
  }, []);

  useEffect(() => {
    setOpen(false);
    setProfileMenu(false);
  }, [path]);

  const movePill = useCallback((target: HTMLAnchorElement | null) => {
    if (!target || !navRef.current) return;
    const navBounds = navRef.current.getBoundingClientRect();
    const linkBounds = target.getBoundingClientRect();
    setPill({
      left: linkBounds.left - navBounds.left,
      width: linkBounds.width,
    });
  }, []);

  useEffect(() => {
    const current = navRef.current?.querySelector<HTMLAnchorElement>(
      'a[aria-current="page"]',
    );
    movePill(current ?? null);
    const resize = () =>
      movePill(
        navRef.current?.querySelector<HTMLAnchorElement>(
          'a[aria-current="page"]',
        ) ?? null,
      );
    const observer = navRef.current ? new ResizeObserver(resize) : null;
    if (navRef.current) observer?.observe(navRef.current);
    void document.fonts?.ready.then(resize);
    window.addEventListener("resize", resize);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", resize);
    };
  }, [movePill, path]);

  useEffect(() => {
    if (!profileMenu) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!profileRef.current?.contains(event.target as Node))
        setProfileMenu(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [profileMenu]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      setProfileMenu(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  async function logOut() {
    const allowed = window.dispatchEvent(
      new Event("gdg:before-logout", { cancelable: true }),
    );
    if (!allowed) return;
    await fetch("/api/auth/logout", { method: "POST" });
    await signOut(auth);
    setUser(null);
    setProfileMenu(false);
    setOpen(false);
    router.replace("/");
    router.refresh();
  }

  const userLabel = user?.displayName || user?.email || "Member";

  return (
    <header className="sticky top-0 z-50 px-3 pt-3 sm:px-5">
      <div
        className={`public-nav-shell relative mx-auto max-w-7xl border border-line bg-card/95 shadow-sm backdrop-blur-md ${open ? "rounded-3xl lg:rounded-full" : "rounded-full"}`}
      >
        <nav
          className="flex min-h-16 items-center gap-3 px-3 sm:px-4"
          aria-label="Main navigation"
        >
          <Link
            href="/"
            className="flex min-w-0 shrink-0 items-center gap-2.5 rounded-xl text-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gblue"
            aria-label="GDG on Campus DBUU home"
          >
            <Brackets className="h-8 w-14" />
            <span className="leading-tight">
              <span className="block whitespace-nowrap text-sm font-semibold sm:text-base">
                GDG on Campus
              </span>
              <span className="block text-xs text-mute">DBUU</span>
            </span>
          </Link>

          <div
            className="hidden h-8 w-px bg-line lg:block"
            aria-hidden="true"
          />

          <ul
            ref={navRef}
            onMouseLeave={() =>
              movePill(
                navRef.current?.querySelector<HTMLAnchorElement>(
                  'a[aria-current="page"]',
                ) ?? null,
              )
            }
            onBlur={(event) => {
              if (navRef.current?.contains(event.relatedTarget as Node)) return;
              movePill(
                navRef.current?.querySelector<HTMLAnchorElement>(
                  'a[aria-current="page"]',
                ) ?? null,
              );
            }}
            className="relative hidden min-w-0 flex-1 items-center justify-center gap-0.5 lg:flex"
          >
            <span
              aria-hidden="true"
              className="nav-active-pill pointer-events-none absolute inset-y-0 left-0 rounded-full bg-gblue/10"
              style={{
                width: pill.width,
                transform: `translate3d(${pill.left}px, 0, 0)`,
              }}
            />
            {links.map(([href, label]) => {
              const active =
                path === href || (href !== "/" && path.startsWith(`${href}/`));
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    onClick={(event) => movePill(event.currentTarget)}
                    onMouseEnter={(event) => movePill(event.currentTarget)}
                    onFocus={(event) => movePill(event.currentTarget)}
                    className={`relative z-10 block whitespace-nowrap rounded-full px-3 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gblue ${active ? "font-medium text-gblue" : "text-mute hover:text-ink"}`}
                  >
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="ml-auto hidden items-center gap-2 lg:flex">
            <ThemeToggle compact />
            {user ? (
              <div ref={profileRef} className="relative">
                <button
                  type="button"
                  aria-label={`Open account menu for ${userLabel}`}
                  aria-haspopup="menu"
                  aria-expanded={profileMenu}
                  onClick={() => setProfileMenu((value) => !value)}
                  className="flex h-10 max-w-48 items-center gap-2 rounded-full border border-line bg-card py-1 pl-1 pr-3 text-sm text-ink transition-colors hover:bg-wash focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gblue"
                >
                  <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gblue/10 font-semibold text-gblue ring-1 ring-line">
                    {user.photoURL ? (
                      <ImageKitImage
                        src={user.photoURL}
                        alt=""
                        width={32}
                        height={32}
                        className="size-full object-cover"
                      />
                    ) : (
                      userLabel.slice(0, 1).toUpperCase()
                    )}
                  </span>
                  <span className="truncate">{userLabel}</span>
                  <ChevronDown
                    aria-hidden="true"
                    className="size-4 shrink-0 text-mute"
                  />
                </button>
                {profileMenu && (
                  <div
                    role="menu"
                    aria-label="Account"
                    className="absolute right-0 top-[calc(100%+0.65rem)] z-50 w-56 rounded-2xl border border-line bg-card p-2 shadow-xl"
                  >
                    <div className="border-b border-line px-3 py-2">
                      <p className="truncate text-sm font-semibold text-ink">
                        {userLabel}
                      </p>
                      {user.email && (
                        <p className="truncate text-xs text-mute">
                          {user.email}
                        </p>
                      )}
                    </div>
                    <Link
                      role="menuitem"
                      href="/dashboard"
                      onClick={() => setProfileMenu(false)}
                      className="mt-1 flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm text-ink hover:bg-wash"
                    >
                      <LayoutDashboard
                        aria-hidden="true"
                        className="size-4 text-mute"
                      />
                      Dashboard
                    </Link>
                    <button
                      role="menuitem"
                      type="button"
                      onClick={logOut}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm text-gred hover:bg-gred/10"
                    >
                      <LogOut aria-hidden="true" className="size-4" />
                      Log out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-1">
                <Link
                  href="/login"
                  className="rounded-xl px-3 py-2 text-sm font-medium text-mute transition-colors hover:bg-wash hover:text-ink"
                >
                  Log in
                </Link>
                <Link
                  href="/register"
                  className="public-nav-join rounded-xl bg-gblue px-4 py-2.5 text-sm font-medium text-on-blue transition-colors hover:bg-gblue/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gblue"
                >
                  Join us
                </Link>
              </div>
            )}
          </div>

          <div className="ml-auto flex items-center gap-2 lg:hidden">
            <ThemeToggle compact />
            <button
              type="button"
              aria-label={
                open ? "Close navigation menu" : "Open navigation menu"
              }
              aria-expanded={open}
              aria-controls="mobile-navigation"
              onClick={() => setOpen((value) => !value)}
              className="flex size-10 items-center justify-center rounded-xl border border-line text-ink transition-colors hover:bg-wash focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gblue"
            >
              {open ? (
                <X aria-hidden="true" className="size-5" />
              ) : (
                <Menu aria-hidden="true" className="size-5" />
              )}
            </button>
          </div>
        </nav>

        {open && (
          <div
            id="mobile-navigation"
            className="public-mobile-menu border-t border-line px-3 pb-3 pt-2 lg:hidden"
          >
            <ul className="grid grid-cols-2 gap-1 sm:grid-cols-3">
              {links.map(([href, label]) => {
                const active =
                  path === href ||
                  (href !== "/" && path.startsWith(`${href}/`));
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setOpen(false)}
                      className={`block rounded-xl px-3 py-2.5 text-sm ${active ? "bg-gblue/10 font-medium text-gblue" : "text-ink hover:bg-wash"}`}
                    >
                      {label}
                    </Link>
                  </li>
                );
              })}
            </ul>
            <div className="mt-2 border-t border-line pt-3">
              {user ? (
                <div className="flex items-center justify-between gap-3">
                  <Link
                    href="/dashboard"
                    onClick={() => setOpen(false)}
                    className="flex min-w-0 items-center gap-2 rounded-xl px-2 py-1.5 text-sm text-ink hover:bg-wash"
                  >
                    <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gblue/10 font-semibold text-gblue ring-1 ring-line">
                      {user.photoURL ? (
                        <ImageKitImage
                          src={user.photoURL}
                          alt=""
                          width={32}
                          height={32}
                          className="size-full object-cover"
                        />
                      ) : (
                        userLabel.slice(0, 1).toUpperCase()
                      )}
                    </span>
                    <span className="truncate">{userLabel}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={logOut}
                    className="rounded-xl px-3 py-2 text-sm font-medium text-gred hover:bg-gred/10"
                  >
                    Log out
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/login"
                    onClick={() => setOpen(false)}
                    className="rounded-xl border border-line px-3 py-2.5 text-center text-sm font-medium text-ink hover:bg-wash"
                  >
                    Log in
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setOpen(false)}
                    className="public-nav-join rounded-xl bg-gblue px-3 py-2.5 text-center text-sm font-medium text-on-blue hover:bg-gblue/90"
                  >
                    Join us
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
