import Image from "next/image";
import Link from "next/link";
import PublicShell, { CmsText } from "@/components/PublicShell";
import styles from "./page.module.css";

export const metadata = {
  title: "About E-Sagip | Barangay Santolan BDRRMC",
  description:
    "About E-Sagip: a volunteer management and disaster response coordination platform for Barangay Santolan, Pasig City.",
};

const VALUE_CARDS = [
  {
    title: "For BDRRMC Admins",
    body: "Verify volunteer IDs and selfies, launch emergency operations, track onsite attendance with 6-digit duty codes, and monitor readiness analytics.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 3 5 6v6c0 5 3.5 8.2 7 9 3.5-.8 7-4 7-9V6l-7-3Z" />
        <path d="m9.5 12 1.8 1.8 3.7-3.8" />
      </svg>
    ),
  },
  {
    title: "For Volunteers",
    body: "Join Barangay Santolan response operations from the Android app, check in onsite without GPS barriers, track rendered hours, and earn verifiable digital certificates.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="9" cy="8" r="3.5" />
        <path d="M3 20v-1.5a5.5 5.5 0 0 1 11 0V20M18 8v6m-3-3h6" />
      </svg>
    ),
  },
  {
    title: "For Barangay Santolan",
    body: "Keep evacuation center directories, emergency hotlines, preparedness checklists, and hazard reports organized in one reliable barangay hub.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-4h6v4M9 10h1m4 0h1M9 14h1m4 0h1" />
      </svg>
    ),
  },
];

const CARE_ITEMS = [
  {
    label: "Fast coordination",
    detail: "fewer steps when mobilizing responders during floods and fires.",
  },
  {
    label: "Accountable",
    detail: "clear attendance confirmation, duty logs, and verifiable certificates.",
  },
  {
    label: "Private",
    detail: "aligned with the Data Privacy Act of 2012 (RA 10173).",
  },
  {
    label: "Made for Santolan",
    detail: "built for Barangay Santolan BDRRMC, Pasig City.",
  },
];

export default function AboutPage() {
  return (
    <PublicShell>
      <section className={styles.heroCard}>
        <div className={styles.heroText}>
          <span className={styles.eyebrow}>
            ABOUT <CmsText field="org_name" fallback="E-SAGIP" />
          </span>
          <h1>
            <CmsText field="app_tagline" fallback="Faster disaster coordination for Barangay Santolan." />
          </h1>
          <p>
            <em>Sagip</em> is the Filipino word for rescue and saving lives. E-Sagip is a unified volunteer
            management and disaster response system for Barangay Santolan, Pasig City — bringing volunteer
            onboarding, operation dispatch, attendance tracking, and community preparedness into one place.
          </p>
        </div>
        <div className={styles.heroLogo}>
          <Image src="/e-sagip-logo.svg" alt="E-Sagip emblem" width={132} height={132} priority />
        </div>
      </section>

      <section className={styles.valueGrid} aria-label="Who E-Sagip serves">
        {VALUE_CARDS.map((card) => (
          <article key={card.title} className={styles.card}>
            <span className={styles.cardIcon}>{card.icon}</span>
            <h2>{card.title}</h2>
            <p>{card.body}</p>
          </article>
        ))}
      </section>

      <section className={styles.storyGrid}>
        <article className={styles.card}>
          <h3>Our story</h3>
          <p>
            E-Sagip started from real barangay disaster response workflows. Instead of scattered paper sign-up sheets
            and group chats, coordinators get a dedicated Next.js command portal while volunteers use a lightweight
            Flutter Android app.
          </p>
          <p>
            It is designed to work reliably even on basic Android phones and slow connections, with offline-capable
            attendance syncing and instant 6-digit onsite check-in codes.
          </p>
        </article>

        <article className={styles.card}>
          <h3>What we care about</h3>
          <ul className={styles.careList}>
            {CARE_ITEMS.map((item) => (
              <li key={item.label}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" />
                  <path d="m9 12 2 2 4-4" />
                </svg>
                <span>
                  <strong>{item.label}</strong> — {item.detail}
                </span>
              </li>
            ))}
          </ul>
        </article>
      </section>

      <p className={styles.bottomNote}>
        E-Sagip is operated for <strong><CmsText field="org_name" fallback="Barangay Santolan BDRRMC" /></strong>
        {" "}· <CmsText field="org_address" fallback="Barangay Santolan, Pasig City" />. Questions or suggestions?{" "}
        <Link href="/contact">Contact us</Link>.
      </p>
    </PublicShell>
  );
}
