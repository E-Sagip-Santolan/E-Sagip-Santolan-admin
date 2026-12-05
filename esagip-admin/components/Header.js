"use client";

import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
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
  "/no-access": "No Access",
};

export default function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, signOut } = useAuth();
  const title = titles[pathname] || "Dashboard";
  const initials = getInitials(user?.name || "Admin");

  async function handleSignOut() {
    await signOut();
    router.replace("/signin");
  }

  return (
    <header className={styles.header}>
      <div className={styles.heading}>
        <span>BARANGAY SANTOLAN</span>
        <h1>{title}</h1>
      </div>
      <div className={styles.actions}>
        <span className={styles.profile} title={user ? `${user.name} (${user.role})` : "Administrator"}>
          {initials}
        </span>
        <button className={styles.signOutBtn} type="button" onClick={handleSignOut}>
          Sign out
        </button>
      </div>
    </header>
  );
}
