"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import Badge from "@/components/Badge";
import Button from "@/components/Button";
import Card from "@/components/Card";
import Icon from "@/components/Icon";
import Input from "@/components/Input";
import Modal from "@/components/Modal";
import Select from "@/components/Select";
import Table from "@/components/Table";
import {
  addManualAttendance,
  confirmAttendance,
  getAttendance,
  getOperations,
  getSignups,
  regenerateCheckinCode,
  rejectAttendance,
} from "@/lib/api";
import { can } from "@/lib/auth";
import { formatDateTime, getInitials } from "@/lib/rbac";
import styles from "./page.module.css";

const STATUS_TABS = [
  { value: "", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "confirmed", label: "Confirmed" },
  { value: "rejected", label: "Rejected" },
  { value: "absent", label: "Absent" },
];

function statusVariant(status) {
  if (status === "confirmed") return "success";
  if (status === "pending") return "warning";
  if (status === "rejected" || status === "absent") return "danger";
  return "neutral";
}

function statusLabel(status) {
  if (!status) return "—";
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function formatCode(code) {
  if (!code) return "— — —  — — —";
  const str = String(code).trim();
  if (str.length === 6) return `${str.slice(0, 3)} ${str.slice(3)}`;
  return str;
}

function formatHours(hours) {
  if (hours === null || hours === undefined || Number.isNaN(Number(hours))) return "—";
  return `${Number(hours).toFixed(2)} hrs`;
}

function toDatetimeLocal(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function AttendancePage() {
  const { user } = useAuth();
  const canManageOps = can("operation_management", user);

  const [records, setRecords] = useState([]);
  const [counts, setCounts] = useState({ confirmed: 0, pending: 0, total: 0 });
  const [meta, setMeta] = useState({ page: 1, per_page: 10, total: 0, last_page: 1 });
  const [operations, setOperations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  // Filters
  const [operationFilter, setOperationFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);

  // Check-in Code Panel state
  const [codeOpId, setCodeOpId] = useState("");
  const [copiedCode, setCopiedCode] = useState(false);
  const [regenOpen, setRegenOpen] = useState(false);
  const [regenSaving, setRegenSaving] = useState(false);
  const [regenError, setRegenError] = useState("");

  // Row confirm / reject action state
  const [reviewingId, setReviewingId] = useState(null);

  // Manual Confirmation Modal state
  const [manualOpen, setManualOpen] = useState(false);
  const [manualOpId, setManualOpId] = useState("");
  const [manualSignups, setManualSignups] = useState([]);
  const [manualSignupsLoading, setManualSignupsLoading] = useState(false);
  const [manualUserId, setManualUserId] = useState("");
  const [manualCheckin, setManualCheckin] = useState("");
  const [manualCheckout, setManualCheckout] = useState("");
  const [manualErrors, setManualErrors] = useState({});
  const [manualErrorMsg, setManualErrorMsg] = useState("");
  const [manualSaving, setManualSaving] = useState(false);

  // Load operations list for filter dropdown, Check-in Code panel, and Manual Confirmation modal
  useEffect(() => {
    let active = true;
    getOperations({ per_page: 50 })
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res?.data) ? res.data : [];
        setOperations(list);
        if (list.length > 0) {
          const preferred =
            list.find((op) => op.display_status === "ongoing") ||
            list.find((op) => op.status === "scheduled") ||
            list[0];
          setCodeOpId((prev) => prev || String(preferred.id));
        }
      })
      .catch(() => {
        // Admins with attendance_confirmation only may not have operation_management access;
        // attendance table still works independently.
      });
    return () => {
      active = false;
    };
  }, [reloadTick]);

  // Load attendance records
  useEffect(() => {
    let active = true;
    getAttendance({
      operation_id: operationFilter,
      status: statusFilter,
      page,
    })
      .then((res) => {
        if (!active) return;
        setRecords(Array.isArray(res?.data) ? res.data : []);
        if (res?.counts) setCounts(res.counts);
        if (res?.meta) setMeta(res.meta);
        setError("");
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load attendance records.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [operationFilter, statusFilter, page, reloadTick]);

  // Load signed-up volunteers when admin picks an operation in Manual Confirmation modal
  useEffect(() => {
    let active = true;
    if (!manualOpen || !manualOpId) {
      Promise.resolve().then(() => {
        if (active) {
          setManualSignups([]);
          setManualSignupsLoading(false);
        }
      });
      return () => {
        active = false;
      };
    }

    Promise.resolve().then(() => {
      if (active) setManualSignupsLoading(true);
    });

    getSignups(manualOpId, { per_page: 50 })
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res?.data) ? res.data : [];
        setManualSignups(list);
        setManualUserId(list[0] ? String(list[0].user_id) : "");
      })
      .catch((err) => {
        if (active) {
          setManualSignups([]);
          setManualUserId("");
          setManualErrorMsg(err instanceof Error ? err.message : "Unable to load signed-up volunteers.");
        }
      })
      .finally(() => {
        if (active) setManualSignupsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [manualOpen, manualOpId]);

  const selectedCodeOp =
    operations.find((op) => String(op.id) === String(codeOpId)) || operations[0] || null;

  async function handleCopyCode() {
    if (!selectedCodeOp?.checkin_code) return;
    try {
      await navigator.clipboard.writeText(String(selectedCodeOp.checkin_code));
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Ignore clipboard unavailability
    }
  }

  async function handleRegenerateCode() {
    if (!selectedCodeOp) return;
    setRegenSaving(true);
    setRegenError("");
    try {
      const res = await regenerateCheckinCode(selectedCodeOp.id);
      const nextCode = res?.data?.checkin_code;
      setOperations((prev) =>
        prev.map((op) =>
          String(op.id) === String(selectedCodeOp.id) ? { ...op, checkin_code: nextCode } : op,
        ),
      );
      setNotice(`Generated new check-in code for "${selectedCodeOp.title}".`);
      setRegenOpen(false);
    } catch (err) {
      setRegenError(err instanceof Error ? err.message : "Unable to regenerate check-in code.");
    } finally {
      setRegenSaving(false);
    }
  }

  async function handleReviewRow(record, action) {
    setReviewingId(record.id);
    setError("");
    try {
      if (action === "confirm") {
        await confirmAttendance(record.id);
        setNotice(`Confirmed attendance for ${record.volunteer_name}.`);
      } else {
        await rejectAttendance(record.id);
        setNotice(`Rejected attendance for ${record.volunteer_name}.`);
      }
      setLoading(true);
      setReloadTick((t) => t + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update attendance record.");
    } finally {
      setReviewingId(null);
    }
  }

  function openManualModal() {
    const eligibleOps = operations.filter((op) => op.status !== "cancelled");
    const defaultOp =
      eligibleOps.find((op) => String(op.id) === String(operationFilter)) ||
      eligibleOps.find((op) => String(op.id) === String(codeOpId)) ||
      eligibleOps[0] ||
      null;

    const now = new Date();
    const defaultIn = defaultOp?.starts_at
      ? toDatetimeLocal(defaultOp.starts_at)
      : toDatetimeLocal(new Date(now.getTime() - 2 * 3600 * 1000).toISOString());
    const defaultOut = defaultOp?.ends_at
      ? toDatetimeLocal(defaultOp.ends_at)
      : toDatetimeLocal(now.toISOString());

    setManualOpId(defaultOp ? String(defaultOp.id) : "");
    setManualUserId("");
    setManualCheckin(defaultIn);
    setManualCheckout(defaultOut);
    setManualErrors({});
    setManualErrorMsg("");
    setManualOpen(true);
  }

  async function handleManualSubmit(event) {
    event.preventDefault();
    setManualErrors({});
    setManualErrorMsg("");

    const errors = {};
    if (!manualOpId) errors.operation_id = "Select an operation.";
    if (!manualUserId) errors.user_id = "Select a signed-up volunteer.";
    if (!manualCheckin) errors.checkin_at = "Check-in time is required.";
    if (!manualCheckout) errors.checkout_at = "Check-out time is required.";
    else if (manualCheckin && new Date(manualCheckout).getTime() <= new Date(manualCheckin).getTime()) {
      errors.checkout_at = "Check-out time must be after check-in time.";
    }

    if (Object.keys(errors).length) {
      setManualErrors(errors);
      return;
    }

    setManualSaving(true);
    try {
      await addManualAttendance(manualOpId, {
        user_id: Number(manualUserId),
        checkin_at: new Date(manualCheckin).toISOString(),
        checkout_at: new Date(manualCheckout).toISOString(),
      });
      setNotice("Manual attendance recorded and confirmed.");
      setManualOpen(false);
      setLoading(true);
      setReloadTick((t) => t + 1);
    } catch (err) {
      if (err?.errors) {
        const mapped = {};
        Object.entries(err.errors).forEach(([k, v]) => {
          mapped[k] = Array.isArray(v) ? v[0] : String(v);
        });
        setManualErrors(mapped);
      }
      setManualErrorMsg(err instanceof Error ? err.message : "Unable to record manual attendance.");
    } finally {
      setManualSaving(false);
    }
  }

  // Fallback operation options from loaded records if user couldn't fetch /api/operations
  const operationFilterOptions = [
    { value: "", label: "All operations" },
    ...(operations.length > 0
      ? operations.map((op) => ({ value: String(op.id), label: op.title }))
      : Array.from(
          new Map(records.map((r) => [String(r.operation_id), r.operation_title])).entries(),
        ).map(([id, title]) => ({ value: id, label: title }))),
  ];

  const manualEligibleOps = operations.filter((op) => op.status !== "cancelled");

  const columns = [
    {
      key: "volunteer_name",
      label: "VOLUNTEER",
      render: (name) => (
        <div className={styles.volunteerCell}>
          <span className={styles.avatar}>{getInitials(name)}</span>
          <strong>{name || "—"}</strong>
        </div>
      ),
    },
    {
      key: "operation_title",
      label: "OPERATION",
      render: (title) => <span className={styles.opTitle}>{title || "—"}</span>,
    },
    {
      key: "checkin_at",
      label: "CHECK-IN",
      render: (val) => <span className={styles.mutedText}>{formatDateTime(val)}</span>,
    },
    {
      key: "checkout_at",
      label: "CHECK-OUT",
      render: (val, row) => (
        <span className={styles.mutedText}>
          {val ? formatDateTime(val) : row.status === "absent" ? "—" : "Not checked out"}
        </span>
      ),
    },
    {
      key: "hours",
      label: "HOURS",
      render: (val) => <strong className={styles.hoursCell}>{formatHours(val)}</strong>,
    },
    {
      key: "source",
      label: "SOURCE",
      render: (val) => (
        <Badge variant={val === "manual" ? "primary" : "neutral"}>
          {val === "manual" ? "Manual" : "App"}
        </Badge>
      ),
    },
    {
      key: "status",
      label: "STATUS",
      render: (val) => <Badge variant={statusVariant(val)}>{statusLabel(val)}</Badge>,
    },
    {
      key: "actions",
      label: "ACTIONS",
      render: (_, row) =>
        row.status === "pending" ? (
          <div className={styles.rowActions}>
            <Button
              size="small"
              variant="success"
              disabled={reviewingId === row.id}
              onClick={() => handleReviewRow(row, "confirm")}
            >
              {reviewingId === row.id ? "…" : "Confirm"}
            </Button>
            <Button
              size="small"
              variant="danger"
              disabled={reviewingId === row.id}
              onClick={() => handleReviewRow(row, "reject")}
            >
              Reject
            </Button>
          </div>
        ) : (
          <span className={styles.mutedText}>Reviewed</span>
        ),
    },
  ];

  const startItem = meta.total === 0 ? 0 : (meta.page - 1) * meta.per_page + 1;
  const endItem = Math.min(meta.total, meta.page * meta.per_page);
  const pageNumbers = Array.from({ length: Math.max(1, meta.last_page) }, (_, i) => i + 1);

  return (
    <div className={styles.page}>
      <div className={styles.headerRow}>
        <div>
          <h1>Attendance &amp; check-in</h1>
          <p>Review volunteer check-ins, confirm duty hours, record manual attendance, and manage operation duty codes.</p>
        </div>
        <Button
          leadingIcon={<Icon name="plus" className={styles.btnIcon} />}
          onClick={openManualModal}
          disabled={manualEligibleOps.length === 0}
        >
          Manual confirmation
        </Button>
      </div>

      {notice && (
        <div className={styles.notice} role="status">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice("")} aria-label="Dismiss notice">×</button>
        </div>
      )}

      {error && (
        <div className={styles.errorBanner} role="alert">
          {error}
        </div>
      )}

      <div className={styles.summaryGrid}>
        <Card>
          <div className={styles.summaryRow}>
            <span className={`${styles.summaryIcon} ${styles.green}`}><Icon name="check" /></span>
            <div>
              <span className={styles.summaryLabel}>Confirmed</span>
              <strong className={styles.summaryValue}>{counts.confirmed}</strong>
              <small className={styles.summaryNote}>Counted toward volunteer hours</small>
            </div>
          </div>
        </Card>
        <Card>
          <div className={styles.summaryRow}>
            <span className={`${styles.summaryIcon} ${styles.orange}`}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
              </svg>
            </span>
            <div>
              <span className={styles.summaryLabel}>Awaiting review</span>
              <strong className={styles.summaryValue}>{counts.pending}</strong>
              <small className={styles.summaryNote}>Pending admin confirmation</small>
            </div>
          </div>
        </Card>
        <Card>
          <div className={styles.summaryRow}>
            <span className={`${styles.summaryIcon} ${styles.blue}`}><Icon name="attendance" /></span>
            <div>
              <span className={styles.summaryLabel}>Records</span>
              <strong className={styles.summaryValue}>{counts.total}</strong>
              <small className={styles.summaryNote}>Across selected scope</small>
            </div>
          </div>
        </Card>
      </div>

      {/* Check-in Code Panel */}
      {operations.length > 0 && (
        <section className={styles.codePanel} aria-label="Operation check-in code">
          <div className={styles.codePanelLeft}>
            <span className={styles.codeEyebrow}>OPERATION DUTY CHECK-IN CODE</span>
            <h2>{selectedCodeOp?.title || "Select an operation"}</h2>
            <p>
              Share this 6-digit code onsite when the operation starts. Volunteers enter it in the mobile app to check in — no GPS required.
            </p>
            <div className={styles.codeOpPicker}>
              <Select
                aria-label="Select operation for check-in code"
                options={operations.map((op) => ({
                  value: String(op.id),
                  label: `${op.title} (${statusLabel(op.display_status || op.status)})`,
                }))}
                value={codeOpId}
                onChange={(event) => {
                  setCodeOpId(event.target.value);
                  setCopiedCode(false);
                }}
              />
            </div>
          </div>

          <div className={styles.codePanelRight}>
            {selectedCodeOp?.checkin_code ? (
              <>
                <div className={styles.codeDisplay} aria-live="polite">
                  {formatCode(selectedCodeOp.checkin_code)}
                </div>
                <div className={styles.codeActions}>
                  <Button size="small" variant="secondary" onClick={handleCopyCode}>
                    {copiedCode ? "Copied!" : "Copy code"}
                  </Button>
                  {canManageOps && selectedCodeOp.status === "scheduled" && (
                    <Button
                      size="small"
                      variant="primary"
                      onClick={() => {
                        setRegenError("");
                        setRegenOpen(true);
                      }}
                    >
                      Regenerate code
                    </Button>
                  )}
                </div>
                {selectedCodeOp.status !== "scheduled" && (
                  <small className={styles.codeHint}>
                    Check-in closed ({statusLabel(selectedCodeOp.display_status || selectedCodeOp.status)}).
                  </small>
                )}
              </>
            ) : (
              <p className={styles.codeRestricted}>
                Check-in codes are visible to admins with <code>operation_management</code> permission.
              </p>
            )}
          </div>
        </section>
      )}

      {/* Attendance Table */}
      <Card>
        <div className={styles.toolbar}>
          <div className={styles.tabs} role="tablist" aria-label="Filter attendance by status">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.value || "all"}
                type="button"
                role="tab"
                aria-selected={statusFilter === tab.value}
                className={`${styles.tab} ${statusFilter === tab.value ? styles.tabActive : ""}`.trim()}
                onClick={() => {
                  setStatusFilter(tab.value);
                  setPage(1);
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className={styles.filters}>
            <Select
              aria-label="Filter attendance by operation"
              options={operationFilterOptions}
              value={operationFilter}
              onChange={(event) => {
                setOperationFilter(event.target.value);
                if (event.target.value) setCodeOpId(event.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>

        <Table
          columns={columns}
          rows={records}
          emptyMessage={
            loading
              ? "Loading attendance records…"
              : "No attendance records match the selected operation and status."
          }
        />

        <div className={styles.pagination}>
          <span className={styles.paginationText}>
            Showing {startItem}–{endItem} of {meta.total} records
          </span>
          <div className={styles.pageButtons}>
            <button
              type="button"
              className={styles.pageBtn}
              disabled={meta.page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </button>
            {pageNumbers.map((num) => (
              <button
                key={num}
                type="button"
                className={`${styles.pageBtn} ${num === meta.page ? styles.pageBtnActive : ""}`.trim()}
                onClick={() => setPage(num)}
                disabled={loading}
              >
                {num}
              </button>
            ))}
            <button
              type="button"
              className={styles.pageBtn}
              disabled={meta.page >= meta.last_page || loading}
              onClick={() => setPage((p) => Math.min(meta.last_page, p + 1))}
            >
              Next
            </button>
          </div>
        </div>
      </Card>

      {/* Regenerate Check-in Code Confirmation Modal */}
      <Modal
        open={regenOpen}
        onClose={() => !regenSaving && setRegenOpen(false)}
        title="Regenerate 6-digit check-in code?"
        subtitle="The previous code will immediately stop working for new volunteer check-ins."
        icon={<Icon name="attendance" />}
      >
        <div className={styles.confirmBody}>
          <div className={styles.confirmSummary}>
            <strong>{selectedCodeOp?.title}</strong>
            <p>Current code: <code>{selectedCodeOp?.checkin_code}</code></p>
            <span>Volunteers already checked in will keep their existing record.</span>
          </div>

          {regenError && <div className={styles.errorBanner} role="alert">{regenError}</div>}

          <div className={styles.modalActions}>
            <Button variant="secondary" disabled={regenSaving} onClick={() => setRegenOpen(false)}>
              Cancel
            </Button>
            <Button disabled={regenSaving} onClick={handleRegenerateCode}>
              {regenSaving ? "Generating…" : "Regenerate code"}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Manual Confirmation Modal */}
      <Modal
        open={manualOpen}
        onClose={() => !manualSaving && setManualOpen(false)}
        title="Manual attendance confirmation"
        subtitle="Record a confirmed attendance entry for a signed-up volunteer who could not check in via the mobile app."
        icon={<Icon name="attendance" />}
        size="wide"
      >
        <form className={styles.modalForm} onSubmit={handleManualSubmit} noValidate>
          {manualErrorMsg && <div className={styles.errorBanner} role="alert">{manualErrorMsg}</div>}

          <div className={styles.twoCol}>
            <div>
              <Select
                label="Operation"
                value={manualOpId}
                options={manualEligibleOps.map((op) => ({
                  value: String(op.id),
                  label: `${op.title} (${statusLabel(op.display_status || op.status)})`,
                }))}
                onChange={(event) => {
                  const nextId = event.target.value;
                  setManualOpId(nextId);
                  const chosen = manualEligibleOps.find((op) => String(op.id) === nextId);
                  if (chosen?.starts_at) setManualCheckin(toDatetimeLocal(chosen.starts_at));
                  if (chosen?.ends_at) setManualCheckout(toDatetimeLocal(chosen.ends_at));
                }}
              />
              {manualErrors.operation_id && (
                <span className={styles.fieldError}>{manualErrors.operation_id}</span>
              )}
            </div>

            <div>
              <Select
                label="Signed-up volunteer"
                value={manualUserId}
                disabled={manualSignupsLoading || manualSignups.length === 0}
                options={
                  manualSignupsLoading
                    ? [{ value: "", label: "Loading signed-up volunteers…" }]
                    : manualSignups.length > 0
                      ? manualSignups.map((s) => ({
                          value: String(s.user_id),
                          label: `${s.name} (${s.email})`,
                        }))
                      : [{ value: "", label: "No active sign-ups for this operation" }]
                }
                onChange={(event) => setManualUserId(event.target.value)}
              />
              {manualErrors.user_id && (
                <span className={styles.fieldError}>{manualErrors.user_id}</span>
              )}
            </div>
          </div>

          <div className={styles.twoCol}>
            <Input
              label="Check-in date & time"
              type="datetime-local"
              value={manualCheckin}
              onChange={(event) => setManualCheckin(event.target.value)}
              error={manualErrors.checkin_at}
            />
            <Input
              label="Check-out date & time"
              type="datetime-local"
              value={manualCheckout}
              onChange={(event) => setManualCheckout(event.target.value)}
              error={manualErrors.checkout_at}
            />
          </div>

          <div className={styles.manualNote}>
            <strong>Saved as confirmed (manual)</strong>
            <p>
              This immediately marks the volunteer&apos;s attendance as confirmed with source{" "}
              <code>manual</code> and credits the calculated hours to their history.
            </p>
          </div>

          <div className={styles.modalActions}>
            <Button variant="secondary" disabled={manualSaving} onClick={() => setManualOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="success"
              disabled={manualSaving || manualSignupsLoading || !manualUserId}
            >
              {manualSaving ? "Saving…" : "Save confirmed attendance"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
