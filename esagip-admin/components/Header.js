"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import Button from "@/components/Button";
import Icon from "@/components/Icon";
import Modal from "@/components/Modal";
import { FONT_SCALES, useTheme } from "@/components/ThemeProvider";
import { setAuthNotice } from "@/lib/auth";
import { getInitials } from "@/lib/rbac";
import styles from "./Header.module.css";

const titles = {
  "/dashboard": "Dashboard",
  "/volunteers": "Volunteers",
  "/operations": "Operations",
  "/attendance": "Attendance",
  "/community": "Community",
  "/reports": "Reports",
  "/rbac": "RBAC",
  "/activity-logs": "Activity Logs",
  "/change-password": "Account Security",
  "/no-access": "No Access",
};

export default function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, signOut, signOutAllDevices } = useAuth();
  const { isDark, toggleTheme, fontScale, setFontScale } = useTheme();
  const title = titles[pathname] || "Dashboard";
  const initials = getInitials(user?.name || "Admin");

  const [menuOpen, setMenuOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [logoutSaving, setLogoutSaving] = useState(false);
  const [logoutAllOpen, setLogoutAllOpen] = useState(false);
  const [logoutAllSaving, setLogoutAllSaving] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return undefined;
    function handleOutsideClick(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    }
    function handleKeyDown(event) {
      if (event.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  function requestSignOut() {
    setMenuOpen(false);
    setLogoutConfirmOpen(true);
  }

  async function handleConfirmSignOut() {
    setLogoutSaving(true);
    try {
      await signOut();
      setLogoutConfirmOpen(false);
      router.replace("/signin");
    } finally {
      setLogoutSaving(false);
    }
  }

  async function handleSignOutAllDevices() {
    setLogoutAllSaving(true);
    try {
      setAuthNotice("You have been signed out of all devices.");
      await signOutAllDevices();
      setLogoutAllOpen(false);
      router.replace("/signin");
    } finally {
      setLogoutAllSaving(false);
    }
  }

  return (
    <>
      <header className={styles.header}>
        <div className={styles.heading}>
          <span>BARANGAY SANTOLAN</span>
          <h1>{title}</h1>
        </div>
        <div className={styles.actions} ref={menuRef}>
          <div className={styles.a11yGroup} role="group" aria-label="Display preferences">
            <div className={styles.fontToggle} role="group" aria-label="Text size">
              {FONT_SCALES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`${styles.fontBtn} ${fontScale === item.id ? styles.fontBtnActive : ""}`.trim()}
                  onClick={() => setFontScale(item.id)}
                  aria-pressed={fontScale === item.id}
                  title={item.title}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className={styles.themeBtn}
              onClick={toggleTheme}
              aria-pressed={isDark}
              aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
              title={isDark ? "Switch to light mode" : "Switch to dark mode"}
            >
              {isDark ? (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
              )}
              <span className={styles.themeLabel}>{isDark ? "Light" : "Dark"}</span>
            </button>
          </div>

          <button
            type="button"
            className={styles.profileBtn}
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            title={user ? `${user.name} (${user.role})` : "Administrator"}
          >
            <span className={styles.profile}>{initials}</span>
            <span className={styles.profileText}>
              <strong>{user?.name || "Administrator"}</strong>
              <small>{user?.role === "superadmin" ? "Superadmin" : "Admin"}</small>
            </span>
          </button>

          {menuOpen && (
            <div className={styles.menu} role="menu" aria-label="Account options">
              <div className={styles.menuHeader}>
                <strong>{user?.name || "Administrator"}</strong>
                <small>{user?.email || ""}</small>
              </div>
              <Link
                href="/change-password"
                className={styles.menuItem}
                role="menuitem"
                onClick={() => setMenuOpen(false)}
              >
                Change password
              </Link>
              <button
                type="button"
                className={`${styles.menuItem} ${styles.menuDanger}`}
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  setLogoutAllOpen(true);
                }}
              >
                Log out all devices
              </button>
              <div className={styles.menuDivider} />
              <button
                type="button"
                className={styles.menuItem}
                role="menuitem"
                onClick={requestSignOut}
              >
                Sign out
              </button>
            </div>
          )}

          <button className={styles.signOutBtn} type="button" onClick={requestSignOut}>
            Sign out
          </button>
        </div>
      </header>

      <Modal
        open={logoutConfirmOpen}
        onClose={() => !logoutSaving && setLogoutConfirmOpen(false)}
        title="Sign out of E-Sagip?"
        subtitle="Confirm before leaving your active administrator session."
        icon={<Icon name="access" />}
      >
        <div className={styles.modalBody}>
          <p className={styles.modalText}>
            Are you sure you want to sign out of <strong>{user?.email || "your account"}</strong>? You will need to sign in again to access the Barangay Santolan Admin Portal.
          </p>
          <div className={styles.modalActions}>
            <Button variant="secondary" disabled={logoutSaving} onClick={() => setLogoutConfirmOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" loading={logoutSaving} onClick={handleConfirmSignOut}>
              {logoutSaving ? "Signing out…" : "Confirm sign out"}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={logoutAllOpen}
        onClose={() => !logoutAllSaving && setLogoutAllOpen(false)}
        title="Log out of all devices?"
        subtitle="Immediately revoke every active E-Sagip session for your account."
        icon={<Icon name="access" />}
      >
        <div className={styles.modalBody}>
          <p className={styles.modalText}>
            This will sign you out of this browser and every other computer or phone currently signed into your account.
          </p>
          <div className={styles.modalActions}>
            <Button variant="secondary" disabled={logoutAllSaving} onClick={() => setLogoutAllOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" loading={logoutAllSaving} onClick={handleSignOutAllDevices}>
              {logoutAllSaving ? "Signing out…" : "Log out all devices"}
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
