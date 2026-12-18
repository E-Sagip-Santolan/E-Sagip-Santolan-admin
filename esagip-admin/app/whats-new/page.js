import PublicShell from "@/components/PublicShell";
import styles from "../publicPage.module.css";

export const metadata = {
  title: "What's New | E-Sagip",
  description: "Latest updates and improvements to the E-Sagip Admin Portal and Barangay Santolan response tools.",
};

const UPDATES = [
  {
    date: "December 18, 2026",
    title: "Public Info Pages, Preferences Tab & Seasonal Themes",
    items: [
      "Added public About us, Data privacy, Terms, Contact us, What's new, and Help / FAQ pages.",
      "Added a dedicated Preferences tab in the sidebar with Light/Dark mode, text size scaling (A / A+ / A++), and Winter / Summer ambient themes.",
      "Simplified the top header bar so only Dark/Light mode, Notifications, and your Profile menu remain visible.",
    ],
  },
  {
    date: "December 17, 2026",
    title: "Admin Personal Attendance & Faster Tab Caching",
    items: [
      "Split Attendance into Volunteer Attendance and Personal Attendance with a sidebar dropdown and top-of-page switcher.",
      "Admins and Superadmins can now Clock In / Clock Out for personal duty shifts and view their rendered hours.",
      "Upgraded tab caching with sessionStorage persistence for instant switching across Operations and Admin Chat.",
    ],
  },
  {
    date: "December 16, 2026",
    title: "Multi-Channel Admin Chat & Superadmin Site CMS",
    items: [
      "Added General Channel, Direct Messages (PM), and Coordinator Announcements in Admin Chat.",
      "Added Site CMS for Superadmins to customize portal announcements and emergency banners with live preview.",
      "Added a zoomable ID & live selfie lightbox in the Volunteer Review modal.",
    ],
  },
];

export default function WhatsNewPage() {
  return (
    <PublicShell>
      <section className={styles.headerCard}>
        <span className={styles.eyebrow}>CHANGELOG</span>
        <h1>What&rsquo;s new</h1>
        <p>The latest improvements to E-Sagip, newest first.</p>
      </section>

      <div className={styles.sectionList}>
        {UPDATES.map((entry) => (
          <article key={entry.date} className={styles.card}>
            <span className={styles.dateBadge}>{entry.date}</span>
            <h2>{entry.title}</h2>
            <ul>
              {entry.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </PublicShell>
  );
}
