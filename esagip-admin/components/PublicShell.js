"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { selectCmsFieldForEdit, usePublicCms } from "@/lib/usePublicCms";
import styles from "./PublicShell.module.css";

const PublicCmsContext = createContext({ values: {}, previewMode: false });

export function CmsText({ field, label, fallback = "" }) {
  const { values, previewMode } = useContext(PublicCmsContext);
  const val = values?.[field];
  const display = val !== undefined && val !== null && String(val).trim() !== "" ? String(val) : fallback;

  if (!previewMode) {
    return <>{display}</>;
  }

  return (
    <span
      role="button"
      tabIndex={0}
      data-cms-setting-field="true"
      title={`Click to edit "${label || field}"`}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        selectCmsFieldForEdit(field, label || field, display);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          selectCmsFieldForEdit(field, label || field, display);
        }
      }}
      style={{
        cursor: "pointer",
        outline: "1.5px dashed #3b82f6",
        outlineOffset: "2px",
        borderRadius: "4px",
      }}
    >
      {display}
    </span>
  );
}

const NAV_ITEMS = [
  { href: "/about", label: "About us" },
  { href: "/privacy", label: "Data privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/contact", label: "Contact us" },
];

export default function PublicShell({ children }) {
  const pathname = usePathname();
  const cms = usePublicCms();
  const [previewMode, setPreviewMode] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const isPreview = new URLSearchParams(window.location.search).get("cms_preview") === "1";
    if (isPreview) {
      Promise.resolve().then(() => setPreviewMode(true));
    }
  }, []);

  return (
    <PublicCmsContext.Provider value={{ values: cms, previewMode }}>
      <div className={styles.page}>
      <header className={styles.topNav}>
        <div className={styles.navInner}>
          <Link href="/signin" className={styles.brand}>
            <Image src="/e-sagip-logo.svg" alt="E-Sagip logo" width={32} height={32} />
            <span>E-Sagip</span>
            <span className={styles.brandBadge}>BDRRMC</span>
          </Link>

          <nav className={styles.navLinks} aria-label="Public navigation">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`${styles.navLink} ${pathname === item.href ? styles.navLinkActive : ""}`.trim()}
              >
                {item.label}
              </Link>
            ))}
            <Link href="/signin" className={styles.ctaBtn}>
              Log in
            </Link>
          </nav>
        </div>
      </header>

      <main className={styles.container}>{children}</main>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <span>
            &copy; 2026 <strong>Barangay Santolan BDRRMC</strong> · E-Sagip. All rights reserved.
          </span>
          <div className={styles.footerLinks}>
            <Link href="/about">About us</Link>
            <Link href="/privacy">Data privacy</Link>
            <Link href="/terms">Terms</Link>
            <Link href="/contact">Contact us</Link>
            <Link href="/whats-new" className={styles.whatsNewLink}>
              What&rsquo;s new <span className={styles.newPill}>New</span>
            </Link>
            <Link href="/help">Help / FAQ</Link>
            <Link href="/verify">Verify ID</Link>
          </div>
        </div>
      </footer>
      </div>
    </PublicCmsContext.Provider>
  );
}
