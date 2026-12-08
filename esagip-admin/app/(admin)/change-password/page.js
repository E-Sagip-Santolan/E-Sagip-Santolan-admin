"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import Badge from "@/components/Badge";
import Button from "@/components/Button";
import Card from "@/components/Card";
import Icon from "@/components/Icon";
import Input from "@/components/Input";
import Modal from "@/components/Modal";
import PasswordStrengthMeter from "@/components/PasswordStrengthMeter";
import { useToast } from "@/components/ToastProvider";
import { changePassword } from "@/lib/api";
import { setAuthNotice } from "@/lib/auth";
import { validatePassword } from "@/lib/rbac";
import styles from "./page.module.css";

export default function ChangePasswordPage() {
  const router = useRouter();
  const { user, markPasswordChanged, signOutAllDevices } = useAuth();
  const { showToast } = useToast();

  const mustChange = Boolean(user?.must_change_password);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const [logoutAllOpen, setLogoutAllOpen] = useState(false);
  const [logoutAllSaving, setLogoutAllSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setFieldErrors({});
    setFormError("");

    const errors = {};
    if (!currentPassword) {
      errors.current_password = "Enter your current password.";
    }
    const pwErr = validatePassword(newPassword);
    if (pwErr) {
      errors.password = pwErr;
    } else if (newPassword === currentPassword) {
      errors.password = "New password must be different from your current password.";
    }
    if (!confirmPassword) {
      errors.password_confirmation = "Please confirm your new password.";
    } else if (newPassword !== confirmPassword) {
      errors.password_confirmation = "Password confirmation does not match.";
    }

    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      return;
    }

    setSaving(true);
    try {
      await changePassword({
        current_password: currentPassword,
        password: newPassword,
        password_confirmation: confirmPassword,
      });
      markPasswordChanged();
      showToast({
        title: "Password updated",
        message: "Your new administrator password is now active.",
        variant: "success",
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      if (mustChange) {
        router.replace("/dashboard");
      }
    } catch (err) {
      if (err?.errors) {
        const mapped = {};
        Object.entries(err.errors).forEach(([key, msgs]) => {
          mapped[key] = Array.isArray(msgs) ? msgs[0] : String(msgs);
        });
        setFieldErrors(mapped);
      }
      setFormError(err instanceof Error ? err.message : "Unable to update password.");
    } finally {
      setSaving(false);
    }
  }

  async function handleLogoutAll() {
    setLogoutAllSaving(true);
    try {
      setAuthNotice("You have been signed out of all devices.");
      await signOutAllDevices();
      router.replace("/signin");
    } finally {
      setLogoutAllSaving(false);
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles.headerRow}>
        <div>
          <div className={styles.titleRow}>
            <h1>{mustChange ? "Set your personal password" : "Account security"}</h1>
            {mustChange && <Badge variant="warning">Required before continuing</Badge>}
          </div>
          <p>
            {mustChange
              ? "Your account was created with a temporary password. Choose a personal password to unlock the E-Sagip Admin Portal."
              : "Update your administrator password or revoke active login sessions across all devices."}
          </p>
        </div>
        {!mustChange && (
          <Link href="/dashboard" className={styles.backLink}>
            ← Back to dashboard
          </Link>
        )}
      </div>

      {mustChange && (
        <div className={styles.requiredBanner} role="status">
          <strong>First-login security requirement</strong>
          <p>
            For RA 10173 data protection, temporary passwords must be replaced immediately on first sign-in.
            All other portal pages remain locked until your password is updated.
          </p>
        </div>
      )}

      <div className={styles.grid}>
        <Card
          title="Change password"
          subtitle="Use at least 8 characters with letters and numbers."
        >
          <form className={styles.form} onSubmit={handleSubmit} noValidate>
            {formError && (
              <div className={styles.errorBanner} role="alert">
                {formError}
              </div>
            )}

            <Input
              label={mustChange ? "Temporary (current) password" : "Current password"}
              type="password"
              autoComplete="current-password"
              placeholder="Enter current password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              error={fieldErrors.current_password}
            />

            <div>
              <Input
                label="New password"
                type="password"
                autoComplete="new-password"
                placeholder="Min. 8 characters with letters & numbers"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                error={fieldErrors.password}
              />
              <PasswordStrengthMeter password={newPassword} />
            </div>

            <Input
              label="Confirm new password"
              type="password"
              autoComplete="new-password"
              placeholder="Re-enter your new password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              error={fieldErrors.password_confirmation}
            />

            <div className={styles.actions}>
              <Button type="submit" loading={saving}>
                {saving ? "Updating password…" : mustChange ? "Set password & continue" : "Update password"}
              </Button>
            </div>
          </form>
        </Card>

        {!mustChange && (
          <Card
            title="Active sessions"
            subtitle="Signed in on another computer or lost a device?"
          >
            <div className={styles.sessionBox}>
              <p>
                Admin Portal sessions expire automatically after <strong>7 days</strong> and lock after{" "}
                <strong>30 minutes</strong> of inactivity. You can also sign out of every active browser and
                device immediately.
              </p>
              <div className={styles.sessionMeta}>
                <span>Signed in as <strong>{user?.email || "—"}</strong></span>
                <Badge variant={user?.role === "superadmin" ? "primary" : "neutral"}>
                  {user?.role === "superadmin" ? "Superadmin" : "Admin"}
                </Badge>
              </div>
              <div>
                <Button variant="danger" onClick={() => setLogoutAllOpen(true)}>
                  Log out all devices
                </Button>
              </div>
            </div>
          </Card>
        )}
      </div>

      <Modal
        open={logoutAllOpen}
        onClose={() => !logoutAllSaving && setLogoutAllOpen(false)}
        title="Log out of all devices?"
        subtitle="This immediately revokes all active E-Sagip sessions for your account."
        icon={<Icon name="access" />}
      >
        <div className={styles.modalBody}>
          <p className={styles.modalText}>
            You will be signed out of this browser and every other device where your account is currently logged in.
          </p>
          <div className={styles.modalActions}>
            <Button variant="secondary" disabled={logoutAllSaving} onClick={() => setLogoutAllOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" loading={logoutAllSaving} onClick={handleLogoutAll}>
              {logoutAllSaving ? "Signing out…" : "Log out all devices"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
