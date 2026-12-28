"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowUpRight,
  Award,
  Globe2,
  LogOut,
  Settings,
  UserRound,
} from "lucide-react";
import Dropdown from "@/components/Dropdown";
import ThemeToggle from "@/components/ThemeToggle";

export type HeaderUser = {
  name: string;
  email: string;
  role: string;
  photoURL?: string;
};

export function Avatar({
  user,
  size = 36,
}: {
  user: HeaderUser;
  size?: number;
}) {
  const initials = (user.name || user.email || "M")
    .trim()
    .charAt(0)
    .toUpperCase();
  const staff = ["admin", "lead", "superadmin"].includes(user.role);
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full p-[2px]"
      style={{
        width: size,
        height: size,
        background: staff
          ? "conic-gradient(var(--gblue) 0 25%, var(--gred) 0 50%, var(--gyellow) 0 75%, var(--ggreen) 0)"
          : "var(--line)",
      }}
    >
      <span className="relative grid size-full place-items-center overflow-hidden rounded-full border-2 border-card bg-gblue font-medium text-on-blue">
        {user.photoURL ? (
          <Image
            src={user.photoURL}
            alt=""
            fill
            sizes={`${size}px`}
            unoptimized
            className="object-cover"
          />
        ) : (
          initials
        )}
      </span>
    </span>
  );
}

const itemClass =
  "flex min-h-9 items-center gap-3 rounded-xl px-3 py-2 text-[13px] hover:bg-wash focus-visible:bg-wash";

export default function UserMenu({
  user,
  onLogout,
}: {
  user: HeaderUser;
  onLogout: () => void;
}) {
  return (
    <Dropdown
      label={`Account menu for ${user.name}`}
      width="w-[min(17rem,calc(100vw-1.5rem))]"
      triggerClassName="flex h-10 max-w-44 items-center gap-2 rounded-full border border-border bg-card px-1.5 pr-2.5 hover:bg-wash sm:max-w-56 sm:pr-3"
      trigger={
        <>
          <Avatar user={user} size={34} />
          <span className="hidden max-w-28 truncate text-sm sm:inline">
            {user.name.split(" ")[0]}
          </span>
          <span aria-hidden="true" className="text-xs text-mute">
            ▾
          </span>
        </>
      }
    >
      {(close) => (
        <div>
          <div className="flex items-center gap-2.5 p-3.5">
            <Avatar user={user} size={44} />
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold leading-5">{user.name}</p>
              <p className="truncate text-[11px] leading-4 text-mute">{user.email}</p>
              <span className="mt-0.5 inline-block rounded-full bg-gblue/10 px-2 py-0.5 text-[10px] italic leading-3 font-medium capitalize text-gblue">
                {user.role === "superadmin" ? "Superadmin" : user.role}
              </span>
            </div>
          </div>
          <div className="px-3.5 pb-2.5">
            <ThemeToggle variant="radio" compact />
          </div>
          <nav aria-label="Account" className="px-2 pb-1">
            <Link href="/profile" onClick={close} className={itemClass}>
              <UserRound aria-hidden="true" className="size-4 text-mute" />
              View profile
            </Link>
            <Link href="/settings" onClick={close} className={itemClass}>
              <Settings aria-hidden="true" className="size-4 text-mute" />
              Settings
            </Link>
            <Link href="/my-certificates" onClick={close} className={itemClass}>
              <Award aria-hidden="true" className="size-4 text-mute" />
              My certificates
            </Link>
            <Link
              href="/"
              target="_blank"
              rel="noreferrer"
              onClick={close}
              className={itemClass}
            >
              <Globe2 aria-hidden="true" className="size-4 text-mute" />
              Visit public site
              <ArrowUpRight
                aria-hidden="true"
                className="ml-auto size-4 text-mute"
              />
            </Link>
          </nav>
          <div className="mx-3 border-t border-line py-1.5">
            <button
              type="button"
              onClick={() => {
                close();
                onLogout();
              }}
              className={`${itemClass} w-full text-gred`}
            >
              <LogOut aria-hidden="true" className="size-4" />
              Log out
            </button>
          </div>
        </div>
      )}
    </Dropdown>
  );
}
