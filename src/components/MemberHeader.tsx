"use client";

import Link from "next/link";
import { Moon, PanelLeft, Search, Sun } from "lucide-react";
import type { RefObject } from "react";
import Brackets from "@/components/Brackets";
import Breadcrumbs from "@/components/Breadcrumbs";
import NotificationsMenu, { type Notice } from "@/components/NotificationsMenu";
import QuickCreateMenu from "@/components/QuickCreateMenu";
import UserMenu, { type HeaderUser } from "@/components/UserMenu";
import { useTheme } from "@/components/ThemeProvider";

export default function MemberHeader({
  user,
  notices,
  onMarkAllRead,
  onToggleSidebar,
  sidebarToggleRef,
  onSearch,
  onLogout,
}: {
  user: HeaderUser;
  notices: Notice[];
  onMarkAllRead: () => void;
  onToggleSidebar: () => void;
  sidebarToggleRef: RefObject<HTMLButtonElement | null>;
  onSearch: () => void;
  onLogout: () => void;
}) {
  const { theme, setTheme } = useTheme();
  return (
    <header className="sticky top-3 z-40 mx-3 mt-3 rounded-[24px] border border-line bg-card shadow-sm sm:mx-5 lg:mx-8">
      <div className="flex h-16 min-w-0 items-center gap-2 px-2.5 sm:gap-3 sm:px-4">
        <button
          ref={sidebarToggleRef}
          type="button"
          onClick={onToggleSidebar}
          aria-label="Toggle sidebar"
          className="grid size-10 shrink-0 place-items-center rounded-xl border border-border text-mute hover:bg-wash hover:text-ink"
        >
          <PanelLeft aria-hidden="true" className="size-5" />
        </button>
        <Link
          href="/dashboard"
          aria-label="GDG on Campus DBUU dashboard"
          className="flex shrink-0 items-center gap-2"
        >
          <Brackets className="h-6 w-12" />
          <span className="hidden leading-tight sm:block">
            <span className="block text-sm font-semibold">GDG on Campus</span>
            <span className="text-xs text-mute">DBUU</span>
          </span>
        </Link>
        <span
          aria-hidden="true"
          className="hidden h-8 w-px shrink-0 bg-border sm:block"
        />
        <Breadcrumbs />
        <button
          type="button"
          onClick={onSearch}
          aria-label="Search pages and actions"
          className="hidden h-10 shrink-0 items-center gap-2 rounded-xl border border-border px-3 text-sm text-mute hover:bg-wash md:flex lg:min-w-44"
        >
          <Search aria-hidden="true" className="size-4" />
          <span>Search</span>
          <kbd className="ml-auto rounded-md border border-border px-1.5 py-0.5 text-[10px]">
            Ctrl K
          </kbd>
        </button>
        <button
          type="button"
          onClick={onSearch}
          aria-label="Search pages and actions"
          className="grid size-10 shrink-0 place-items-center rounded-full text-mute hover:bg-wash md:hidden"
        >
          <Search aria-hidden="true" className="size-5" />
        </button>
        <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
          <QuickCreateMenu role={user.role} />
          <button
            type="button"
            onClick={() => void setTheme(theme === "dark" ? "light" : "dark")}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
            className="grid size-10 shrink-0 place-items-center rounded-full border border-border text-mute hover:bg-wash hover:text-ink"
          >
            {theme === "dark" ? (
              <Sun aria-hidden="true" className="size-5" />
            ) : (
              <Moon aria-hidden="true" className="size-5" />
            )}
          </button>
          <NotificationsMenu items={notices} onMarkAllRead={onMarkAllRead} />
          <UserMenu user={user} onLogout={onLogout} />
        </div>
      </div>
      <div
        aria-hidden="true"
        className="mx-0 mb-0 flex h-[3px] overflow-hidden rounded-b-[24px]"
      >
        <span className="flex-1 bg-gblue" />
        <span className="flex-1 bg-gred" />
        <span className="flex-1 bg-gyellow" />
        <span className="flex-1 bg-ggreen" />
      </div>
    </header>
  );
}
