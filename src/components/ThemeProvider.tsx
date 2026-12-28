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

async function sweepThemeWave(dark: boolean) {
  const wave = document.getElementById("theme-wave");
  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  if (!wave || reducedMotion || wave.dataset.running === "true") return;

  const layers = Array.from(wave.querySelectorAll<HTMLElement>("[data-wave-layer]"));
  const colors = dark
    ? ["#533d9c", "#211b42", "#08090c"]
    : ["#fbbc04", "#fce8b2", "#fff8e1"];
  wave.dataset.mode = dark ? "dark" : "light";
  wave.dataset.running = "true";
  wave.hidden = false;
  const animations = layers.map((layer, index) => {
    layer.style.color = colors[index];
    const direction = index % 2 === 0 ? 1 : -1;
    return layer.animate(
      [
        { transform: `translate(${direction * 5}%, 100vh)` },
        { transform: "translate(0, -18vh)", offset: 0.48 },
        { transform: `translate(${-direction * 3}%, -18vh)`, offset: 0.57 },
        { transform: `translate(${-direction * 8}%, -145vh)` },
      ],
      {
        duration: 1550,
        delay: index * 110,
        easing: "cubic-bezier(.7, 0, .2, 1)",
        fill: "both",
      },
    );
  });
  try {
    await Promise.all(animations.map((animation) => animation.finished));
  } finally {
    for (const animation of animations) animation.cancel();
    wave.hidden = true;
    wave.dataset.running = "false";
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeChoice>("system");
  const [mounted, setMounted] = useState(false);
  const themeRef = useRef<ThemeChoice>("system");
  const setTheme = useCallback(async (choice: ThemeChoice) => {
    const systemDark = window.matchMedia(
      "(prefers-color-scheme: dark)",
    ).matches;
    const wasDark = document.documentElement.classList.contains("dark");
    const becomesDark = choice === "dark" || (choice === "system" && systemDark);
    if (wasDark !== becomesDark) await sweepThemeWave(becomesDark);
    themeRef.current = choice;
    setThemeState(choice);
    try {
      localStorage.setItem("theme", choice);
    } catch {
      // The in-memory choice still applies when storage is unavailable.
    }
    applyTheme(
      choice,
      systemDark,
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
    <ThemeContext.Provider value={value}>
      {children}
      <div id="theme-wave" aria-hidden="true" hidden>
        {[0, 1, 2].map((layer) => (
          <div key={layer} data-wave-layer>
            <svg viewBox="0 0 100 140" preserveAspectRatio="none">
              <path d="M0 12C8 0 17 0 25 9s18 9 25-2 18-10 25 1 17 9 25-3V126c-9 14-17 12-25 3s-17-10-25 1-18 9-25-1-17-10-25 1Z" />
            </svg>
            {layer === 2 && (
              <>
                <span className="theme-wave-eye theme-wave-eye-left" />
                <span className="theme-wave-eye theme-wave-eye-right" />
              </>
            )}
          </div>
        ))}
      </div>
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used inside ThemeProvider");
  return context;
}
