"use client";

import { useEffect, useState } from "react";
import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase";
import type { UserSettings } from "@/lib/settings";
import { saveSettingsSection } from "../actions";
import ThemeToggle from "@/components/ThemeToggle";

type Section = keyof UserSettings;
type Props = {
  initial: UserSettings;
  account: { name: string; email: string; role: string; created: string };
};
const nav: { id: Section | "security" | "data"; label: string }[] = [
  { id: "notifications", label: "Notifications" },
  { id: "privacy", label: "Privacy" },
  { id: "preferences", label: "Preferences" },
  { id: "security", label: "Security" },
  { id: "data", label: "Your data" },
];
const descriptions: Record<Section, string> = {
  notifications: "Choose the updates you want to receive by email.",
  privacy: "Control how your profile and certificates are shown.",
  preferences: "Set how the member area works for you.",
};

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
    <div className="flex items-center justify-between gap-4 py-3">
      <div>
        <p className="font-medium text-ink">{label}</p>
        <p className="text-sm text-mute">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-label={label}
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-7 w-12 shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gblue ${checked ? "bg-gblue" : "bg-mute/40"}`}
      >
        <span
          className={`absolute top-1 h-5 w-5 rounded-full bg-card transition-transform motion-reduce:transition-none ${checked ? "translate-x-6" : "translate-x-1"}`}
        />
      </button>
    </div>
  );
}

export default function SettingsForm({ initial, account }: Props) {
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [active, setActive] = useState("notifications");
  const [messages, setMessages] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const dirty = JSON.stringify(saved) !== JSON.stringify(draft);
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
    setMessages((m) => ({ ...m, [section]: "" }));
    try {
      await saveSettingsSection(
        section,
        draft[section] as unknown as Record<string, unknown>,
      );
      setSaved((current) => ({ ...current, [section]: draft[section] }));
      setMessages((m) => ({ ...m, [section]: "Saved" }));
    } catch (error) {
      setMessages((m) => ({
        ...m,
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
    <div className="mt-4 flex items-center gap-3">
      <button
        type="button"
        disabled={
          busy === section ||
          JSON.stringify(saved[section]) === JSON.stringify(draft[section])
        }
        onClick={() => void save(section)}
        className="rounded-full bg-gblue px-5 py-2 text-sm font-medium text-on-blue disabled:cursor-not-allowed disabled:opacity-40"
      >
        {busy === section ? "Saving…" : "Save"}
      </button>
      <span
        role={messages[section] === "Saved" ? "status" : undefined}
        className={`text-sm ${messages[section] === "Saved" ? "text-ggreen" : "text-gred"}`}
      >
        {messages[section]}
      </span>
    </div>
  );
  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[210px_1fr]">
      <nav
        aria-label="Settings sections"
        className="sticky top-3 z-10 flex h-fit gap-2 overflow-x-auto rounded-xl bg-wash p-2 lg:top-6 lg:flex-col"
      >
        {[
          { id: "account", label: "Account" },
          ...nav,
          { id: "danger", label: "Danger zone" },
        ].map((item) => (
          <a
            key={item.id}
            href={`#${item.id}`}
            onClick={() => setActive(item.id)}
            className={`shrink-0 rounded-full px-3 py-2 text-sm ${active === item.id ? "bg-card font-medium text-gblue shadow-sm" : "text-mute"}`}
          >
            {item.label}
          </a>
        ))}
      </nav>
      <div className="space-y-5">
        <section
          id="account"
          data-settings-section
          className="scroll-mt-24 rounded-2xl border border-border bg-card p-5 sm:p-6"
        >
          <h2 className="text-xl font-semibold">Account</h2>
          <p className="mt-1 text-sm text-mute">
            Your sign-in identity and member profile.
          </p>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-sm text-mute">Display name</dt>
              <dd className="font-medium">{account.name}</dd>
            </div>
            <div>
              <dt className="text-sm text-mute">Email</dt>
              <dd className="font-medium">
                {account.email}{" "}
                <span className="text-xs text-mute">(Google account)</span>
              </dd>
            </div>
            <div>
              <dt className="text-sm text-mute">Role</dt>
              <dd className="font-medium capitalize">{account.role}</dd>
            </div>
            <div>
              <dt className="text-sm text-mute">Member since</dt>
              <dd className="font-medium">{account.created}</dd>
            </div>
          </dl>
          <p className="mt-4 text-sm text-mute">
            Edit your public member details on{" "}
            <a className="text-gblue underline" href="/profile">
              Profile
            </a>
            .
          </p>
        </section>
        <section
          id="notifications"
          data-settings-section
          className="scroll-mt-24 rounded-2xl border border-border bg-card p-5 sm:p-6"
        >
          <h2 className="text-xl font-semibold">Notifications</h2>
          <p className="mt-1 text-sm text-mute">{descriptions.notifications}</p>
          <div className="mt-3 divide-y divide-border">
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
              "Hear about upcoming events.",
            )}
            {switcher(
              "notifications",
              "eventReminders",
              "Event reminders",
              "Reminders for events you registered for.",
            )}
            {switcher(
              "notifications",
              "certificateIssued",
              "Certificate issued",
              "Get notified when a certificate is ready.",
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
        </section>
        <section
          id="privacy"
          data-settings-section
          className="scroll-mt-24 rounded-2xl border border-border bg-card p-5 sm:p-6"
        >
          <h2 className="text-xl font-semibold">Privacy</h2>
          <p className="mt-1 text-sm text-mute">{descriptions.privacy}</p>
          <div className="mt-3 divide-y divide-border">
            {switcher(
              "privacy",
              "profileVisibleToMembers",
              "Show my profile to members",
              "Let signed-in members find your profile.",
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
              "Anyone with a certificate link can see it.",
            )}
            {switcher(
              "privacy",
              "hidePhoneFromAdmins",
              "Hide my phone from admins",
              "Hide it from admin member details.",
            )}
          </div>
          <p className="mt-3 text-xs text-mute">
            Your account and event records are used to run chapter activities.
            Visibility depends on these preferences and your role.
          </p>
          {saveButton("privacy")}
        </section>
        <section
          id="preferences"
          data-settings-section
          className="scroll-mt-24 rounded-2xl border border-border bg-card p-5 sm:p-6"
        >
          <h2 className="text-xl font-semibold">Preferences</h2>
          <p className="mt-1 text-sm text-mute">{descriptions.preferences}</p>
          <ThemeToggle
            variant="radio"
            onChange={(theme) => update("preferences", { ...draft.preferences, theme })}
          />
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium">
              Default page after login
              <select
                value={draft.preferences.startPage}
                onChange={(e) =>
                  update("preferences", {
                    ...draft.preferences,
                    startPage: e.target
                      .value as UserSettings["preferences"]["startPage"],
                  })
                }
                className="mt-1 block w-full rounded-xl border border-border bg-card p-3"
              >
                <option value="dashboard">Dashboard</option>
                <option value="events">Events</option>
                <option value="profile">Profile</option>
              </select>
            </label>
            <label className="text-sm font-medium">
              Time zone
              <input
                value={draft.preferences.timeZone}
                onChange={(e) =>
                  update("preferences", {
                    ...draft.preferences,
                    timeZone: e.target.value,
                  })
                }
                className="mt-1 block w-full rounded-xl border border-border p-3"
              />
            </label>
            <label className="text-sm font-medium">
              Date format
              <select
                value={draft.preferences.dateFormat}
                onChange={(e) =>
                  update("preferences", {
                    ...draft.preferences,
                    dateFormat: e.target
                      .value as UserSettings["preferences"]["dateFormat"],
                  })
                }
                className="mt-1 block w-full rounded-xl border border-border bg-card p-3"
              >
                <option value="d MMM yyyy">20 Dec 2026</option>
                <option value="dd/MM/yyyy">20/12/2026</option>
              </select>
            </label>
          </div>
          {switcher(
            "preferences",
            "sidebarCollapsed",
            "Start with sidebar collapsed",
            "This preference follows your account across devices.",
          )}
          {saveButton("preferences")}
        </section>
        <section
          id="security"
          data-settings-section
          className="scroll-mt-24 rounded-2xl border border-border bg-card p-5 sm:p-6"
        >
          <h2 className="text-xl font-semibold">Security and sessions</h2>
          <p className="mt-1 text-sm text-mute">
            Signed in with Google as {account.email}.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={async () => {
                await fetch("/api/auth/logout", { method: "POST" });
                await signOut(auth);
                window.location.href = "/login";
              }}
              className="rounded-full border border-border px-4 py-2 text-sm"
            >
              Sign out of this device
            </button>
            <a
              href="https://myaccount.google.com/security"
              target="_blank"
              rel="noreferrer"
              className="rounded-full border border-border px-4 py-2 text-sm"
            >
              Manage Google account
            </a>
          </div>
        </section>
        <section
          id="data"
          data-settings-section
          className="scroll-mt-24 rounded-2xl border border-border bg-card p-5 sm:p-6"
        >
          <h2 className="text-xl font-semibold">Your data</h2>
          <p className="mt-2 text-sm text-mute">
            The club stores your member profile, event registrations,
            certificate metadata and newsletter preference to operate chapter
            activities.
          </p>
          <button
            type="button"
            disabled
            className="mt-4 rounded-full border border-border px-4 py-2 text-sm opacity-50"
          >
            Download my data (not available yet)
          </button>
        </section>
        <section
          id="danger"
          data-settings-section
          className="scroll-mt-24 rounded-2xl border border-gred/40 bg-card p-5 sm:p-6"
        >
          <h2 className="text-xl font-semibold text-gred">Danger zone</h2>
          <p className="mt-2 text-sm text-mute">
            Account deletion is not available here yet. Contact the chapter
            admins for help.
          </p>
        </section>
      </div>
    </div>
  );
}
