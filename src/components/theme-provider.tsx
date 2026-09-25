"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Theme = "light" | "dark";
export type Scene = "classic" | "ocean" | "forest" | "beach" | "sunset" | "aurora";
const STORAGE_KEY = "docket-theme";
const SCENE_STORAGE_KEY = "docket-scene";
export const SCENES: { id: Scene; label: string }[] = [
  { id: "classic", label: "Classic" },
  { id: "ocean", label: "Ocean" },
  { id: "forest", label: "Forest" },
  { id: "beach", label: "Beach" },
  { id: "sunset", label: "Sunset" },
  { id: "aurora", label: "Aurora" },
];

interface ThemeContextValue {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggle: () => void;
  scene: Scene;
  setScene: (scene: Scene) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

/** Inline, runs before paint (see next/script strategy="beforeInteractive"
 * in the root layout) so there's never a flash of the wrong theme/scene. */
export const THEME_INIT_SCRIPT = `
(function () {
  try {
    var t = localStorage.getItem('${STORAGE_KEY}');
    if (t !== 'light' && t !== 'dark') t = 'light';
    document.documentElement.setAttribute('data-theme', t);
    var s = localStorage.getItem('${SCENE_STORAGE_KEY}');
    if (!s || !['classic','ocean','forest','beach','sunset','aurora'].includes(s)) s = 'classic';
    document.documentElement.setAttribute('data-scene', s);
  } catch (e) {}
})();
`;

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("light");
  const [scene, setSceneState] = useState<Scene>("classic");

  useEffect(() => {
    const storedTheme = localStorage.getItem(STORAGE_KEY);
    setThemeState(storedTheme === "dark" ? "dark" : "light");
    const storedScene = localStorage.getItem(SCENE_STORAGE_KEY);
    setSceneState(SCENES.some((s) => s.id === storedScene) ? (storedScene as Scene) : "classic");
  }, []);

  function setTheme(next: Theme) {
    setThemeState(next);
    localStorage.setItem(STORAGE_KEY, next);
    document.documentElement.setAttribute("data-theme", next);
  }

  function setScene(next: Scene) {
    setSceneState(next);
    localStorage.setItem(SCENE_STORAGE_KEY, next);
    document.documentElement.setAttribute("data-scene", next);
  }

  return (
    <ThemeContext.Provider
      value={{ theme, setTheme, toggle: () => setTheme(theme === "light" ? "dark" : "light"), scene, setScene }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
