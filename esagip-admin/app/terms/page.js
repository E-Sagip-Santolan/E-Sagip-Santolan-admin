import Link from "next/link";
import PublicShell, { CmsText } from "@/components/PublicShell";
import styles from "../publicPage.module.css";

export const metadata = {
  title: "Terms and Agreements | E-Sagip",
  description: "Terms of use for Barangay Santolan BDRRMC admins and volunteers using E-Sagip.",
};

export default function TermsPage() {
  return (
    <PublicShell>
      <section className={styles.headerCard}>
        <span className={styles.eyebrow}>TERMS &amp; AGREEMENTS</span>
        <h1>Terms and Agreements</h1>
        <p>Last updated: December 18, 2026</p>
      </section>

      <div className={styles.sectionList}>
        <article className={styles.card}>
          <h2>1. Eligibility &amp; Account Accuracy</h2>
          <p>
            By creating an account or signing in to E-Sagip, you agree to these Terms and to our{" "}
            <Link href="/privacy">Data Privacy Notice</Link>. Volunteers must be residents aged{" "}
            <strong><CmsText field="min_volunteer_age" fallback="18" /> years or older</strong> and provide true, complete, and up-to-date identity information.
          </p>
          <ul>
            <li>One person, one account. Do not share your login credentials or Sanctum session tokens.</li>
            <li>Keep your password confidential and notify Barangay Santolan BDRRMC immediately if you suspect unauthorized access.</li>
            <li>Admin accounts are provisioned strictly by authorized barangay personnel.</li>
          </ul>
        </article>

        <article className={styles.card}>
          <h2>2. Volunteer Operations &amp; Attendance Integrity</h2>
          <ul>
            <li>Only approved volunteers may join emergency operations and submit field hazard reports.</li>
            <li>
              6-digit operation duty check-in codes are for onsite responders only. Sharing check-in codes with
              non-attending individuals is prohibited.
            </li>
            <li>
              BDRRMC coordinators reserve the right to confirm, adjust, or reject attendance entries that do not match
              verified onsite duty.
            </li>
          </ul>
        </article>

        <article className={styles.card}>
          <h2>3. E-Sagip Guide &amp; Emergency Disclaimer</h2>
          <p>
            The E-Sagip Guide assistant provides approved Barangay Santolan preparedness tips, evacuation directory
            details, and app help. It does <strong>not</strong> replace professional medical advice or official PAGASA /
            BDRRMC emergency advisories. During life-threatening emergencies, contact Barangay Santolan BDRRMC or 911
            immediately.
          </p>
        </article>
      </div>
    </PublicShell>
  );
}
