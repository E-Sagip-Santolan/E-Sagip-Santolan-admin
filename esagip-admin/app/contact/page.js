"use client";

import { useState } from "react";
import PublicShell, { CmsText } from "@/components/PublicShell";
import styles from "../publicPage.module.css";

const TOPICS = [
  "General question",
  "Account or log-in problem",
  "Data privacy request",
  "Report a problem",
  "Suggestion",
];

export default function ContactPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState(TOPICS[0]);
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);

  function handleSubmit(event) {
    event.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    setSent(true);
    setMessage("");
  }

  return (
    <PublicShell>
      <section className={styles.headerCard}>
        <span className={styles.eyebrow}>CONTACT US</span>
        <h1>Contact Barangay Santolan BDRRMC</h1>
        <p>
          Questions about volunteer approval, certificates, data privacy requests, or technical issues? Send a message
          to the E-Sagip admin team.
        </p>
      </section>

      <div className={styles.twoCol}>
        <div className={styles.sectionList}>
          <article className={styles.card}>
            <h2>Volunteers</h2>
            <p>
              For operation schedules, check-in codes, or certificate updates, check the E-Sagip Android app or reach
              out to your assigned Barangay Santolan coordinator.
            </p>
          </article>

          <article className={styles.card}>
            <h2>Data privacy requests</h2>
            <p>
              Choose <strong>Data privacy request</strong> in the form to request access, correction, or deletion of
              your personal records under Republic Act No. 10173.
            </p>
          </article>

          <article className={styles.card}>
            <h2>Office</h2>
            <p>
              <CmsText field="org_name" fallback="Barangay Santolan BDRRMC" /> —{" "}
              <CmsText field="org_address" fallback="Barangay Santolan BDRRMC Operations Center, Pasig City, Metro Manila." />
            </p>
            <p>
              Hotline: <strong><CmsText field="org_hotline" fallback="(02) 8641-0000" /></strong>
            </p>
          </article>
        </div>

        <article className={styles.card}>
          <h2>Send a message</h2>
          {sent && (
            <div className={styles.successBanner} role="status">
              Message recorded. For urgent response concerns, please coordinate directly with Barangay Santolan BDRRMC.
            </div>
          )}
          <form className={styles.form} onSubmit={handleSubmit}>
            <div className={styles.field}>
              <label htmlFor="contact-name">Your name</label>
              <input
                id="contact-name"
                type="text"
                required
                placeholder="Juan Dela Cruz"
                value={name}
                onChange={(e) => {
                  setSent(false);
                  setName(e.target.value);
                }}
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="contact-email">E-mail</label>
              <input
                id="contact-email"
                type="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => {
                  setSent(false);
                  setEmail(e.target.value);
                }}
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="contact-topic">Topic</label>
              <select
                id="contact-topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
              >
                {TOPICS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.field}>
              <label htmlFor="contact-message">Message</label>
              <textarea
                id="contact-message"
                rows={4}
                required
                maxLength={1000}
                placeholder="How can we help?"
                value={message}
                onChange={(e) => {
                  setSent(false);
                  setMessage(e.target.value);
                }}
              />
            </div>

            <button type="submit" className={styles.submitBtn}>
              Send message
            </button>
          </form>
        </article>
      </div>
    </PublicShell>
  );
}
