"use client";

import { useState, type ReactNode } from "react";

const tabs = [
  { id: "registrations", label: "First registrations" },
  { id: "clients", label: "Platform clients" },
  { id: "sessions", label: "Active sessions" },
] as const;

export default function CentralSigninTabs({
  registrations,
  clients,
  sessions,
}: {
  registrations: ReactNode;
  clients: ReactNode;
  sessions: ReactNode;
}) {
  const [selected, setSelected] =
    useState<(typeof tabs)[number]["id"]>("registrations");
  const content = {
    registrations,
    clients,
    sessions,
  }[selected];

  return (
    <div>
      <div
        role="tablist"
        aria-label="Central sign-in administration"
        className="flex gap-1 overflow-x-auto border-b border-line"
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            id={`sso-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={selected === tab.id}
            tabIndex={selected === tab.id ? 0 : -1}
            aria-controls="sso-tab-panel"
            onClick={() => setSelected(tab.id)}
            onKeyDown={(event) => {
              if (event.key !== "ArrowLeft" && event.key !== "ArrowRight")
                return;
              event.preventDefault();
              const current = tabs.findIndex((item) => item.id === selected);
              const direction = event.key === "ArrowRight" ? 1 : -1;
              const next =
                tabs[(current + direction + tabs.length) % tabs.length];
              setSelected(next.id);
              document.getElementById(`sso-tab-${next.id}`)?.focus();
            }}
            className={`shrink-0 border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
              selected === tab.id
                ? "border-gblue text-gblue"
                : "border-transparent text-mute hover:text-ink"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <div
        id="sso-tab-panel"
        role="tabpanel"
        aria-labelledby={`sso-tab-${selected}`}
        className="pt-6"
      >
        {content}
      </div>
    </div>
  );
}
