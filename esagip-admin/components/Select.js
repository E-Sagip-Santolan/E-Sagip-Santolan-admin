"use client";

import { useId } from "react";
import styles from "./Select.module.css";

export default function Select({ label, id, error, options = [], className = "", children, ...props }) {
  const generatedId = useId();
  const selectId = id || generatedId;

  return (
    <div className={styles.field}>
      {label && <label className={styles.label} htmlFor={selectId}>{label}</label>}
      <select
        className={`${styles.select} ${error ? styles.invalid : ""} ${className}`.trim()}
        id={selectId}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={error ? `${selectId}-error` : undefined}
        {...props}
      >
        {children || options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
      {error && <span className={styles.error} id={`${selectId}-error`}>{error}</span>}
    </div>
  );
}
