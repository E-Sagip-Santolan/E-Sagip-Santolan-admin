"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import Button from "@/components/Button";
import Input from "@/components/Input";
import PasswordStrengthMeter from "@/components/PasswordStrengthMeter";
import { getHealth, isMockMode, requestPasswordReset, resetPasswordWithOtp } from "@/lib/api";
import { consumeAuthNotice } from "@/lib/auth";
import { validatePassword } from "@/lib/rbac";
import { selectCmsFieldForEdit, usePublicCms } from "@/lib/usePublicCms";
import styles from "./page.module.css";

const INACTIVITY_FALLBACK_MESSAGE = "You were signed out after 30 minutes of inactivity.";

export default function SignInPage() {
  const { user, loading, login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Forgot Password (6-digit OTP)
  const [resetMode, setResetMode] = useState(""); // "" | "request" | "verify"
  const [resetEmail, setResetEmail] = useState("");
  const [resetOtp, setResetOtp] = useState("");
  const [resetPassword, setResetPassword] = useState("");
  const [resetConfirm, setResetConfirm] = useState("");
  const [resetErrors, setResetErrors] = useState({});
  const [resetMsg, setResetMsg] = useState("");
  const [resetBusy, setResetBusy] = useState(false);
  const [cmsPreview, setCmsPreview] = useState(false);
  const cmsValues = usePublicCms();

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (new URLSearchParams(window.location.search).get("cms_preview") === "1") {
      Promise.resolve().then(() => setCmsPreview(true));
    }
  }, []);

  useEffect(() => {
    const storedNotice = consumeAuthNotice();
    const params = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
    const reasonNotice = params?.get("reason") === "inactivity" ? INACTIVITY_FALLBACK_MESSAGE : "";
    const resolvedNotice = storedNotice || reasonNotice;
    if (resolvedNotice) {
      Promise.resolve().then(() => setNotice(resolvedNotice));
    }
  }, []);

  // Quietly wake the API server in the background while the admin types their credentials
  useEffect(() => {
    if (isMockMode()) return undefined;
    const controller = new AbortController();
    getHealth({ signal: controller.signal }).catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (cmsPreview) return;
    if (!loading && user) {
      router.replace(user.must_change_password ? "/change-password" : "/dashboard");
    }
  }, [cmsPreview, loading, user, router]);

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError("");
    setNotice("");
    setFieldErrors({});

    const nextErrors = {};
    if (!email.trim()) nextErrors.email = "Email address is required.";
    if (!password) nextErrors.password = "Password is required.";
    if (Object.keys(nextErrors).length) {
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      const nextUser = await login({ email: email.trim(), password });
      router.replace(nextUser?.must_change_password ? "/change-password" : "/dashboard");
    } catch (error) {
      if (error?.errors) {
        const mapped = {};
        Object.entries(error.errors).forEach(([key, msgs]) => {
          mapped[key] = Array.isArray(msgs) ? msgs[0] : String(msgs);
        });
        setFieldErrors(mapped);
      }
      setFormError(error instanceof Error ? error.message : "Unable to sign in.");
    } finally {
      setSubmitting(false);
    }
  }

  function openForgotPassword() {
    setFormError("");
    setResetMsg("");
    setResetErrors({});
    setResetEmail(email.trim());
    setResetOtp("");
    setResetPassword("");
    setResetConfirm("");
    setResetMode("request");
  }

  async function handleRequestOtp(event) {
    event.preventDefault();
    setFormError("");
    setResetMsg("");
    setResetErrors({});
    if (!resetEmail.trim()) {
      setResetErrors({ email: "Enter your administrator email address." });
      return;
    }
    setResetBusy(true);
    try {
      const res = await requestPasswordReset({ email: resetEmail.trim() });
      setResetMsg(res?.message || "A 6-digit password reset OTP was sent to your email.");
      setResetMode("verify");
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Unable to send password reset OTP.");
    } finally {
      setResetBusy(false);
    }
  }

  async function handleResetSubmit(event) {
    event.preventDefault();
    setFormError("");
    setResetErrors({});
    const nextErr = {};
    if (!/^\d{6}$/.test(resetOtp.trim())) nextErr.otp = "Enter the 6-digit OTP sent to your email.";
    const pwErr = validatePassword(resetPassword);
    if (pwErr) nextErr.password = pwErr;
    if (resetPassword !== resetConfirm) {
      nextErr.password_confirmation = "Password confirmation does not match.";
    }
    if (Object.keys(nextErr).length) {
      setResetErrors(nextErr);
      return;
    }
    setResetBusy(true);
    try {
      const res = await resetPasswordWithOtp({
        email: resetEmail.trim(),
        otp: resetOtp.trim(),
        password: resetPassword,
        password_confirmation: resetConfirm,
      });
      setEmail(resetEmail.trim());
      setPassword("");
      setResetMode("");
      setNotice(res?.message || "Password reset successfully. Sign in with your new password.");
    } catch (error) {
      if (error?.errors) {
        const mapped = {};
        Object.entries(error.errors).forEach(([k, v]) => {
          mapped[k] = Array.isArray(v) ? v[0] : String(v);
        });
        setResetErrors(mapped);
      }
      setFormError(error instanceof Error ? error.message : "Unable to reset password.");
    } finally {
      setResetBusy(false);
    }
  }

  function cmsText(field, fallback) {
    const val = cmsValues?.[field];
    return val !== undefined && val !== null && String(val).trim() !== "" ? String(val) : fallback;
  }

  function renderEditable(field, label, fallback) {
    const display = cmsText(field, fallback);
    if (!cmsPreview) return display;
    return (
      <span
        role="button"
        tabIndex={0}
        data-cms-setting-field="true"
        title={`Click to edit "${label}"`}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          selectCmsFieldForEdit(field, label, display);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            selectCmsFieldForEdit(field, label, display);
          }
        }}
        style={{
          cursor: "pointer",
          outline: "1.5px dashed #3b82f6",
          outlineOffset: "3px",
          borderRadius: "4px",
        }}
      >
        {display}
      </span>
    );
  }

  return (
    <div className={styles.page}>
      <section className={styles.hero} aria-label="E-Sagip Barangay Santolan overview">
        <div className={styles.brand}>
          <Image src="/e-sagip-logo.svg" alt="E-Sagip" width={40} height={40} />
          <span>E-Sagip</span>
        </div>

        <div className={styles.heroContent}>
          <div className={styles.crestBadge}>
            <Image
              src="/barangay-santolan-seal.png"
              alt="Official Seal of Barangay Santolan, Pasig City"
              width={144}
              height={144}
              priority
              unoptimized
              className={styles.crestImage}
            />
          </div>
          <p className={styles.eyebrow}>
            {renderEditable("signin_eyebrow", "Sign-In Hero Location Label", "BARANGAY SANTOLAN · PASIG CITY")}
          </p>
          <h1>{renderEditable("app_tagline", "Application Tagline", "Where Help Meets Hope")}</h1>
          <p className={styles.heroDescription}>
            {renderEditable(
              "signin_hero_description",
              "Sign-In Hero Description",
              "E-Sagip gives disaster response teams one secure workspace for volunteer coordination, operations, attendance, and community information.",
            )}
          </p>

          <ul className={styles.highlights}>
            <li><span>01</span>{renderEditable("signin_highlight_1", "Sign-In Highlight 01", "Real-time operation monitoring")}</li>
            <li><span>02</span>{renderEditable("signin_highlight_2", "Sign-In Highlight 02", "Verified volunteer participation")}</li>
            <li><span>03</span>{renderEditable("signin_highlight_3", "Sign-In Highlight 03", "Role-based administrative control")}</li>
          </ul>
        </div>
      </section>

      <section className={styles.formPanel}>
        <div className={styles.topNote}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 3 5 6v6c0 5 3.5 8.2 7 9 3.5-.8 7-4 7-9V6l-7-3Z" />
            <path d="m9.5 12 1.8 1.8 3.7-3.8" />
          </svg>
          {renderEditable("signin_top_note", "Sign-In Top Badge", "Official Barangay Santolan platform")}
        </div>

        <div className={styles.card}>
          <span className={styles.cardEyebrow}>
            {renderEditable("signin_card_eyebrow", "Sign-In Card Eyebrow", "SECURE ADMIN PORTAL")}
          </span>
          <h2>
            {resetMode === "request"
              ? "Forgot password"
              : resetMode === "verify"
                ? "Enter 6-digit OTP"
                : renderEditable("signin_welcome_title", "Sign-In Welcome Heading", "Welcome!")}
          </h2>
          <p className={styles.cardSubtitle}>
            {resetMode === "request"
              ? "Enter your administrator email/Gmail to receive a 6-digit password reset OTP."
              : resetMode === "verify"
                ? `Enter the 6-digit OTP sent to ${resetEmail} and choose a new password.`
                : renderEditable(
                    "signin_welcome_subtitle",
                    "Sign-In Welcome Subtitle",
                    "Sign in with your authorized E-Sagip administrator account.",
                  )}
          </p>

          {(notice || resetMsg) && !formError && (
            <div className={styles.notice} role="status">
              {resetMsg || notice}
            </div>
          )}

          {formError && (
            <div className={styles.alert} role="alert">
              {formError}
            </div>
          )}

          {resetMode === "request" ? (
            <form className={styles.form} onSubmit={handleRequestOtp} noValidate>
              <Input
                label="Administrator email"
                type="email"
                placeholder="admin@gmail.com"
                value={resetEmail}
                onChange={(event) => setResetEmail(event.target.value)}
                error={resetErrors.email}
              />
              <Button type="submit" size="large" loading={resetBusy} className={styles.submitBtn}>
                {resetBusy ? "Sending OTP…" : "Send 6-digit OTP"}
              </Button>
              <button
                type="button"
                className={styles.linkBtn}
                onClick={() => {
                  setResetMode("");
                  setFormError("");
                }}
              >
                ← Back to sign in
              </button>
            </form>
          ) : resetMode === "verify" ? (
            <form className={styles.form} onSubmit={handleResetSubmit} noValidate>
              <Input
                label="6-digit OTP code"
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="123456"
                value={resetOtp}
                onChange={(event) => setResetOtp(event.target.value)}
                error={resetErrors.otp}
              />
              <div>
                <Input
                  label="New password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Min. 8 chars with letters & numbers"
                  value={resetPassword}
                  onChange={(event) => setResetPassword(event.target.value)}
                  error={resetErrors.password}
                />
                <PasswordStrengthMeter password={resetPassword} />
              </div>
              <Input
                label="Confirm new password"
                type="password"
                autoComplete="new-password"
                placeholder="Re-enter your new password"
                value={resetConfirm}
                onChange={(event) => setResetConfirm(event.target.value)}
                error={resetErrors.password_confirmation}
              />
              <Button type="submit" size="large" loading={resetBusy} className={styles.submitBtn}>
                {resetBusy ? "Resetting password…" : "Reset password"}
              </Button>
              <button
                type="button"
                className={styles.linkBtn}
                onClick={() => {
                  setResetMode("");
                  setFormError("");
                }}
              >
                ← Back to sign in
              </button>
            </form>
          ) : (
            <form className={styles.form} onSubmit={handleSubmit} noValidate>
              <Input
                label="Email address"
                type="email"
                name="email"
                autoComplete="email"
                placeholder="superadmin@example.test"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                error={fieldErrors.email}
              />
              <Input
                label="Password"
                type="password"
                name="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                error={fieldErrors.password}
              />
              <div className={styles.forgotRow}>
                <button type="button" className={styles.linkBtn} onClick={openForgotPassword}>
                  Forgot password?
                </button>
              </div>
              <Button type="submit" size="large" loading={submitting} className={styles.submitBtn}>
                {submitting ? "Signing in…" : renderEditable("signin_button_label", "Sign-In Button Label", "Sign in to E-Sagip")}
              </Button>
            </form>
          )}

          <p className={styles.footnote}>
            {renderEditable(
              "signin_footnote",
              "Sign-In Footnote",
              "Authorized Barangay Santolan personnel only. All activity is logged.",
            )}
          </p>
          <p className={styles.footnote}>
            <Link href="/about">About us</Link> · <Link href="/privacy">Data privacy</Link> ·{" "}
            <Link href="/terms">Terms</Link> · <Link href="/contact">Contact us</Link> ·{" "}
            <Link href="/whats-new">What&rsquo;s new</Link> · <Link href="/help">Help / FAQ</Link> ·{" "}
            <Link href="/verify">Verify ID</Link>
          </p>

          {isMockMode() && (
            <p className={styles.mockHint}>
              Mock mode active: try <code>superadmin@example.test</code>,{" "}
              <code>admin@example.test</code>, or <code>auditor@example.test</code> (any password).
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
