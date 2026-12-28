"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Monitor, Moon, Sun } from "lucide-react";
import { useTheme, type ThemeChoice } from "@/components/ThemeProvider";

const choices: { value: ThemeChoice; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
];

export default function ThemeToggle({
  variant = "menu",
  onChange,
  compact = false,
}: {
  variant?: "menu" | "radio";
  onChange?: (theme: ThemeChoice) => void;
  compact?: boolean;
}) {
  const { theme, mounted, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const firstItem = useRef<HTMLButtonElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    firstItem.current?.focus();
    const closeOnOutside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutside);
    return () => document.removeEventListener("pointerdown", closeOnOutside);
  }, [open]);

  async function choose(value: ThemeChoice) {
    onChange?.(value);
    setError(false);
    if (!(await setTheme(value))) setError(true);
    setOpen(false);
    trigger.current?.focus();
  }

  if (variant === "radio") {
    return (
      <fieldset className={compact ? "" : "mt-5"}>
        {!compact && <legend className="font-medium">Appearance</legend>}
        {!compact && (
          <p className="mt-1 text-sm text-mute">
            Choose how the website looks on this device.
          </p>
        )}
        <div
          role="radiogroup"
          aria-label="Theme"
          className={`${compact ? "grid grid-cols-3 gap-1 rounded-full bg-wash p-1" : "mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3"}`}
        >
          {choices.map((choice) => (
            <label
              key={choice.value}
              className={`flex min-w-0 cursor-pointer items-center justify-center rounded-full text-xs font-medium ${compact ? "min-h-9 gap-1.5 px-1.5" : "gap-2 rounded-xl border border-line bg-card px-4 py-3"} ${mounted && theme === choice.value ? "bg-gblue/10 text-gblue" : "text-ink hover:bg-card"}`}
            >
              <input
                type="radio"
                name="theme-choice"
                value={choice.value}
                checked={mounted && theme === choice.value}
                onChange={() => void choose(choice.value)}
                className="sr-only"
              />
              <span className="flex min-w-0 items-center gap-1.5">
                {choice.value === "light" ? (
                  <Sun aria-hidden="true" className="size-3.5 shrink-0" />
                ) : choice.value === "dark" ? (
                  <Moon aria-hidden="true" className="size-3.5 shrink-0" />
                ) : (
                  <Monitor aria-hidden="true" className="size-3.5 shrink-0" />
                )}
                <span className="truncate">{choice.label}</span>
              </span>
            </label>
          ))}
        </div>
        {error && (
          <p role="status" className={`${compact ? "mt-1" : "mt-2"} text-sm text-gred`}>
            Theme changed here, but could not sync it to your account.
          </p>
        )}
      </fieldset>
    );
  }

  const ThemeIcon =
    theme === "light" ? Sun : theme === "dark" ? Moon : Monitor;
  const currentLabel = mounted
    ? `Theme: ${choices.find((choice) => choice.value === theme)?.label}`
    : "Choose theme";

  return (
    <div ref={root} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") setOpen(false);
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
          }
        }}
        aria-label={currentLabel}
        title={currentLabel}
        className={`flex items-center justify-center rounded-full border border-line text-ink transition-colors hover:bg-wash ${compact ? "size-10 p-0" : "px-3 py-2 text-sm"}`}
      >
        {compact ? (
          <ThemeIcon aria-hidden="true" className="size-[18px]" />
        ) : (
          currentLabel
        )}
      </button>
      {open && (
        <div
          role="menu"
          aria-label="Choose theme"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setOpen(false);
              trigger.current?.focus();
              return;
            }
            if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
            event.preventDefault();
            const items = Array.from(
              root.current?.querySelectorAll<HTMLButtonElement>(
                '[role="menuitemradio"]',
              ) ?? [],
            );
            const current = items.indexOf(
              document.activeElement as HTMLButtonElement,
            );
            const delta = event.key === "ArrowDown" ? 1 : -1;
            items[(current + delta + items.length) % items.length]?.focus();
          }}
          className="absolute right-0 top-11 z-50 w-36 rounded-xl border border-line bg-card p-1 shadow-lg"
        >
          {choices.map((choice, index) => (
            <button
              key={choice.value}
              ref={index === 0 ? firstItem : undefined}
              type="button"
              role="menuitemradio"
              aria-checked={mounted && theme === choice.value}
              onClick={() => void choose(choice.value)}
              className="block w-full rounded-lg px-3 py-2 text-left text-sm text-ink hover:bg-wash"
            >
              {choice.label}
              {mounted && theme === choice.value && (
                <Check aria-hidden="true" className="ml-2 inline size-4" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
