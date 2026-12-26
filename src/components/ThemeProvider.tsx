"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth, isFirebaseConfigured } from "@/lib/firebase";
import { saveSettingsSection } from "@/app/(member)/settings/actions";

export type ThemeChoice = "light" | "dark" | "system";
type ThemeContextValue = {
  theme: ThemeChoice;
  mounted: boolean;
  setTheme: (theme: ThemeChoice) => Promise<boolean>;
};
const ThemeContext = createContext<ThemeContextValue | null>(null);
const validTheme = (value: unknown): value is ThemeChoice =>
  value === "light" || value === "dark" || value === "system";

function applyTheme(choice: ThemeChoice, systemDark: boolean) {
  const dark = choice === "dark" || (choice === "system" && systemDark);
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.dataset.theme = choice;
  document
    .querySelectorAll('meta[name="theme-color"]')
    .forEach((meta) =>
      meta.setAttribute("content", dark ? "#131314" : "#ffffff"),
    );
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeChoice>("system");
  const [mounted, setMounted] = useState(false);
  const themeRef = useRef<ThemeChoice>("system");
  const setTheme = useCallback(async (choice: ThemeChoice) => {
    themeRef.current = choice;
    setThemeState(choice);
    try {
      localStorage.setItem("theme", choice);
    } catch {
      // The in-memory choice still applies when storage is unavailable.
    }
    applyTheme(
      choice,
      window.matchMedia("(prefers-color-scheme: dark)").matches,
    );
    if (auth.currentUser) {
      try {
        await saveSettingsSection("preferences", { theme: choice });
      } catch {
        return false;
      }
    }
    return true;
  }, []);

  useEffect(() => {
    let local: ThemeChoice = "system";
    try {
      const saved = localStorage.getItem("theme");
      if (validTheme(saved)) local = saved;
    } catch {
      // Use the system preference when local storage is unavailable.
    }
    themeRef.current = local;
    setThemeState(local);
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    applyTheme(local, media.matches);
    setMounted(true);

    const onStorage = (event: StorageEvent) => {
      if (event.key !== "theme") return;
      const next = validTheme(event.newValue) ? event.newValue : "system";
      themeRef.current = next;
      setThemeState(next);
      applyTheme(next, media.matches);
    };
    const onSystemChange = (event: MediaQueryListEvent) => {
      if (themeRef.current === "system") applyTheme("system", event.matches);
    };
    window.addEventListener("storage", onStorage);
    media.addEventListener("change", onSystemChange);
    const unsubscribe = isFirebaseConfigured
      ? onAuthStateChanged(auth, async (user) => {
          if (!user) return;
          try {
            const { getDoc, doc } = await import("firebase/firestore");
            const { db } = await import("@/lib/firebase");
            const snapshot = await getDoc(
              doc(db, "platforms/gdg/users", user.uid),
            );
            const accountTheme = snapshot.data()?.settings?.preferences?.theme;
            if (!validTheme(accountTheme)) return;
            themeRef.current = accountTheme;
            setThemeState(accountTheme);
            try {
              localStorage.setItem("theme", accountTheme);
            } catch {
              /* local preference only */
            }
            applyTheme(accountTheme, media.matches);
          } catch {
            // Keep the local/system preference if account settings are unavailable.
          }
        })
      : () => {};
    return () => {
      window.removeEventListener("storage", onStorage);
      media.removeEventListener("change", onSystemChange);
      unsubscribe();
    };
  }, []);

  const value = useMemo(
    () => ({ theme, mounted, setTheme }),
    [theme, mounted, setTheme],
  );
  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used inside ThemeProvider");
  return context;
}
