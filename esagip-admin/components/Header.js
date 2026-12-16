"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import Button from "@/components/Button";
import Icon from "@/components/Icon";
import Input from "@/components/Input";
import Modal from "@/components/Modal";
import { FONT_SCALES, useTheme } from "@/components/ThemeProvider";
import {
  getAdminChats,
  getNotifications,
  linkAdminGoogleAccount,
  markAllNotificationsRead,
  markNotificationRead,
  postAdminChat,
  sendAdminEmailVerificationOtp,
  verifyAdminEmailOtp,
} from "@/lib/api";
import { setAuthNotice } from "@/lib/auth";
import { formatDateTime, getInitials } from "@/lib/rbac";
import styles from "./Header.module.css";

const titles = {
  "/dashboard": "Dashboard",
  "/volunteers": "Volunteers",
  "/operations": "Operations",
  "/attendance": "Attendance",
  "/community": "Community",
  "/reports": "Reports",
  "/rbac": "RBAC",
  "/cms": "Site CMS",
  "/activity-logs": "Activity Logs",
  "/change-password": "Account Security",
  "/no-access": "No Access",
};

export default function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, signOut, signOutAllDevices } = useAuth();
  const { isDark, toggleTheme, fontScale, setFontScale } = useTheme();
  const title = titles[pathname] || "Dashboard";
  const initials = getInitials(user?.name || "Admin");

  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [notifLoading, setNotifLoading] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [logoutSaving, setLogoutSaving] = useState(false);
  const [logoutAllOpen, setLogoutAllOpen] = useState(false);
  const [logoutAllSaving, setLogoutAllSaving] = useState(false);
  const [adminChatOpen, setAdminChatOpen] = useState(false);
  const [adminChats, setAdminChats] = useState([]);
  const [adminChatLoading, setAdminChatLoading] = useState(false);
  const [adminChatDraft, setAdminChatDraft] = useState("");
  const [adminChatSending, setAdminChatSending] = useState(false);
  const [adminChatError, setAdminChatError] = useState("");
  const [verifyOtpOpen, setVerifyOtpOpen] = useState(false);
  const [verifyOtpSent, setVerifyOtpSent] = useState(false);
  const [verifyOtpCode, setVerifyOtpCode] = useState("");
  const [verifyOtpMsg, setVerifyOtpMsg] = useState("");
  const [verifyOtpError, setVerifyOtpError] = useState("");
  const [verifyOtpBusy, setVerifyOtpBusy] = useState(false);
  const [verifiedEmailLocal, setVerifiedEmailLocal] = useState(false);
  const isEmailVerified = Boolean(user?.email_verified_at || verifiedEmailLocal);
  const googleBtnRef = useRef(null);
  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";
  const isMockEnv = process.env.NEXT_PUBLIC_USE_MOCK === "true";
  const menuRef = useRef(null);

  useEffect(() => {
    let active = true;
    async function loadNotifications() {
      try {
        const res = await getNotifications();
        if (!active) return;
        const rows = Array.isArray(res?.data) ? res.data : [];
        setNotifications(rows);
        setUnreadCount(
          typeof res?.meta?.unread_count === "number"
            ? res.meta.unread_count
            : rows.filter((item) => !item.is_read).length,
        );
      } catch {
        // Keep header resilient if notification endpoint is offline.
      }
    }
    loadNotifications();
    const timer = setInterval(loadNotifications, 45000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    if (!menuOpen && !notifOpen) return undefined;
    function handleOutsideClick(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
        setNotifOpen(false);
      }
    }
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setMenuOpen(false);
        setNotifOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen, notifOpen]);

  async function toggleNotifPopover() {
    const next = !notifOpen;
    setMenuOpen(false);
    setNotifOpen(next);
    if (next) {
      setNotifLoading(true);
      try {
        const res = await getNotifications();
        const rows = Array.isArray(res?.data) ? res.data : [];
        setNotifications(rows);
        setUnreadCount(
          typeof res?.meta?.unread_count === "number"
            ? res.meta.unread_count
            : rows.filter((item) => !item.is_read).length,
        );
      } catch {
        // Leave existing cached notification list intact.
      } finally {
        setNotifLoading(false);
      }
    }
  }

  async function handleNotificationClick(item) {
    if (!item) return;
    if (!item.is_read) {
      setNotifications((prev) => prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
      markNotificationRead(item.id).catch(() => {});
    }
    setNotifOpen(false);
    if (item.href) {
      router.push(item.href);
    }
  }

  async function handleMarkAllRead() {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
    await markAllNotificationsRead().catch(() => {});
  }

  async function openAdminChatModal() {
    setMenuOpen(false);
    setNotifOpen(false);
    setAdminChatOpen(true);
    setAdminChatError("");
    setAdminChatLoading(true);
    try {
      const res = await getAdminChats();
      setAdminChats(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      setAdminChatError(err instanceof Error ? err.message : "Unable to load admin chat.");
    } finally {
      setAdminChatLoading(false);
    }
  }

  async function handleSendAdminChat(event) {
    event.preventDefault();
    if (!adminChatDraft.trim()) {
      setAdminChatError("Enter a message before sending.");
      return;
    }
    setAdminChatSending(true);
    setAdminChatError("");
    try {
      const res = await postAdminChat({ message: adminChatDraft.trim() });
      if (res?.data) {
        setAdminChats((prev) => [...prev, res.data]);
      }
      setAdminChatDraft("");
    } catch (err) {
      setAdminChatError(err instanceof Error ? err.message : "Unable to post message.");
    } finally {
      setAdminChatSending(false);
    }
  }

  async function handleGoogleCredential(idToken) {
    setVerifyOtpBusy(true);
    setVerifyOtpError("");
    setVerifyOtpMsg("");
    try {
      const res = await linkAdminGoogleAccount({ id_token: idToken });
      setVerifyOtpMsg(res?.message || "Google account linked and email verified.");
    } catch (err) {
      setVerifyOtpError(err instanceof Error ? err.message : "Unable to verify with Google.");
    } finally {
      setVerifyOtpBusy(false);
    }
  }

  useEffect(() => {
    if (!verifyOtpOpen || isMockEnv || !googleClientId) return undefined;
    let active = true;

    function renderGoogleButton() {
      if (!active || !googleBtnRef.current || !window.google?.accounts?.id) return;
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: (response) => {
          if (response?.credential) {
            handleGoogleCredential(response.credential);
          } else {
            setVerifyOtpError("Google sign-in did not return a credential.");
          }
        },
      });
      googleBtnRef.current.innerHTML = "";
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: "outline",
        size: "large",
        text: "continue_with",
        width: 320,
      });
    }

    if (window.google?.accounts?.id) {
      renderGoogleButton();
      return () => {
        active = false;
      };
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = renderGoogleButton;
    script.onerror = () => {
      if (active) setVerifyOtpError("Unable to load Google Sign-In script.");
    };
    document.head.appendChild(script);

    return () => {
      active = false;
    };
  }, [verifyOtpOpen, googleClientId, isMockEnv]);

  function openVerifyEmailModal() {
    setMenuOpen(false);
    setNotifOpen(false);
    setVerifyOtpCode("");
    setVerifyOtpMsg("");
    setVerifyOtpError("");
    setVerifyOtpSent(false);
    setVerifyOtpOpen(true);
  }

  async function handleSendEmailOtp() {
    setVerifyOtpBusy(true);
    setVerifyOtpError("");
    setVerifyOtpMsg("");
    try {
      const res = await sendAdminEmailVerificationOtp();
      setVerifyOtpSent(true);
      setVerifyOtpMsg(res?.message || "A 6-digit verification OTP has been sent to your email.");
    } catch (err) {
      setVerifyOtpError(err instanceof Error ? err.message : "Unable to send verification OTP.");
    } finally {
      setVerifyOtpBusy(false);
    }
  }

  async function handleVerifyEmailOtp(event) {
    event.preventDefault();
    if (!/^\d{6}$/.test(verifyOtpCode.trim())) {
      setVerifyOtpError("Enter a valid 6-digit OTP code.");
      return;
    }
    setVerifyOtpBusy(true);
    setVerifyOtpError("");
    try {
      const res = await verifyAdminEmailOtp({ otp: verifyOtpCode.trim() });
      setVerifiedEmailLocal(true);
      setVerifyOtpMsg(res?.message || "Email verified successfully.");
      setVerifyOtpOpen(false);
    } catch (err) {
      setVerifyOtpError(err instanceof Error ? err.message : "Invalid or expired OTP code.");
    } finally {
      setVerifyOtpBusy(false);
    }
  }

  function requestSignOut() {
    setMenuOpen(false);
    setLogoutConfirmOpen(true);
  }

  async function handleConfirmSignOut() {
    setLogoutSaving(true);
    try {
      await signOut();
      setLogoutConfirmOpen(false);
      router.replace("/signin");
    } finally {
      setLogoutSaving(false);
    }
  }

  async function handleSignOutAllDevices() {
    setLogoutAllSaving(true);
    try {
      setAuthNotice("You have been signed out of all devices.");
      await signOutAllDevices();
      setLogoutAllOpen(false);
      router.replace("/signin");
    } finally {
      setLogoutAllSaving(false);
    }
  }

  return (
    <>
      <header className={styles.header}>
        <div className={styles.heading}>
          <span>BARANGAY SANTOLAN</span>
          <h1>{title}</h1>
        </div>
        <div className={styles.actions} ref={menuRef}>
          <div className={styles.a11yGroup} role="group" aria-label="Display preferences">
            <div className={styles.fontToggle} role="group" aria-label="Text size">
              {FONT_SCALES.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`${styles.fontBtn} ${fontScale === item.id ? styles.fontBtnActive : ""}`.trim()}
                  onClick={() => setFontScale(item.id)}
                  aria-pressed={fontScale === item.id}
                  title={item.title}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              className={styles.themeBtn}
              onClick={toggleTheme}
              aria-pressed={isDark}
              aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
              title={isDark ? "Switch to light mode" : "Switch to dark mode"}
            >
              {isDark ? (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
              )}
              <span className={styles.themeLabel}>{isDark ? "Light" : "Dark"}</span>
            </button>
          </div>

          <button
            type="button"
            className={styles.notifBtn}
            onClick={openAdminChatModal}
            aria-label="Open administrator chat"
            title="Admin Coordinator Chat"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
          </button>

          <div className={styles.notifWrap}>
            <button
              type="button"
              className={styles.notifBtn}
              onClick={toggleNotifPopover}
              aria-expanded={notifOpen}
              aria-haspopup="dialog"
              aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ""}`}
              title="Notifications"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
              {unreadCount > 0 && (
                <span className={styles.notifBadge}>{unreadCount > 99 ? "99+" : unreadCount}</span>
              )}
            </button>

            {notifOpen && (
              <div className={styles.notifPopover} role="dialog" aria-label="In-app notifications">
                <div className={styles.notifHeader}>
                  <strong>Notifications</strong>
                  {unreadCount > 0 && (
                    <button type="button" className={styles.notifMarkAllBtn} onClick={handleMarkAllRead}>
                      Mark all read
                    </button>
                  )}
                </div>
                <div className={styles.notifList}>
                  {notifLoading && notifications.length === 0 ? (
                    <p className={styles.notifEmpty}>Loading alerts…</p>
                  ) : notifications.length === 0 ? (
                    <p className={styles.notifEmpty}>All caught up — no unread notifications.</p>
                  ) : (
                    notifications.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={`${styles.notifItem} ${!item.is_read ? styles.notifItemUnread : ""}`.trim()}
                        onClick={() => handleNotificationClick(item)}
                      >
                        <div className={styles.notifItemTop}>
                          <strong>{item.title}</strong>
                          {!item.is_read && <span className={styles.unreadDot} aria-label="Unread" />}
                        </div>
                        {item.body && <p>{item.body}</p>}
                        {item.created_at && <small>{formatDateTime(item.created_at)}</small>}
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            className={styles.profileBtn}
            onClick={() => {
              setNotifOpen(false);
              setMenuOpen((prev) => !prev);
            }}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            title={user ? `${user.name} (${user.role})` : "Administrator"}
          >
            <span className={styles.profile}>{initials}</span>
            <span className={styles.profileText}>
              <strong>{user?.name || "Administrator"}</strong>
              <small>{user?.role === "superadmin" ? "Superadmin" : "Admin"}</small>
            </span>
          </button>

          {menuOpen && (
            <div className={styles.menu} role="menu" aria-label="Account options">
              <div className={styles.menuHeader}>
                <strong>{user?.name || "Administrator"}</strong>
                <small>{user?.email || ""}</small>
              </div>
              <Link
                href="/change-password"
                className={styles.menuItem}
                role="menuitem"
                onClick={() => setMenuOpen(false)}
              >
                Change password
              </Link>
              {isEmailVerified ? (
                <div
                  className={`${styles.menuItem} ${styles.menuVerified}`}
                  role="menuitem"
                  aria-disabled="true"
                >
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                  <span>Email verified</span>
                </div>
              ) : (
                <button
                  type="button"
                  className={styles.menuItem}
                  role="menuitem"
                  onClick={openVerifyEmailModal}
                >
                  Verify email (OTP)
                </button>
              )}
              <button
                type="button"
                className={`${styles.menuItem} ${styles.menuDanger}`}
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  setLogoutAllOpen(true);
                }}
              >
                Log out all devices
              </button>
              <div className={styles.menuDivider} />
              <button
                type="button"
                className={styles.menuItem}
                role="menuitem"
                onClick={requestSignOut}
              >
                Sign out
              </button>
            </div>
          )}

          <button className={styles.signOutBtn} type="button" onClick={requestSignOut}>
            Sign out
          </button>
        </div>
      </header>

      <Modal
        open={logoutConfirmOpen}
        onClose={() => !logoutSaving && setLogoutConfirmOpen(false)}
        title="Sign out of E-Sagip?"
        subtitle="Confirm before leaving your active administrator session."
        icon={<Icon name="access" />}
      >
        <div className={styles.modalBody}>
          <p className={styles.modalText}>
            Are you sure you want to sign out of <strong>{user?.email || "your account"}</strong>? You will need to sign in again to access the Barangay Santolan Admin Portal.
          </p>
          <div className={styles.modalActions}>
            <Button variant="secondary" disabled={logoutSaving} onClick={() => setLogoutConfirmOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" loading={logoutSaving} onClick={handleConfirmSignOut}>
              {logoutSaving ? "Signing out…" : "Confirm sign out"}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={logoutAllOpen}
        onClose={() => !logoutAllSaving && setLogoutAllOpen(false)}
        title="Log out of all devices?"
        subtitle="Immediately revoke every active E-Sagip session for your account."
        icon={<Icon name="access" />}
      >
        <div className={styles.modalBody}>
          <p className={styles.modalText}>
            This will sign you out of this browser and every other computer or phone currently signed into your account.
          </p>
          <div className={styles.modalActions}>
            <Button variant="secondary" disabled={logoutAllSaving} onClick={() => setLogoutAllOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" loading={logoutAllSaving} onClick={handleSignOutAllDevices}>
              {logoutAllSaving ? "Signing out…" : "Log out all devices"}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={adminChatOpen}
        onClose={() => setAdminChatOpen(false)}
        title="Admin Coordinator Chat"
        subtitle="Internal Barangay Santolan command channel across active administrators and shifts"
        icon={<Icon name="community" />}
        size="wide"
      >
        <div className={styles.chatWrap}>
          {adminChatError && <div className={styles.chatError} role="alert">{adminChatError}</div>}
          <div className={styles.chatFeed}>
            {adminChatLoading ? (
              <p className={styles.notifEmpty}>Loading admin messages…</p>
            ) : adminChats.length === 0 ? (
              <p className={styles.notifEmpty}>No admin messages yet. Start the coordination thread below.</p>
            ) : (
              adminChats.map((msg) => (
                <div key={msg.id} className={styles.chatMsg}>
                  <div className={styles.chatMsgHead}>
                    <strong>{msg.sender_name || "Admin"}</strong>
                    <span>{msg.sender_role || "Coordinator"} · {formatDateTime(msg.created_at)}</span>
                  </div>
                  <p>{msg.message}</p>
                </div>
              ))
            )}
          </div>
          <form className={styles.chatComposer} onSubmit={handleSendAdminChat}>
            <input
              type="text"
              className={styles.chatInput}
              placeholder="Write a coordination message to fellow administrators…"
              value={adminChatDraft}
              onChange={(event) => setAdminChatDraft(event.target.value)}
              disabled={adminChatSending}
            />
            <Button type="submit" loading={adminChatSending}>
              {adminChatSending ? "Sending…" : "Send"}
            </Button>
          </form>
        </div>
      </Modal>

      <Modal
        open={verifyOtpOpen}
        onClose={() => !verifyOtpBusy && setVerifyOtpOpen(false)}
        title="Verify Administrator Email (OTP)"
        subtitle={`Verify ${user?.email || "your Gmail account"} with a 6-digit one-time passcode.`}
        icon={<Icon name="shield" />}
      >
        <form className={styles.modalBody} onSubmit={handleVerifyEmailOtp} noValidate>
          {verifyOtpMsg && <div className={styles.otpNotice} role="status">{verifyOtpMsg}</div>}
          {verifyOtpError && <div className={styles.chatError} role="alert">{verifyOtpError}</div>}
          {user?.email_verified_at && (
            <div className={styles.otpNotice} role="status">
              Your administrator email is already verified ({formatDateTime(user.email_verified_at)}).
            </div>
          )}
          <div className={styles.otpRow}>
            <Button type="button" variant="secondary" loading={verifyOtpBusy} onClick={handleSendEmailOtp}>
              {verifyOtpSent ? "Resend 6-digit OTP" : "Send 6-digit OTP to email"}
            </Button>
          </div>
          <Input
            label="6-digit OTP code"
            type="text"
            inputMode="numeric"
            maxLength={6}
            placeholder="654321"
            value={verifyOtpCode}
            onChange={(event) => setVerifyOtpCode(event.target.value)}
          />
          <div className={styles.otpRow}>
            {isMockEnv ? (
              <Button
                type="button"
                variant="secondary"
                loading={verifyOtpBusy}
                onClick={() => handleGoogleCredential("mock-google-id-token")}
              >
                Verify with Google (Demo)
              </Button>
            ) : googleClientId ? (
              <div ref={googleBtnRef} aria-label="Verify with Google" />
            ) : (
              <small>
                To enable Google verification, set <code>NEXT_PUBLIC_GOOGLE_CLIENT_ID</code> in <code>.env.local</code>.
              </small>
            )}
          </div>
          <div className={styles.modalActions}>
            <Button variant="secondary" disabled={verifyOtpBusy} onClick={() => setVerifyOtpOpen(false)}>
              Close
            </Button>
            <Button type="submit" loading={verifyOtpBusy}>
              {verifyOtpBusy ? "Verifying…" : "Verify OTP"}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
