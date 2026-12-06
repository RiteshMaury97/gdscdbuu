"use client";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { onIdTokenChanged, signOut } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { memberNavigation } from "@/lib/nav";
import Brackets from "@/components/Brackets";
import ThemeToggle from "@/components/ThemeToggle";
import {
  Bell,
  ChevronDown,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from "lucide-react";

type User = {
  uid: string;
  name: string;
  email: string;
  photoURL: string;
  role: string;
};
const MemberContext = createContext<User | null>(null);
export function useMember() {
  return useContext(MemberContext);
}
export default function MemberShell({
  user,
  children,
}: {
  user: User;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawer, setDrawer] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [menu, setMenu] = useState(false);
  const [activeUser, setActiveUser] = useState(user);
  const drawerRef = useRef<HTMLElement>(null);
  const drawerToggleRef = useRef<HTMLButtonElement>(null);
  const drawerWasOpen = useRef(false);
  const title = useMemo(
    () =>
      memberNavigation.find(
        (item) =>
          pathname === item.href || pathname.startsWith(`${item.href}/`),
      )?.label ?? (pathname === "/" ? "Dashboard" : "Member area"),
    [pathname],
  );

  useEffect(() => {
    if (drawerWasOpen.current) drawerToggleRef.current?.focus();
    setDrawer(false);
    setMenu(false);
  }, [pathname]);
  useEffect(() => {
    drawerWasOpen.current = drawer;
  }, [drawer]);
  useEffect(() => {
    try {
      setCollapsed(
        localStorage.getItem(`gdg-sidebar-${user.uid}`) === "collapsed",
      );
    } catch {
      /* local preference only */
    }
  }, [user.uid]);
  useEffect(
    () =>
      onIdTokenChanged(auth, async (firebaseUser) => {
        if (!firebaseUser) return;
        try {
          const token = await firebaseUser.getIdToken();
          await fetch("/api/auth/session", {
            method: "POST",
            headers: { authorization: `Bearer ${token}` },
          });
        } catch {
          /* middleware/server verification will require sign-in if the session expires */
        }
        setActiveUser((current) => ({
          ...current,
          name: firebaseUser.displayName || current.name,
          email: firebaseUser.email || current.email,
          photoURL: firebaseUser.photoURL || current.photoURL,
        }));
      }),
    [],
  );
  useEffect(() => {
    if (!drawer) return;
    const focusable = () =>
      drawerRef.current?.querySelectorAll<HTMLElement>(
        "a[href], button:not([disabled])",
      );
    focusable()?.[0]?.focus();
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDrawer(false);
        drawerToggleRef.current?.focus();
      }
      if (event.key === "Tab") {
        const nodes = focusable();
        if (!nodes?.length) return;
        if (event.shiftKey && document.activeElement === nodes[0]) {
          event.preventDefault();
          nodes[nodes.length - 1].focus();
        } else if (
          !event.shiftKey &&
          document.activeElement === nodes[nodes.length - 1]
        ) {
          event.preventDefault();
          nodes[0].focus();
        }
      }
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [drawer]);
  useEffect(() => {
    if (!menu) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenu(false);
        return;
      }
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      const items = Array.from(
        document.querySelectorAll<HTMLElement>('[role="menuitem"]'),
      );
      if (!items.length) return;
      event.preventDefault();
      const current = items.indexOf(document.activeElement as HTMLElement);
      const delta = event.key === "ArrowDown" ? 1 : -1;
      items[(current + delta + items.length) % items.length].focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menu]);
  const isAdmin = ["admin", "lead", "superadmin"].includes(activeUser.role);
  const initials = (activeUser.name || activeUser.email || "M")
    .slice(0, 1)
    .toUpperCase();
  async function logout() {
    const allowed = window.dispatchEvent(
      new Event("gdg:before-logout", { cancelable: true }),
    );
    if (!allowed) return;
    await fetch("/api/auth/logout", { method: "POST" });
    await signOut(auth);
    router.replace("/");
    router.refresh();
  }
  const nav = (
    <nav aria-label="Member" className="flex flex-1 flex-col gap-1 px-3 py-5">
      <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wide text-mute">
        Workspace
      </p>
      {memberNavigation
        .filter((item) =>
          item.roles.includes(
            isAdmin
              ? activeUser.role === "superadmin"
                ? "admin"
                : (activeUser.role as "admin" | "lead")
              : "member",
          ),
        )
        .map((item, index) => (
          <div key={item.href}>
            {index === 5 && (
              <p className="mb-2 mt-5 px-3 text-xs font-semibold uppercase tracking-wide text-mute">
                Admin
              </p>
            )}
            <Link
              href={item.href}
              aria-current={pathname === item.href ? "page" : undefined}
              title={collapsed && !drawer ? item.label : undefined}
              className={`flex items-center gap-3 rounded-xl border-l-2 px-3 py-2.5 text-sm ${pathname === item.href ? "border-gblue bg-gblue/10 font-medium text-gblue" : "border-transparent text-mute hover:bg-wash hover:text-ink"}`}
            >
              <item.icon aria-hidden="true" className="size-4 shrink-0" />
              {(!collapsed || drawer) && item.label}
            </Link>
          </div>
        ))}
    </nav>
  );
  return (
    <div className="min-h-screen bg-wash">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-[70] focus:rounded-full focus:bg-card focus:px-4 focus:py-2"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-border bg-card px-4 md:px-6">
        <div className="flex items-center gap-3">
          <button
            ref={drawerToggleRef}
            type="button"
            onClick={() => setDrawer(true)}
            className="rounded-lg p-2 hover:bg-wash md:hidden"
            aria-label="Open member navigation"
          >
            <Menu aria-hidden="true" className="size-5" />
          </button>
          <Brackets className="h-7" />
          <span className="font-semibold">GDG on Campus DBUU</span>
          <span className="hidden pl-5 text-sm text-mute md:inline">
            / {title}
          </span>
        </div>
        <div className="relative flex items-center gap-3">
          <span aria-hidden="true" className="hidden text-mute sm:inline">
            <Bell aria-hidden="true" className="size-4" />
          </span>
          <button
            type="button"
            onClick={() => setMenu((value) => !value)}
            aria-expanded={menu}
            aria-haspopup="menu"
            className="flex items-center gap-2 rounded-full p-1.5 hover:bg-wash"
            aria-label="Open user menu"
          >
            {activeUser.photoURL ? (
              <Image
                src={activeUser.photoURL}
                alt=""
                width={32}
                height={32}
                unoptimized
                className="size-8 rounded-full object-cover"
              />
            ) : (
              <span className="grid size-8 place-items-center rounded-full bg-gblue/10 font-semibold text-gblue">
                {initials}
              </span>
            )}
            <span className="hidden max-w-36 truncate text-sm sm:inline">
              {activeUser.name}
            </span>
            <ChevronDown aria-hidden="true" className="size-4 text-mute" />
          </button>
          {menu && (
            <div
              role="menu"
              className="absolute right-0 top-12 z-50 w-52 rounded-2xl border border-border bg-card p-2 shadow-lg"
            >
              <p role="none" className="px-3 py-2">
                <span className="rounded-full bg-gblue/10 px-2.5 py-1 text-xs font-medium capitalize text-gblue">
                  {activeUser.role}
                </span>
              </p>
              <div role="none" className="px-2 pb-2">
                <ThemeToggle />
              </div>
              {[
                ["View profile", "/profile"],
                ["Settings", "/settings"],
                ["Visit public site", "/"],
              ].map(([label, href]) => (
                <Link
                  role="menuitem"
                  key={href}
                  href={href}
                  onClick={() => setMenu(false)}
                  className="block rounded-xl px-3 py-2 text-sm hover:bg-wash"
                >
                  {label}
                </Link>
              ))}
              <button
                role="menuitem"
                onClick={logout}
                className="w-full rounded-xl px-3 py-2 text-left text-sm text-gred hover:bg-gred/10"
              >
                Log out
              </button>
            </div>
          )}
        </div>
      </header>
      <aside
        className={`fixed bottom-0 left-0 top-16 z-30 hidden flex-col border-r border-border bg-card transition-[width] duration-200 md:flex ${collapsed ? "w-[76px]" : "w-64"}`}
      >
        <button
          className="mx-4 mt-4 self-end rounded-lg px-2 py-1 text-mute hover:bg-wash"
          onClick={() => {
            const next = !collapsed;
            setCollapsed(next);
            try {
              localStorage.setItem(
                `gdg-sidebar-${user.uid}`,
                next ? "collapsed" : "expanded",
              );
            } catch {
              /* local preference only */
            }
          }}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? (<PanelLeftOpen aria-hidden="true" className="size-4" />) : (<PanelLeftClose aria-hidden="true" className="size-4" />)}
        </button>
        {nav}
        <div className="border-t border-border p-4">
          <div className="flex items-center gap-2">
            {activeUser.photoURL ? (
              <Image
                src={activeUser.photoURL}
                alt=""
                width={36}
                height={36}
                unoptimized
                className="size-9 rounded-full object-cover"
              />
            ) : (
              <span className="grid size-9 place-items-center rounded-full bg-gblue/10 font-semibold text-gblue">
                {initials}
              </span>
            )}
            {!collapsed && (
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium">
                  {activeUser.name}
                </span>
                <span className="block text-xs capitalize text-mute">
                  {activeUser.role}
                </span>
              </span>
            )}
          </div>
          {!collapsed && (
            <button
              onClick={logout}
              className="mt-3 w-full text-left text-sm text-mute hover:text-gred"
            >
              Log out
            </button>
          )}
        </div>
      </aside>
      {drawer && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            aria-label="Close navigation"
            className="absolute inset-0 bg-overlay/40"
            onClick={() => {
              setDrawer(false);
              drawerToggleRef.current?.focus();
            }}
          />
          <aside
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Member navigation"
            className="absolute inset-y-0 left-0 flex w-[min(84vw,320px)] flex-col bg-card shadow-xl"
          >
            <div className="flex h-16 items-center gap-3 border-b border-border px-5">
              <Brackets className="h-7" />
              GDG on Campus DBUU
              <button
                className="ml-auto p-2"
                aria-label="Close navigation"
                onClick={() => {
                  setDrawer(false);
                  drawerToggleRef.current?.focus();
                }}
              >
                <X aria-hidden="true" className="size-5" />
              </button>
            </div>
            {nav}
            <button
              onClick={logout}
              className="border-t border-border p-5 text-left text-sm text-gred"
            >
              Log out
            </button>
          </aside>
        </div>
      )}
      <main
        id="main"
        className={`min-w-0 px-4 py-6 sm:px-6 md:px-8 ${collapsed ? "md:ml-[76px]" : "md:ml-64"}`}
      >
        <div className="mx-auto max-w-6xl">
          <MemberContext.Provider value={activeUser}>
            {children}
          </MemberContext.Provider>
        </div>
      </main>
    </div>
  );
}
