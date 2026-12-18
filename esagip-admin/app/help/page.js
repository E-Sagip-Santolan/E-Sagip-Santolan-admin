import Link from "next/link";
import PublicShell from "@/components/PublicShell";
import styles from "../publicPage.module.css";

export const metadata = {
  title: "Help / FAQ | E-Sagip",
  description: "Frequently asked questions for Barangay Santolan BDRRMC admins and volunteers.",
};

const FAQ_GROUPS = [
  {
    heading: "Getting started",
    items: [
      {
        q: "How do volunteers register?",
        a: "Volunteers aged 18+ register through the E-Sagip Flutter Android app by uploading a valid ID and live selfie. A Barangay Santolan BDRRMC admin reviews and approves the account.",
      },
      {
        q: "How do admins get an account?",
        a: "Admin accounts cannot be self-registered. A Superadmin creates and assigns permissions (Operations, Volunteer Approvals, Attendance, Community, Reports, Activity Logs) from the RBAC screen.",
      },
    ],
  },
  {
    heading: "Operations & Attendance",
    items: [
      {
        q: "How does onsite check-in work without GPS?",
        a: "Each operation generates a 6-digit duty check-in code. Coordinators share the code onsite and volunteers enter it in the mobile app to check in and out.",
      },
      {
        q: "How can an admin log their own shift attendance?",
        a: "Open Attendance → Personal Attendance from the sidebar or top dropdown, then click Clock In when starting duty and Clock Out when finished.",
      },
    ],
  },
  {
    heading: "Certificates & Privacy",
    items: [
      {
        q: "How do I verify a volunteer digital certificate?",
        a: "Visit the Verify Certificate page (/verify) and enter or scan the certificate code to confirm its authenticity.",
      },
      {
        q: "Are E-Sagip Guide questions stored?",
        a: "No. E-Sagip Guide questions and answers are never saved or logged in the database.",
      },
    ],
  },
];

export default function HelpPage() {
  return (
    <PublicShell>
      <section className={styles.headerCard}>
        <span className={styles.eyebrow}>SUPPORT</span>
        <h1>Help / FAQ</h1>
        <p>
          Quick answers to common questions. Still stuck? <Link href="/contact">Contact us</Link>.
        </p>
      </section>

      <div className={styles.sectionList}>
        {FAQ_GROUPS.map((group) => (
          <article key={group.heading} className={styles.card}>
            <h2>{group.heading}</h2>
            <div className={styles.faqGroup}>
              {group.items.map((item) => (
                <div key={item.q} className={styles.faqItem}>
                  <strong>{item.q}</strong>
                  <p>{item.a}</p>
                </div>
              ))}
            </div>
          </article>
        ))}
      </div>
    </PublicShell>
  );
}
