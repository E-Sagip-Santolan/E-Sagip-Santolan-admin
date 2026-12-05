"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import Badge from "@/components/Badge";
import Button from "@/components/Button";
import Card from "@/components/Card";
import DashboardGreeting from "@/components/DashboardGreeting";
import Icon from "@/components/Icon";
import ServerStatusCard from "@/components/ServerStatusCard";
import { approveVolunteer, getDashboard } from "@/lib/api";
import { can } from "@/lib/auth";
import { formatDateTime, getInitials } from "@/lib/rbac";
import styles from "./page.module.css";

function MetricIcon({ type, tone }) {
  const paths = {
    volunteer: (
      <>
        <circle cx="9" cy="8" r="3" />
        <path d="M3.5 19v-1.5a5.5 5.5 0 0 1 11 0V19M17 8v6m-3-3h6" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    briefcase: (
      <>
        <rect x="3" y="7" width="18" height="13" rx="2" />
        <path d="M8 7V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M3 12h18m-11 0v2h4v-2" />
      </>
    ),
    check: <path d="m5 12 4.5 4.5L19 7" />,
  };

  return (
    <span className={`${styles.metricIcon} ${styles[tone]}`} aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        {paths[type]}
      </svg>
    </span>
  );
}

function getStatusBadge(displayStatus) {
  switch (displayStatus) {
    case "ongoing":
      return { label: "Ongoing", variant: "primary" };
    case "completed":
      return { label: "Completed", variant: "success" };
    case "cancelled":
      return { label: "Cancelled", variant: "danger" };
    default:
      return { label: "Scheduled", variant: "warning" };
  }
}

export default function DashboardPage() {
  const { user, refreshPendingCount } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [approvingId, setApprovingId] = useState(null);

  const canManageOperations = can("operation_management", user);
  const canApproveVolunteers = can("volunteer_approvals", user);
  const canConfirmAttendance = can("attendance_confirmation", user);
  const canPublishCommunity = can("community_publishing", user);

  const loadDashboard = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setLoading(true);
    }
    setError("");
    try {
      const response = await getDashboard();
      setData(response?.data || null);
    } catch (err) {
      setError(err?.message || "Unable to load dashboard summary.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const response = await getDashboard();
        if (active) {
          setData(response?.data || null);
          setError("");
        }
      } catch (err) {
        if (active) {
          setError(err?.message || "Unable to load dashboard summary.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  async function handleQuickApprove(volunteer) {
    if (!canApproveVolunteers || approvingId !== null) return;
    setApprovingId(volunteer.id);
    setFeedback(null);
    try {
      await approveVolunteer(volunteer.id);
      setFeedback({ type: "success", text: `${volunteer.name} has been approved.` });
      await Promise.all([loadDashboard({ silent: true }), refreshPendingCount?.()]);
    } catch (err) {
      setFeedback({ type: "error", text: err?.message || "Failed to approve volunteer." });
    } finally {
      setApprovingId(null);
    }
  }

  const activeVolunteers = data?.active_volunteers ?? 0;
  const pendingApprovals = data?.pending_approvals ?? 0;
  const activeOperations = data?.active_operations ?? 0;
  const confirmedAttendance = data?.confirmed_attendance ?? 0;
  const readiness = data?.operation_readiness || [];
  const approvalQueue = data?.approval_queue || [];
  const operationsStatus = data?.operations_status || [];
  const latestAlert = data?.latest_alert || null;

  const metrics = [
    { label: "Active volunteers", value: activeVolunteers, footnote: "Approved and active", icon: "volunteer", tone: "blue" },
    { label: "Pending approvals", value: pendingApprovals, footnote: "Awaiting ID review", icon: "clock", tone: "orange" },
    { label: "Active operations", value: activeOperations, footnote: "Scheduled & ongoing", icon: "briefcase", tone: "blue" },
    { label: "Confirmed attendance", value: confirmedAttendance, footnote: "Verified duty records", icon: "check", tone: "green" },
  ];

  const quickActions = [
    canManageOperations && { href: "/operations", icon: "plus", tone: "blue", title: "Create operation", sub: "Schedule a response" },
    canConfirmAttendance && { href: "/attendance", icon: "key", tone: "green", title: "Attendance code", sub: "Open duty console" },
    canApproveVolunteers && {
      href: "/volunteers",
      icon: "users",
      tone: "orange",
      title: "Review IDs",
      sub: `${pendingApprovals} awaiting review`,
    },
    canPublishCommunity && { href: "/community", icon: "community", tone: "red", title: "Post advisory", sub: "Notify the community" },
  ].filter(Boolean);

  return (
    <div className={styles.dashboard}>
      <div className={styles.sectionLabel}>COMMAND OVERVIEW</div>
      <div className={styles.welcomeRow}>
        <div>
          <DashboardGreeting />
          <p>Here&apos;s the current response picture for Barangay Santolan.</p>
        </div>
        <div className={styles.headerActions}>
          <Button variant="secondary" size="small" onClick={() => loadDashboard()} disabled={loading}>
            {loading ? "Refreshing…" : "Refresh"}
          </Button>
          {canManageOperations && (
            <Link href="/operations" className={styles.primaryLinkBtn}>
              <Icon name="plus" className={styles.buttonIcon} />
              <span>Create operation</span>
            </Link>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`${styles.feedback} ${feedback.type === "error" ? styles.feedbackError : styles.feedbackSuccess}`}
          role="status"
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} aria-label="Dismiss message">×</button>
        </div>
      )}

      {error && (
        <div className={`${styles.feedback} ${styles.feedbackError}`} role="alert">
          <span>{error}</span>
          <Button size="small" variant="secondary" onClick={() => loadDashboard()}>Retry</Button>
        </div>
      )}

      {quickActions.length > 0 && (
        <section className={styles.quickActions} aria-label="Quick actions">
          <h2>QUICK ACTIONS</h2>
          <div className={styles.quickActionList}>
            {quickActions.map((item) => (
              <Link key={item.href} href={item.href}>
                <span className={`${styles.actionIcon} ${styles[item.tone]}`}>
                  <Icon name={item.icon} />
                </span>
                <span>
                  <strong>{item.title}</strong>
                  <small>{item.sub}</small>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {latestAlert && (
        <Card className={styles.advisory}>
          <div className={styles.advisoryRow}>
            <span className={`${styles.actionIcon} ${styles.red}`} aria-hidden="true">
              <Icon name="community" />
            </span>
            <div className={styles.advisoryCopy}>
              <div className={styles.advisoryHeading}>
                <Badge variant="danger">EMERGENCY ALERT</Badge>
                <span className={styles.advisoryTime}>
                  Posted by BDRRMC Admin
                  {latestAlert.published_at ? ` · ${formatDateTime(latestAlert.published_at)}` : ""}
                </span>
              </div>
              <h2>{latestAlert.title}</h2>
              <p>{latestAlert.body}</p>
            </div>
            {canPublishCommunity && (
              <Link href="/community" className={styles.advisoryLink}>Manage alerts</Link>
            )}
          </div>
        </Card>
      )}

      <div className={styles.metricGrid}>
        {metrics.map((metric) => (
          <Card key={metric.label} className={styles.metricCard}>
            <MetricIcon type={metric.icon} tone={metric.tone} />
            <p className={styles.metricLabel}>{metric.label}</p>
            <strong className={styles.metricValue}>{loading && !data ? "—" : metric.value}</strong>
            <span className={styles.metricFootnote}>
              <Badge variant="success">LIVE</Badge>
              <span>{metric.footnote}</span>
            </span>
          </Card>
        ))}
      </div>

      <ServerStatusCard />

      <Card
        title="Operation readiness"
        subtitle="Volunteer sign-up capacity across upcoming operations"
        action={canManageOperations ? <Link href="/operations" className={styles.textLink}>Manage operations</Link> : null}
      >
        {loading && !data ? (
          <p className={styles.emptyState}>Loading operation readiness…</p>
        ) : readiness.length === 0 ? (
          <p className={styles.emptyState}>No active upcoming operations scheduled right now.</p>
        ) : (
          <div className={styles.readinessList}>
            {readiness.map((op) => {
              const slots = Number(op.volunteer_slots) || 1;
              const signed = Number(op.signed_up_count) || 0;
              const pct = Math.min(100, Math.round((signed / slots) * 100));
              return (
                <div key={op.id}>
                  <div>
                    <strong>{op.title}</strong>
                    <span>{signed} of {slots} joined ({pct}%)</span>
                  </div>
                  <div className={styles.progress} aria-label={`${op.title} ${pct}% full`}>
                    <i style={{ width: `${Math.max(pct, signed > 0 ? 4 : 0)}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Card
        title="Approval queue"
        subtitle="Oldest pending volunteer applications awaiting review"
        action={canApproveVolunteers ? <Link href="/volunteers" className={styles.textLink}>Review all</Link> : null}
      >
        {loading && !data ? (
          <p className={styles.emptyState}>Loading approval queue…</p>
        ) : approvalQueue.length === 0 ? (
          <p className={styles.emptyState}>All volunteer registrations have been reviewed.</p>
        ) : (
          <div className={styles.approvalList}>
            {approvalQueue.map((volunteer) => {
              const skillsText = (volunteer.skills || []).map((s) => s.name).join(", ") || "No skills listed";
              const isApproving = approvingId === volunteer.id;
              return (
                <div key={volunteer.id}>
                  <span className={styles.avatar}>{getInitials(volunteer.name)}</span>
                  <span className={styles.approvalInfo}>
                    <strong>{volunteer.name}</strong>
                    <small>{skillsText} · Applied {formatDateTime(volunteer.created_at)}</small>
                  </span>
                  {canApproveVolunteers ? (
                    <button
                      type="button"
                      className={styles.quickApproveBtn}
                      onClick={() => handleQuickApprove(volunteer)}
                      disabled={approvingId !== null}
                      aria-label={`Approve ${volunteer.name}`}
                    >
                      <Icon name="check" />
                      <span>{isApproving ? "Approving…" : "Approve"}</span>
                    </button>
                  ) : (
                    <Badge variant="warning">Pending</Badge>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Card
        title="Operations status"
        subtitle="Upcoming and ongoing response activities"
        action={canManageOperations ? <Link href="/operations" className={styles.textLink}>View all</Link> : null}
      >
        {loading && !data ? (
          <p className={styles.emptyState}>Loading operations status…</p>
        ) : operationsStatus.length === 0 ? (
          <p className={styles.emptyState}>No active operations to show.</p>
        ) : (
          <div className={styles.operationList}>
            {operationsStatus.map((operation) => {
              const badge = getStatusBadge(operation.display_status || operation.status);
              return (
                <div className={styles.operationRow} key={operation.id}>
                  <span className={styles.operationIcon} aria-hidden="true">
                    <Icon name="operations" />
                  </span>
                  <span className={styles.operationName}>
                    <strong>{operation.title}</strong>
                    <small>Operation #{operation.id}</small>
                  </span>
                  <span className={styles.operationDate}>{formatDateTime(operation.starts_at)}</span>
                  <Badge variant={badge.variant}>{badge.label}</Badge>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
