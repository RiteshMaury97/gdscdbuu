"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { signOut } from "firebase/auth";
import {
  Bell,
  CircleUserRound,
  Download,
  LockKeyhole,
  Palette,
  SlidersHorizontal,
  TriangleAlert,
  UserRound,
  UserRoundX,
  Shield,
} from "lucide-react";
import { auth } from "@/lib/firebase";
import type { UserSettings } from "@/lib/settings";
import { saveSettingsSection } from "../actions";
import ThemeToggle from "@/components/ThemeToggle";

type Section = keyof UserSettings;
type Props = {
  initial: UserSettings;
  account: { name: string; email: string; role: string; created: string };
};

const nav = [
  { id: "account", label: "Account", icon: UserRound },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "privacy", label: "Privacy", icon: LockKeyhole },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "preferences", label: "Preferences", icon: SlidersHorizontal },
  { id: "security", label: "Security", icon: Shield },
  { id: "data", label: "Your data", icon: Download },
  { id: "danger", label: "Danger zone", icon: TriangleAlert, danger: true },
];

function Switch({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 border-t border-line py-3.5">
      <div className="min-w-0">
        <p className="font-medium text-ink">{label}</p>
        <p className="text-sm text-mute">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-label={label}
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 shrink-0 rounded-full border border-line transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gblue ${checked ? "bg-gblue" : "bg-wash"}`}
      >
        <span
          className={`absolute top-1 size-5 rounded-full bg-card shadow-sm transition-transform motion-reduce:transition-none ${checked ? "translate-x-6" : "translate-x-1"}`}
        />
      </button>
    </div>
  );
}

function SettingsSection({
  id,
  title,
  description,
  children,
  className = "",
}: {
  id: string;
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      id={id}
      data-settings-section
      className={`scroll-mt-24 rounded-2xl border border-line bg-card p-5 sm:p-6 ${className}`}
    >
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-ink">{title}</h2>
        {description && <p className="mt-1 text-sm text-mute">{description}</p>}
      </div>
      {children}
    </section>
  );
}

export default function SettingsForm({ initial, account }: Props) {
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [active, setActive] = useState("account");
  const [messages, setMessages] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [exportBusy, setExportBusy] = useState(false);
  const [exportMessage, setExportMessage] = useState("");
  const dirty = JSON.stringify(saved) !== JSON.stringify(draft);

  async function downloadData() {
    setExportBusy(true);
    setExportMessage("");
    try {
      const response = await fetch("/api/profile/export", {
        cache: "no-store",
        credentials: "same-origin",
      });
      if (!response.ok) {
        const result = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        throw new Error(result?.error || "Could not download your data.");
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `gdg-dbuu-data-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setExportMessage("Your data export has downloaded.");
    } catch (cause) {
      setExportMessage(
        cause instanceof Error ? cause.message : "Could not download your data.",
      );
    } finally {
      setExportBusy(false);
    }
  }

  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (dirty) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [dirty]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort(
            (a, b) => a.boundingClientRect.top - b.boundingClientRect.top,
          )[0];
        if (visible) setActive(visible.target.id);
      },
      { rootMargin: "-20% 0px -65% 0px" },
    );
    document
      .querySelectorAll("[data-settings-section]")
      .forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, []);

  async function save(section: Section) {
    setBusy(section);
    setMessages((current) => ({ ...current, [section]: "" }));
    try {
      await saveSettingsSection(
        section,
        draft[section] as unknown as Record<string, unknown>,
      );
      setSaved((current) => ({ ...current, [section]: draft[section] }));
      setMessages((current) => ({ ...current, [section]: "Saved" }));
    } catch (error) {
      setMessages((current) => ({
        ...current,
        [section]:
          error instanceof Error
            ? error.message
            : "Could not save. Check your connection and try again.",
      }));
    } finally {
      setBusy(null);
    }
  }

  function update<K extends Section>(section: K, value: UserSettings[K]) {
    setDraft((current) => ({ ...current, [section]: value }));
    setMessages((current) => ({ ...current, [section]: "" }));
  }

  const switcher = (
    section: Section,
    key: string,
    label: string,
    hint: string,
  ) => {
    const current = draft[section] as Record<string, boolean>;
    return (
      <Switch
        key={key}
        label={label}
        description={hint}
        checked={current[key]}
        onChange={(value) =>
          update(section, {
            ...draft[section],
            [key]: value,
          } as UserSettings[Section])
        }
      />
    );
  };

  const saveButton = (section: Section) => (
    <div className="mt-4 flex min-h-10 items-center gap-3">
      <button
        type="button"
        disabled={
          busy === section ||
          JSON.stringify(saved[section]) === JSON.stringify(draft[section])
        }
        onClick={() => void save(section)}
        className="rounded-full bg-gblue px-5 py-2 text-sm font-medium text-on-blue disabled:cursor-not-allowed disabled:opacity-40"
      >
        {busy === section ? "Saving…" : "Save changes"}
      </button>
      <span
        role={messages[section] ? "status" : undefined}
        className={`text-sm ${messages[section] === "Saved" ? "text-ggreen" : "text-gred"}`}
      >
        {messages[section]}
      </span>
    </div>
  );

  return (
    <div className="mt-7 grid gap-6 lg:grid-cols-[210px_minmax(0,1fr)]">
      <nav
        aria-label="Settings sections"
        className="sticky top-3 z-10 flex h-fit gap-1 overflow-x-auto rounded-2xl border border-line bg-card p-2 lg:top-6 lg:flex-col lg:border-0 lg:bg-transparent lg:p-0"
      >
        {nav.map(({ id, label, icon: Icon, danger }) => (
          <a
            key={id}
            href={`#${id}`}
            onClick={() => setActive(id)}
            aria-current={active === id ? "location" : undefined}
            className={`flex shrink-0 items-center gap-3 rounded-xl border-l-[3px] px-3 py-2.5 text-sm transition-colors ${active === id ? "border-gblue bg-gblue/10 font-semibold text-gblue" : "border-transparent text-mute hover:bg-wash hover:text-ink"} ${danger ? "text-gred hover:text-gred" : ""}`}
          >
            <Icon aria-hidden="true" className="size-4" />
            {label}
          </a>
        ))}
      </nav>

      <div className="min-w-0 space-y-5">
        <SettingsSection
          id="account"
          title="Account"
          description="Your Google sign-in and member profile."
        >
          <div className="overflow-hidden rounded-2xl border border-line">
            <div className="grid h-2 grid-cols-4" aria-hidden="true">
              <span className="bg-gblue" />
              <span className="bg-gred" />
              <span className="bg-gyellow" />
              <span className="bg-ggreen" />
            </div>
            <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
              <div className="flex min-w-0 flex-1 items-center gap-4">
                <div
                  className="grid size-16 shrink-0 place-items-center rounded-full bg-gblue text-2xl font-semibold text-on-blue"
                  aria-hidden="true"
                >
                  {account.name.trim().charAt(0).toUpperCase() || (
                    <CircleUserRound className="size-7" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate text-lg font-semibold text-ink">
                      {account.name}
                    </h3>
                    <span className="rounded-full bg-gblue/10 px-3 py-1 text-xs font-semibold capitalize text-gblue">
                      {account.role}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-sm text-mute">
                    {account.email} · Google account
                  </p>
                  <p className="text-sm text-mute">
                    Member since {account.created}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 sm:shrink-0">
                <a
                  href="https://myaccount.google.com/personal-info"
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-xl border border-line px-4 py-2.5 text-sm font-medium text-ink hover:bg-wash"
                >
                  Change photo
                </a>
                <Link
                  href="/profile"
                  className="rounded-xl border border-line px-4 py-2.5 text-sm font-medium text-ink hover:bg-wash"
                >
                  View profile
                </Link>
              </div>
            </div>
          </div>
        </SettingsSection>

        <SettingsSection
          id="notifications"
          title="Notifications"
          description="Choose which emails you want to receive."
        >
          <div>
            {switcher(
              "notifications",
              "newsletter",
              "Newsletter",
              "Monthly updates from the chapter.",
            )}
            {switcher(
              "notifications",
              "eventAnnouncements",
              "New event announcements",
              "News about upcoming events.",
            )}
            {switcher(
              "notifications",
              "eventReminders",
              "Event reminders",
              "A reminder before events you registered for.",
            )}
            {switcher(
              "notifications",
              "certificateIssued",
              "Certificate issued",
              "Get notified when your certificate is ready.",
            )}
            {switcher(
              "notifications",
              "registrationUpdates",
              "Registration updates",
              "Approval, waitlist and cancellation updates.",
            )}
          </div>
          <p className="mt-3 text-xs text-mute">
            Important account emails, such as security notices, are always sent.
            Email delivery depends on the club&apos;s mail setup.
          </p>
          {saveButton("notifications")}
        </SettingsSection>

        <SettingsSection
          id="privacy"
          title="Privacy"
          description="Control who sees your profile and certificates."
        >
          <div>
            {switcher(
              "privacy",
              "profileVisibleToMembers",
              "Show my profile to members",
              "Let signed-in members find you.",
            )}
            {["core", "lead", "admin"].includes(account.role) &&
              switcher(
                "privacy",
                "showOnTeamPage",
                "Show my name on the Team page",
                "Display your team entry publicly.",
              )}
            {switcher(
              "privacy",
              "certificatesViewableByLink",
              "Allow certificate viewing by link",
              "Anyone with a certificate link can view it.",
            )}
            {switcher(
              "privacy",
              "hidePhoneFromAdmins",
              "Hide my phone from admins",
              "Keep it off admin member details.",
            )}
          </div>
          <p className="mt-3 text-xs text-mute">
            Your account and event records are used to run chapter activities.
            Visibility depends on these preferences and your role.
          </p>
          {saveButton("privacy")}
        </SettingsSection>

        <SettingsSection
          id="appearance"
          title="Appearance"
          description="Choose how the website looks on this device."
        >
          <ThemeToggle
            compact
            variant="radio"
            onChange={(theme) =>
              update("preferences", { ...draft.preferences, theme })
            }
          />
        </SettingsSection>

        <SettingsSection
          id="preferences"
          title="Preferences"
          description="Set how the member area works for you."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-ink">
              Default page after login
              <select
                value={draft.preferences.startPage}
                onChange={(event) =>
                  update("preferences", {
                    ...draft.preferences,
                    startPage: event.target
                      .value as UserSettings["preferences"]["startPage"],
                  })
                }
                className="mt-1.5 block w-full rounded-xl border border-line bg-card px-3.5 py-3 text-ink focus-visible:outline-2 focus-visible:outline-gblue"
              >
                <option value="dashboard">Dashboard</option>
                <option value="events">Events</option>
                <option value="profile">Profile</option>
              </select>
            </label>
            <label className="text-sm font-medium text-ink">
              Time zone
              <input
                value={draft.preferences.timeZone}
                onChange={(event) =>
                  update("preferences", {
                    ...draft.preferences,
                    timeZone: event.target.value,
                  })
                }
                className="mt-1.5 block w-full rounded-xl border border-line bg-card px-3.5 py-3 text-ink focus-visible:outline-2 focus-visible:outline-gblue"
              />
            </label>
            <label className="text-sm font-medium text-ink sm:col-span-2">
              Date format
              <select
                value={draft.preferences.dateFormat}
                onChange={(event) =>
                  update("preferences", {
                    ...draft.preferences,
                    dateFormat: event.target
                      .value as UserSettings["preferences"]["dateFormat"],
                  })
                }
                className="mt-1.5 block w-full rounded-xl border border-line bg-card px-3.5 py-3 text-ink focus-visible:outline-2 focus-visible:outline-gblue sm:max-w-sm"
              >
                <option value="d MMM yyyy">20 Dec 2026</option>
                <option value="dd/MM/yyyy">20/12/2026</option>
              </select>
            </label>
          </div>
          <div className="mt-2">
            {switcher(
              "preferences",
              "sidebarCollapsed",
              "Start with sidebar collapsed",
              "This preference follows your account across devices.",
            )}
          </div>
          {saveButton("preferences")}
        </SettingsSection>

        <SettingsSection
          id="security"
          title="Security"
          description="Manage your sign-in session and Google account."
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="font-medium text-ink">Signed in with Google</p>
              <p className="truncate text-sm text-mute">{account.email}</p>
            </div>
            <button
              type="button"
              onClick={async () => {
                await fetch("/api/auth/logout", { method: "POST" });
                await signOut(auth);
                window.location.href = "/login";
              }}
              className="rounded-xl border border-line px-4 py-2.5 text-sm font-medium text-ink hover:bg-wash"
            >
              Sign out of this device
            </button>
            <a
              href="https://myaccount.google.com/security"
              target="_blank"
              rel="noreferrer"
              className="rounded-xl border border-line px-4 py-2.5 text-center text-sm font-medium text-ink hover:bg-wash"
            >
              Manage Google account
            </a>
          </div>
        </SettingsSection>

        <SettingsSection
          id="data"
          title="Your data"
          description="Review the information used to run chapter activities."
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-medium text-ink">Download my data</p>
              <p className="text-sm text-mute">
              Profile, registrations, certificates and newsletter status as JSON.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void downloadData()}
              disabled={exportBusy}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-line px-4 py-2.5 text-sm font-medium text-ink disabled:opacity-50"
            >
              <Download aria-hidden="true" className="size-4" />
              {exportBusy ? "Preparing…" : "Download"}
            </button>
          </div>
          {exportMessage && (
            <p role="status" className="mt-3 text-sm text-mute">
              {exportMessage}
            </p>
          )}
          <p className="mt-3 text-xs text-mute">
            Stored data includes your member profile, event registrations,
            certificate metadata and newsletter preference.
          </p>
        </SettingsSection>

        <SettingsSection
          id="danger"
          title="Danger zone"
          description="Account removal needs a fresh Google sign-in."
          className="border-gred/30 bg-gred/5"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-xl text-sm text-mute">
              Deleting your account removes your profile and registrations.
              Issued certificates remain valid.
            </p>
            <Link
              href="/profile"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-gred/40 px-4 py-2.5 text-sm font-medium text-gred hover:bg-gred/10"
            >
              <UserRoundX aria-hidden="true" className="size-4" />
              Manage account deletion
            </Link>
          </div>
        </SettingsSection>
      </div>
    </div>
  );
}
