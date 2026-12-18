import Link from "next/link";
import PublicShell, { CmsText } from "@/components/PublicShell";
import styles from "../publicPage.module.css";

export const metadata = {
  title: "Data Privacy Notice | E-Sagip",
  description: "How E-Sagip protects volunteer and admin data in compliance with the Data Privacy Act of 2012 (RA 10173).",
};

export default function PrivacyPage() {
  return (
    <PublicShell>
      <section className={styles.headerCard}>
        <span className={styles.eyebrow}>DATA PRIVACY NOTICE</span>
        <h1>Data Privacy Notice</h1>
        <p>Last updated: December 18, 2026</p>
      </section>

      <div className={styles.sectionList}>
        <article className={styles.card}>
          <h2>1. Who we are</h2>
          <p>
            E-Sagip is the disaster volunteer management and response coordination system for{" "}
            <strong><CmsText field="org_name" fallback="Barangay Santolan BDRRMC" /></strong>, Pasig City.{" "}
            <CmsText
              field="privacy_notice_en"
              fallback="This notice explains how we collect, store, and protect personal information in line with Republic Act No. 10173 (Data Privacy Act of 2012), its Implementing Rules and Regulations, and issuances of the National Privacy Commission (NPC)."
            />
          </p>
        </article>

        <article className={styles.card}>
          <h2>2. Information we collect</h2>
          <ul>
            <li>
              <strong>Account &amp; identity details:</strong> Full name, e-mail address, mobile number, Barangay
              Santolan zone/address, emergency contact, and declared volunteer skills.
            </li>
            <li>
              <strong>Verification documents:</strong> Valid government ID image and live selfie uploaded at registration
              for BDRRMC identity verification.
            </li>
            <li>
              <strong>Operations &amp; attendance records:</strong> Operation sign-ups, 6-digit onsite check-in/check-out
              timestamps, confirmed volunteer hours, and admin shift logs.
            </li>
            <li>
              <strong>Audit &amp; security logs:</strong> Admin approvals, rejections, role updates, and sign-in activity
              recorded for accountability.
            </li>
          </ul>
        </article>

        <article className={styles.card}>
          <h2>3. How we protect your data</h2>
          <ul>
            <li>Passwords are stored using strong cryptographic hashing and never logged or displayed.</li>
            <li>
              Valid ID images and selfies are stored privately and accessible only to authorized BDRRMC admins with{" "}
              <code>volunteer_approvals</code> or <code>superadmin</code> access, with every view logged.
            </li>
            <li>
              Volunteer contact details are restricted to authorized barangay coordinators and are not exposed publicly.
            </li>
            <li>
              E-Sagip Guide questions and answers are never logged or stored as chat history.
            </li>
          </ul>
        </article>

        <article className={styles.card}>
          <h2>4. Your rights under RA 10173</h2>
          <p>
            You have the right to be informed, access your personal records, request corrections, or ask for account
            deactivation/deletion subject to barangay record-keeping rules. Submit a request anytime through our{" "}
            <Link href="/contact">Contact us</Link> page.
          </p>
        </article>
      </div>
    </PublicShell>
  );
}
