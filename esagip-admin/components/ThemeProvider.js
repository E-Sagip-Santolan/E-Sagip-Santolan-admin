"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

const THEME_STORAGE_KEY = "esagip_admin_theme";
const SEASON_STORAGE_KEY = "esagip_admin_season";
const FONT_SCALE_STORAGE_KEY = "esagip_admin_font_scale";

export const SEASON_THEMES = [
  { id: "default", label: "Classic" },
  { id: "winter", label: "Winter" },
  { id: "summer", label: "Summer" },
];

const VALID_SEASONS = SEASON_THEMES.map((item) => item.id);

export const FONT_SCALES = [
  { id: "normal", label: "A", title: "Normal text size (100%)" },
  { id: "large", label: "A+", title: "Large text size (112%)" },
  { id: "xlarge", label: "A++", title: "Extra large text size (125%)" },
];

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState("light");
  const [season, setSeasonState] = useState("default");
  const [fontScale, setFontScaleState] = useState("normal");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
    const savedSeason = window.localStorage.getItem(SEASON_STORAGE_KEY);
    const savedScale = window.localStorage.getItem(FONT_SCALE_STORAGE_KEY);
    const nextTheme = savedTheme === "dark" ? "dark" : "light";
    const nextSeason = VALID_SEASONS.includes(savedSeason) ? savedSeason : "default";
    const nextScale = ["normal", "large", "xlarge"].includes(savedScale) ? savedScale : "normal";

    document.documentElement.dataset.theme = nextTheme;
    document.documentElement.dataset.season = nextSeason;
    document.documentElement.dataset.fontScale = nextScale;

    Promise.resolve().then(() => {
      setThemeState(nextTheme);
      setSeasonState(nextSeason);
      setFontScaleState(nextScale);
    });
  }, []);

  const setTheme = useCallback((nextTheme) => {
    const valid = nextTheme === "dark" ? "dark" : "light";
    setThemeState(valid);
    if (typeof window !== "undefined") {
      document.documentElement.dataset.theme = valid;
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, valid);
      } catch {
        // Ignore storage quota errors
      }
    }
  }, []);

  const setSeason = useCallback((nextSeason) => {
    const valid = VALID_SEASONS.includes(nextSeason) ? nextSeason : "default";
    setSeasonState(valid);
    if (typeof window !== "undefined") {
      document.documentElement.dataset.season = valid;
      try {
        window.localStorage.setItem(SEASON_STORAGE_KEY, valid);
      } catch {
        // Ignore storage quota errors
      }
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark");
  }, [theme, setTheme]);

  const setFontScale = useCallback((nextScale) => {
    const valid = ["normal", "large", "xlarge"].includes(nextScale) ? nextScale : "normal";
    setFontScaleState(valid);
    if (typeof window !== "undefined") {
      document.documentElement.dataset.fontScale = valid;
      try {
        window.localStorage.setItem(FONT_SCALE_STORAGE_KEY, valid);
      } catch {
        // Ignore storage quota errors
      }
    }
  }, []);

  const value = useMemo(
    () => ({
      theme,
      isDark: theme === "dark",
      setTheme,
      toggleTheme,
      season,
      setSeason,
      fontScale,
      setFontScale,
    }),
    [theme, setTheme, toggleTheme, season, setSeason, fontScale, setFontScale],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used inside ThemeProvider.");
  }
  return ctx;
}
