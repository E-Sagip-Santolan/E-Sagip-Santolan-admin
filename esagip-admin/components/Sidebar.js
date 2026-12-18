"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import Icon from "@/components/Icon";
import { can } from "@/lib/auth";
import styles from "./Sidebar.module.css";

const SIDEBAR_COLLAPSED_KEY = "esagip_sidebar_collapsed";
const SIDEBAR_WIDTH_KEY = "esagip_sidebar_width";
const DEFAULT_SIDEBAR_WIDTH = 224;
const MIN_SIDEBAR_WIDTH = 180;
const MAX_SIDEBAR_WIDTH = 340;
const COLLAPSED_SIDEBAR_WIDTH = 72;

const workspaceLinks = [
  { label: "Dashboard", href: "/dashboard", icon: "dashboard", permission: null },
  { label: "Volunteers", href: "/volunteers", icon: "users", showPendingBadge: true, permission: "volunteer_approvals" },
  { label: "Operations", href: "/operations", icon: "operations", permission: "operation_management" },
  {
    label: "Attendance",
    href: "/attendance",
    icon: "attendance",
    permission: null,
    children: [
      { label: "Volunteer Attendance", href: "/attendance?view=volunteers", view: "volunteers", permission: "attendance_confirmation" },
      { label: "Personal Attendance", href: "/attendance?view=personal", view: "personal", permission: null },
    ],
  },
  { label: "Community", href: "/community", icon: "community", permission: "community_publishing" },
  { label: "Reports", href: "/reports", icon: "reports", permission: "reports_exports" },
  { label: "Admin Chat", href: "/admin-chat", icon: "chat", permission: null },
  { label: "Preferences", href: "/preferences", icon: "preferences", permission: null },
];

