import { useState } from "react";

export type Theme = "light" | "dark";

const STORAGE_KEY = "pickd:theme";

const initialTheme = () => document.documentElement.dataset.theme as Theme;

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(initialTheme);

  const toggle = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    const root = document.documentElement;
    root.classList.add("no-anim");
    root.dataset.theme = next;
    requestAnimationFrame(() =>
      requestAnimationFrame(() => root.classList.remove("no-anim")),
    );
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // storage can be blocked. the theme still switches for this visit
    }
    setTheme(next);
  };

  return { theme, toggle };
}
