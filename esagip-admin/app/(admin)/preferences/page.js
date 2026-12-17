"use client";

import Card from "@/components/Card";
import { FONT_SCALES, SEASON_THEMES, useTheme } from "@/components/ThemeProvider";
import styles from "./page.module.css";

const SEASON_DESCRIPTIONS = {
  default: "Standard clean Barangay Santolan blue workspace with no background particles.",
  winter: "Crisp frost-blue & midnight sky palette with gentle falling snowflakes.",
  summer: "Warm golden-amber & coastal teal palette with floating sunlit motes.",
};

export default function PreferencesPage() {
  const { isDark, toggleTheme, season, setSeason, fontScale, setFontScale } = useTheme();

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <h1>Preferences</h1>
        <p>Customize your portal appearance, seasonal theme, and text size. Saved automatically on this browser.</p>
      </div>

      <div className={styles.grid}>
        <Card>
          <div className={styles.section}>
            <div>
              <h2>Appearance</h2>
              <p>Switch between Light and Dark mode. You can also toggle this anytime from the top bar.</p>
            </div>
            <div className={styles.segmented} role="group" aria-label="Appearance mode">
              <button
                type="button"
                className={`${styles.segBtn} ${!isDark ? styles.segBtnActive : ""}`.trim()}
                onClick={() => isDark && toggleTheme()}
                aria-pressed={!isDark}
              >
                Light mode
              </button>
              <button
                type="button"
                className={`${styles.segBtn} ${isDark ? styles.segBtnActive : ""}`.trim()}
                onClick={() => !isDark && toggleTheme()}
                aria-pressed={isDark}
              >
                Dark mode
              </button>
            </div>
          </div>
        </Card>

        <Card>
          <div className={styles.section}>
            <div>
              <h2>Text size</h2>
              <p>Adjust interface text scale for easier reading.</p>
            </div>
            <div className={styles.segmented} role="group" aria-label="Text size">
              {FONT_SCALES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`${styles.segBtn} ${fontScale === item.id ? styles.segBtnActive : ""}`.trim()}
                  onClick={() => setFontScale(item.id)}
                  aria-pressed={fontScale === item.id}
                  title={item.title}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <div className={styles.seasonHeader}>
          <div>
            <h2>Seasonal theme</h2>
            <p>Choose an ambient seasonal atmosphere for both Light and Dark modes.</p>
          </div>
          <select
            className={styles.seasonSelect}
            value={season}
            onChange={(event) => setSeason(event.target.value)}
            aria-label="Select seasonal theme"
          >
            {SEASON_THEMES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.seasonGrid}>
          {SEASON_THEMES.map((item) => {
            const active = season === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`${styles.seasonCard} ${active ? styles.seasonCardActive : ""}`.trim()}
                onClick={() => setSeason(item.id)}
                aria-pressed={active}
              >
                <div className={styles.seasonTop}>
                  <strong>{item.label}</strong>
                  {active && <span className={styles.activePill}>Active</span>}
                </div>
                <p>{SEASON_DESCRIPTIONS[item.id] || ""}</p>
              </button>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