const adminLinks = [
  { label: "RBAC", href: "/rbac", icon: "access", permission: "superadmin_only" },
  { label: "Site CMS", href: "/cms", icon: "community", permission: "superadmin_only" },
  { label: "Activity Logs", href: "/activity-logs", icon: "logs", permission: "activity_logs" },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { user, pendingVolunteerCount } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(DEFAULT_SIDEBAR_WIDTH);
  const [resizing, setResizing] = useState(false);
  const [attendanceOpen, setAttendanceOpen] = useState(pathname === "/attendance");
  const [attendanceView, setAttendanceView] = useState("volunteers");
  const dragStartRef = useRef(null);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    function syncView() {
      const params = new URLSearchParams(window.location.search);
      const next = params.get("view") === "personal" ? "personal" : "volunteers";
      setAttendanceView(next);
      if (window.location.pathname === "/attendance") {
        setAttendanceOpen(true);
      }
    }
    syncView();
    window.addEventListener("popstate", syncView);
    window.addEventListener("esagip:attendance-view", syncView);
    return () => {
      window.removeEventListener("popstate", syncView);
      window.removeEventListener("esagip:attendance-view", syncView);
    };
  }, [pathname]);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    let active = true;
    const savedCollapsed = window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "1";
    const parsedWidth = Number(window.localStorage.getItem(SIDEBAR_WIDTH_KEY));
    const savedWidth = Number.isFinite(parsedWidth)
      ? Math.min(MAX_SIDEBAR_WIDTH, Math.max(MIN_SIDEBAR_WIDTH, parsedWidth))
      : DEFAULT_SIDEBAR_WIDTH;
    Promise.resolve().then(() => {
      if (!active) return;
      setCollapsed(savedCollapsed);
      setSidebarWidth(savedWidth);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const nextWidth = collapsed ? COLLAPSED_SIDEBAR_WIDTH : sidebarWidth;
    document.documentElement.style.setProperty("--sidebar-width", `${nextWidth}px`);
  }, [collapsed, sidebarWidth]);

  useEffect(() => {
    if (!resizing) return undefined;
    function handleMouseMove(event) {
      if (!dragStartRef.current) return;
      const delta = event.clientX - dragStartRef.current.startX;
      const rawWidth = dragStartRef.current.startWidth + delta;
      if (rawWidth < 130) {
        setCollapsed(true);
        try {
          window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, "1");
        } catch {
          // Ignore storage quota errors
        }
        return;
      }
      const clamped = Math.min(MAX_SIDEBAR_WIDTH, Math.max(MIN_SIDEBAR_WIDTH, Math.round(rawWidth)));
      setCollapsed(false);
      setSidebarWidth(clamped);
      try {
        window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, "0");
        window.localStorage.setItem(SIDEBAR_WIDTH_KEY, String(clamped));
      } catch {
        // Ignore storage quota errors
      }
    }
    function handleMouseUp() {
      dragStartRef.current = null;
      setResizing(false);
    }
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [resizing]);

  function toggleCollapse() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? "1" : "0");
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }

  function startResize(event) {
    event.preventDefault();
    dragStartRef.current = {
      startX: event.clientX,
      startWidth: collapsed ? COLLAPSED_SIDEBAR_WIDTH : sidebarWidth,
    };
    setResizing(true);
  }

  function resetWidth() {
    setCollapsed(false);
    setSidebarWidth(DEFAULT_SIDEBAR_WIDTH);
    try {
      window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, "0");
      window.localStorage.setItem(SIDEBAR_WIDTH_KEY, String(DEFAULT_SIDEBAR_WIDTH));
    } catch {
      // Ignore storage quota errors
    }
  }

  const visibleWorkspace = workspaceLinks.filter((item) => can(item.permission, user));
  const visibleAdmin = adminLinks.filter((item) => can(item.permission, user));

  const renderLinks = (items) =>
    items.map((link) => {
      if (Array.isArray(link.children)) {
        const visibleChildren = link.children.filter((child) => can(child.permission, user));
        if (visibleChildren.length === 0) return null;
        const parentActive = pathname === link.href;
        const defaultHref = visibleChildren[0].href;
        if (collapsed) {
          return (
            <Link
              className={`${styles.link} ${parentActive ? styles.active : ""}`}
              href={defaultHref}
              key={link.href}
              aria-label={link.label}
              aria-current={parentActive ? "page" : undefined}
              title={link.label}
            >
              <Icon name={link.icon} className={styles.icon} />
              <span className={styles.linkLabel}>{link.label}</span>
            </Link>
          );
        }
        return (
          <div className={styles.navGroup} key={link.href}>
            <button
              type="button"
              className={`${styles.link} ${styles.dropdownTrigger} ${parentActive ? styles.active : ""}`}
              onClick={() => setAttendanceOpen((prev) => !prev)}
              aria-expanded={attendanceOpen}
              aria-label={link.label}
              title={link.label}
            >
              <Icon name={link.icon} className={styles.icon} />
              <span className={styles.linkLabel}>{link.label}</span>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={`${styles.chevron} ${attendanceOpen ? styles.chevronOpen : ""}`.trim()}
                aria-hidden="true"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
            {attendanceOpen && (
              <div className={styles.subNav}>
                {visibleChildren.map((child) => {
                  const isChildActive =
                    parentActive &&
                    (child.view === attendanceView ||
                      (visibleChildren.length === 1 && child.view === "personal"));
                  return (
                    <Link
                      key={child.href}
                      href={child.href}
                      className={`${styles.subLink} ${isChildActive ? styles.subLinkActive : ""}`.trim()}
                      onClick={() => setAttendanceView(child.view)}
                      aria-current={isChildActive ? "page" : undefined}
                    >
                      <span className={styles.subDot} aria-hidden="true" />
                      <span>{child.label}</span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        );
      }

      const active = pathname === link.href;
      const badgeCount =
        link.showPendingBadge && typeof pendingVolunteerCount === "number" && pendingVolunteerCount > 0
          ? String(pendingVolunteerCount)
          : null;
      return (
        <Link
          className={`${styles.link} ${active ? styles.active : ""}`}
          href={link.href}
          key={link.href}
          aria-label={link.label}
          aria-current={active ? "page" : undefined}
          title={link.label}
        >
          <Icon name={link.icon} className={styles.icon} />
          <span className={styles.linkLabel}>{link.label}</span>
          {badgeCount && <span className={styles.count}>{badgeCount}</span>}
        </Link>
      );
    });

  return (
    <aside className={`${styles.sidebar} ${collapsed ? styles.collapsed : ""} ${resizing ? styles.resizing : ""}`.trim()}>
      <div className={styles.brandRow}>
        <Link className={styles.brand} href="/dashboard" aria-label="E-Sagip admin portal home">
          <span className={styles.logo} aria-hidden="true">
            <Image src="/e-sagip-logo.svg" alt="" width={36} height={36} />
          </span>
          <span className={styles.brandWords}><strong>E-Sagip</strong><small>ADMIN PORTAL</small></span>
        </Link>
        <button
          type="button"
          className={styles.collapseBtn}
          onClick={toggleCollapse}
          aria-expanded={!collapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {collapsed ? <path d="m9 18 6-6-6-6" /> : <path d="m15 18-6-6 6-6" />}
          </svg>
        </button>
      </div>
      <div className={styles.groupLabel}>WORKSPACE</div>
      <nav className={styles.nav} aria-label="Workspace navigation">
        {renderLinks(visibleWorkspace)}
      </nav>
      {visibleAdmin.length > 0 && (
        <>
          <div className={styles.groupLabel}>ADMINISTRATION</div>
          <nav className={styles.nav} aria-label="Administration navigation">
            {renderLinks(visibleAdmin)}
          </nav>
        </>
      )}
      <div className={styles.version}><span>System version</span><strong>v2.5.0</strong></div>
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Drag to resize sidebar width (double-click to reset)"
        title="Drag to resize sidebar (double-click to reset)"
        className={styles.resizeHandle}
        onMouseDown={startResize}
        onDoubleClick={resetWidth}
      />
    </aside>
  );
}
