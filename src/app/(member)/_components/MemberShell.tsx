"use client";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { doc, getDoc } from "firebase/firestore";
import { onIdTokenChanged, signOut } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import { navigationFor, type MemberRole } from "@/lib/nav";
import { canReceiveTaskNotifications } from "@/lib/role-access";

import Brackets from "@/components/Brackets";
import MemberHeader from "@/components/MemberHeader";
import MemberSearch from "./MemberSearch";
import type { Notice } from "@/components/NotificationsMenu";
import { Avatar } from "@/components/UserMenu";
import {
  ChevronDown,
  LogOut,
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
  const [groupsOpen, setGroupsOpen] = useState({
    workspace: true,
    admin: true,
    master: true,
  });
  const [searchOpen, setSearchOpen] = useState(false);
  const [notices, setNotices] = useState<Notice[]>([]);
  const [activeUser, setActiveUser] = useState(user);
  const drawerRef = useRef<HTMLElement>(null);
  const drawerToggleRef = useRef<HTMLButtonElement>(null);
  const drawerWasOpen = useRef(false);

  useEffect(() => {
    setActiveUser((current) =>
      current.uid === user.uid ? { ...current, role: user.role } : user,
    );
  }, [user]);

  useEffect(() => {
    if (drawerWasOpen.current) drawerToggleRef.current?.focus();
    setDrawer(false);
    setSearchOpen(false);
  }, [pathname]);
  useEffect(() => {
    setGroupsOpen((current) => ({
      ...current,
      workspace: pathname.startsWith("/admin/") ? current.workspace : true,
      admin:
        pathname.startsWith("/admin/") &&
        !pathname.startsWith("/admin/master-data/")
          ? true
          : current.admin,
      master: pathname.startsWith("/admin/master-data/")
        ? true
        : current.master,
    }));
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
  useEffect(() => {
    if (!canReceiveTaskNotifications(user.role)) return;
    let cancelled = false;
    void fetch("/api/tasks/notifications", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return;
        const payload = (await response.json()) as {
          notifications?: Array<{
            id?: unknown;
            title?: unknown;
            time?: unknown;
            href?: unknown;
          }>;
        };
        let readIds: string[] = [];
        try {
          const saved = localStorage.getItem(
            `gdg-notifications-read-${user.uid}`,
          );
          const parsed: unknown = saved ? JSON.parse(saved) : [];
          if (Array.isArray(parsed))
            readIds = parsed.filter(
              (value): value is string => typeof value === "string",
            );
        } catch {
          /* Notification read state is a local display preference. */
        }
        const taskNotices = (payload.notifications ?? [])
          .filter(
            (item) =>
              typeof item.id === "string" &&
              typeof item.title === "string" &&
              typeof item.href === "string",
          )
          .map((item) => ({
            id: String(item.id),
            title: String(item.title),
            time: typeof item.time === "string" ? item.time : "Recently",
            href: String(item.href),
            read: readIds.includes(String(item.id)),
          }));
        if (cancelled) return;
        setNotices((current) => {
          const existing = new Set(taskNotices.map((item) => item.id));
          return [
            ...taskNotices,
            ...current.filter((item) => !existing.has(item.id)),
          ].slice(0, 12);
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [user.uid, user.role]);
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
          photoURL: current.photoURL || firebaseUser.photoURL || "",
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
    let cancelled = false;
    void getDoc(doc(db, "platforms/gdg/users", user.uid))
      .then((snapshot) => {
        if (cancelled || !snapshot.exists()) return;
        const profile = snapshot.data();
        let readIds: string[] = [];
        try {
          const saved = localStorage.getItem(
            `gdg-notifications-read-${user.uid}`,
          );
          const parsed: unknown = saved ? JSON.parse(saved) : [];
          if (Array.isArray(parsed))
            readIds = parsed.filter(
              (value): value is string => typeof value === "string",
            );
        } catch {
          /* Notification read state is a local display preference. */
        }
        const certificates =
          profile.settings?.notifications?.certificateIssued === false
            ? []
            : Array.isArray(profile.certificates)
              ? profile.certificates
              : [];
        const certificateNotices = certificates
          .filter((certificate): certificate is Record<string, unknown> =>
            Boolean(certificate && typeof certificate === "object"),
          )
          .map((certificate, index) => {
            const certId = String(certificate.certId ?? `certificate-${index}`);
            const title = String(certificate.title ?? "a certificate");
            const date = String(certificate.date ?? "");
            return {
              id: certId,
              title: `Certificate issued: ${title}`,
              time: date ? `Issued ${date}` : "Recently issued",
              href: certificate.certId
                ? `/my-certificates/${encodeURIComponent(certId)}`
                : "/my-certificates",
              read: readIds.includes(certId),
            };
          })
          .slice(-10)
          .reverse();
        setNotices((current) => {
          const certificateIds = new Set(
            certificateNotices.map((item) => item.id),
          );
          return [
            ...certificateNotices,
            ...current.filter((item) => !certificateIds.has(item.id)),
          ].slice(0, 12);
        });
      })
      .catch(() => {
        if (cancelled) return;
      });
    return () => {
      cancelled = true;
    };
  }, [user.uid]);
  const openSearch = useCallback(() => setSearchOpen(true), []);
  const closeSearch = useCallback(() => setSearchOpen(false), []);
  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, []);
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
  function toggleSidebar() {
    if (window.matchMedia("(min-width: 800px)").matches) {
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
    } else {
      setDrawer(true);
    }
  }
  function markAllRead() {
    setNotices((current) => {
      const updated = current.map((notice) => ({ ...notice, read: true }));
      try {
        localStorage.setItem(
          `gdg-notifications-read-${user.uid}`,
          JSON.stringify(updated.map((notice) => notice.id)),
        );
      } catch {
        /* Notification read state is a local display preference. */
      }
      return updated;
    });
  }
  const visibleNavigation = navigationFor(activeUser.role as MemberRole);
  const workspaceNavigation = visibleNavigation.filter(
    (item) => !item.href.startsWith("/admin/"),
  );
  const adminNavigation = visibleNavigation.filter(
    (item) =>
      item.href.startsWith("/admin/") &&
      !item.href.startsWith("/admin/master-data/"),
  );
  const masterDataNavigation = visibleNavigation.filter((item) =>
    item.href.startsWith("/admin/master-data/"),
  );
  function renderNavigationItem(
    item: ReturnType<typeof navigationFor>[number],
  ) {
    const active =
      pathname === item.href || pathname.startsWith(`${item.href}/`);
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? "page" : undefined}
        aria-label={item.label}
        title={collapsed && !drawer ? item.label : undefined}
        className={`flex h-11 items-center rounded-full text-sm transition-colors ${collapsed && !drawer ? "justify-center px-0" : "gap-3 px-3"} ${active ? "bg-gblue/10 font-semibold text-gblue" : "text-mute hover:bg-wash hover:text-ink"}`}
      >
        <item.icon aria-hidden="true" className="size-[18px] shrink-0" />
        {(!collapsed || drawer) && <span>{item.label}</span>}
      </Link>
    );
  }
  const compactRail = collapsed && !drawer;
  function renderNavigationGroup(
    id: "workspace" | "admin" | "master",
    label: string,
    color: string,
    items: ReturnType<typeof navigationFor>,
  ) {
    if (!items.length) return null;
    const expanded = compactRail || groupsOpen[id];
    return (
      <section
        key={id}
        aria-label={label}
        className="space-y-1 border-b border-line pb-3 last:border-0 last:pb-0"
      >
        {!compactRail && (
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() =>
              setGroupsOpen((current) => ({ ...current, [id]: !current[id] }))
            }
            className="flex min-h-10 w-full items-center gap-2 rounded-xl px-3 text-left text-xs font-semibold uppercase tracking-[0.1em] text-mute hover:bg-wash"
          >
            <span
              aria-hidden="true"
              className={`size-2 rounded-full ${color}`}
            />
            <span className="flex-1">{label}</span>
            <ChevronDown
              aria-hidden="true"
              className={`size-4 transition-transform ${expanded ? "rotate-0" : "-rotate-90"}`}
            />
          </button>
        )}
        {expanded && (
          <div className="space-y-1">{items.map(renderNavigationItem)}</div>
        )}
      </section>
    );
  }
  const nav = (
    <nav
      aria-label="Member workspace and administration"
      className="member-sidebar-nav min-h-0 flex-1 overflow-y-auto px-3 py-4"
    >
      <div className="space-y-3">
        {renderNavigationGroup(
          "workspace",
          "Workspace",
          "bg-gblue",
          workspaceNavigation,
        )}
        {renderNavigationGroup("admin", "Admin", "bg-gred", adminNavigation)}
        {renderNavigationGroup(
          "master",
          "Master data",
          "bg-ggreen",
          masterDataNavigation,
        )}
      </div>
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
      <MemberHeader
        user={activeUser}
        notices={notices}
        onMarkAllRead={markAllRead}
        onToggleSidebar={toggleSidebar}
        sidebarToggleRef={drawerToggleRef}
        onSearch={openSearch}
        onLogout={logout}
      />
      <MemberSearch
        open={searchOpen}
        onClose={closeSearch}
        role={activeUser.role}
      />
      <aside
        className={`fixed bottom-0 left-0 top-[84px] z-30 hidden flex-col border-r border-line border-t-[3px] border-t-gblue bg-card transition-[width] duration-200 min-[800px]:flex ${collapsed ? "w-[72px]" : "w-[264px]"}`}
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
          {collapsed ? (
            <PanelLeftOpen aria-hidden="true" className="size-4" />
          ) : (
            <PanelLeftClose aria-hidden="true" className="size-4" />
          )}
        </button>
        {nav}
        <div className="border-t border-border p-3">
          <div
            className={`rounded-2xl bg-wash p-2.5 ${collapsed ? "flex flex-col items-center gap-2" : ""}`}
          >
            <div
              className={`flex min-w-0 items-center ${collapsed ? "justify-center" : "gap-2.5"}`}
            >
              <Avatar user={activeUser} size={40} />
              {!collapsed && (
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-ink">
                    {activeUser.name}
                  </span>
                  <span className="block truncate text-xs capitalize text-mute">
                    {activeUser.role}
                  </span>
                </span>
              )}
            </div>
            {collapsed ? (
              <button
                type="button"
                onClick={logout}
                aria-label="Log out"
                title="Log out"
                className="grid size-9 place-items-center rounded-xl text-mute hover:bg-card hover:text-gred"
              >
                <LogOut aria-hidden="true" className="size-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={logout}
                className="mt-2 flex w-full items-center gap-2 rounded-xl px-1 py-1 text-left text-xs font-medium text-mute hover:text-gred"
              >
                <LogOut aria-hidden="true" className="size-3.5" />
                Log out
              </button>
            )}
          </div>
        </div>
      </aside>
      {drawer && (
        <div className="fixed inset-0 z-50 min-[800px]:hidden">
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
        className={`min-w-0 px-4 py-6 sm:px-6 md:px-8 ${collapsed ? "min-[800px]:ml-[72px]" : "min-[800px]:ml-[264px]"}`}
      >
        <div className="mx-auto w-full max-w-7xl">
          <MemberContext.Provider value={activeUser}>
            {children}
          </MemberContext.Provider>
        </div>
      </main>
    </div>
  );
}
