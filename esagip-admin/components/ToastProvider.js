"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import styles from "./ToastProvider.module.css";

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());
  const nextIdRef = useRef(1);

  const dismissToast = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    ({
      message,
      title = "",
      variant = "success",
      duration = 4800,
      action = null, // { label, copiedLabel?, onClick }
    }) => {
      if (!message && !title) return null;
      const id = nextIdRef.current++;
      const entry = {
        id,
        title,
        message,
        variant,
        action,
        actionDone: false,
      };

      setToasts((prev) => [...prev.slice(-3), entry]);

      if (duration > 0 && typeof window !== "undefined") {
        const timer = window.setTimeout(() => {
          timersRef.current.delete(id);
          setToasts((prev) => prev.filter((item) => item.id !== id));
        }, duration);
        timersRef.current.set(id, timer);
      }
      return id;
    },
    [],
  );

  const handleActionClick = useCallback(async (toast) => {
    if (!toast.action?.onClick) return;
    try {
      await toast.action.onClick();
      if (toast.action.copiedLabel) {
        setToasts((prev) =>
          prev.map((item) => (item.id === toast.id ? { ...item, actionDone: true } : item)),
        );
      }
    } catch {
      // Ignore action errors inside toast
    }
  }, []);

  const value = useMemo(
    () => ({ showToast, dismissToast }),
    [showToast, dismissToast],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className={styles.viewport} role="region" aria-label="Notifications" aria-live="polite">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`${styles.toast} ${styles[toast.variant] || styles.success}`.trim()}
            role={toast.variant === "error" ? "alert" : "status"}
          >
            <span className={styles.dot} aria-hidden="true" />
            <div className={styles.body}>
              {toast.title && <strong className={styles.title}>{toast.title}</strong>}
              {toast.message && <p className={styles.message}>{toast.message}</p>}
            </div>
            {toast.action && (
              <button
                type="button"
                className={styles.actionBtn}
                onClick={() => handleActionClick(toast)}
              >
                {toast.actionDone && toast.action.copiedLabel
                  ? toast.action.copiedLabel
                  : toast.action.label}
              </button>
            )}
            <button
              type="button"
              className={styles.closeBtn}
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      showToast: () => null,
      dismissToast: () => {},
    };
  }
  return ctx;
}
