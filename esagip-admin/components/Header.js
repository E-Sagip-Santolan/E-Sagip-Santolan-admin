"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import Button from "@/components/Button";
import Icon from "@/components/Icon";
import Modal from "@/components/Modal";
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
  const title = titles[pathname] || "Dashboard";
  const initials = getInitials(user?.name || "Admin");

  const [menuOpen, setMenuOpen] = useState(false);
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

  async function handleSignOut() {
    setMenuOpen(false);
    await signOut();
    router.replace("/signin");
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
                onClick={handleSignOut}
              >
                Sign out
              </button>
            </div>
          )}

          <button className={styles.signOutBtn} type="button" onClick={handleSignOut}>
            Sign out
          </button>
        </div>
      </header>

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
