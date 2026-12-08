"use client";

import styles from "./PasswordStrengthMeter.module.css";

export function evaluatePasswordStrength(password) {
  const value = String(password || "");
  if (!value) {
    return { score: 0, level: "empty", label: "", hint: "" };
  }

  let score = 0;
  const hasMinLen = value.length >= 8;
  const hasLongLen = value.length >= 12;
  const hasLower = /[a-z]/.test(value);
  const hasUpper = /[A-Z]/.test(value);
  const hasDigit = /\d/.test(value);
  const hasSymbol = /[^A-Za-z0-9]/.test(value);

  if (hasMinLen) score += 1;
  if (hasLower && hasUpper) score += 1;
  if (hasDigit) score += 1;
  if (hasSymbol || hasLongLen) score += 1;

  if (!hasMinLen || score <= 1) {
    return {
      score: 1,
      level: "weak",
      label: "Weak",
      hint: "Use at least 8 characters with letters and numbers.",
    };
  }
  if (score === 2) {
    return {
      score: 2,
      level: "fair",
      label: "Fair",
      hint: "Add uppercase letters or a symbol to make it stronger.",
    };
  }
  if (score === 3) {
    return {
      score: 3,
      level: "strong",
      label: "Strong",
      hint: "Good password — meets all security requirements.",
    };
  }
  return {
    score: 4,
    level: "veryStrong",
    label: "Very strong",
    hint: "Excellent password strength.",
  };
}

export default function PasswordStrengthMeter({ password }) {
  const { score, level, label, hint } = evaluatePasswordStrength(password);
  if (score === 0) return null;

  return (
    <div className={styles.wrapper} aria-live="polite">
      <div className={styles.bars} aria-hidden="true">
        {[1, 2, 3, 4].map((segment) => (
          <span
            key={segment}
            className={`${styles.bar} ${segment <= score ? styles[level] : ""}`.trim()}
          />
        ))}
      </div>
      <div className={styles.meta}>
        <strong className={styles[`text_${level}`]}>Password strength: {label}</strong>
        <span>{hint}</span>
      </div>
    </div>
  );
}
