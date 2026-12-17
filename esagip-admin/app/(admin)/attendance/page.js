"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import Badge from "@/components/Badge";
import Button from "@/components/Button";
import Card from "@/components/Card";
import Icon from "@/components/Icon";
import Input from "@/components/Input";
import LoadingBar from "@/components/LoadingBar";
import Modal from "@/components/Modal";
import Select from "@/components/Select";
import { TableSkeleton } from "@/components/Skeleton";
import Table from "@/components/Table";
import { useToast } from "@/components/ToastProvider";
import {
  addManualAttendance,
  adminPersonalCheckin,
  adminPersonalCheckout,
  confirmAttendance,
  getAttendance,
  getMyAdminAttendance,
  getOperations,
  getSignups,
  isAbortError,
  regenerateCheckinCode,
  rejectAttendance,
} from "@/lib/api";
import { can } from "@/lib/auth";
import { getCached, invalidateCache, makeCacheKey, setCached } from "@/lib/cache";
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
  const { showToast } = useToast();
  const canManageOps = can("operation_management", user);
  const canConfirmAttendance = can("attendance_confirmation", user);

  const [attendanceView, setAttendanceView] = useState("volunteers");
  const [records, setRecords] = useState([]);
  const [counts, setCounts] = useState({ confirmed: 0, pending: 0, total: 0 });
  const [meta, setMeta] = useState({ page: 1, per_page: 10, total: 0, last_page: 1 });
  const [operations, setOperations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  // Personal attendance state
  const [personalRecords, setPersonalRecords] = useState([]);
  const [activeShift, setActiveShift] = useState(null);
  const [personalSummary, setPersonalSummary] = useState({ total_shifts: 0, total_hours_rendered: 0 });
  const [personalMeta, setPersonalMeta] = useState({ page: 1, per_page: 10, total: 0, last_page: 1 });
  const [personalPage, setPersonalPage] = useState(1);
  const [personalLoading, setPersonalLoading] = useState(true);
  const [personalSaving, setPersonalSaving] = useState(false);
  const [shiftNote, setShiftNote] = useState("");
  const [myOpRecords, setMyOpRecords] = useState([]);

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

  // Manual Confirmation / Release & Confirm Early Modal state
  const [manualOpen, setManualOpen] = useState(false);
  const [manualContext, setManualContext] = useState(null); // null | { mode: "release", userId, volunteerName, operationId, operationTitle }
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

  // Sync attendance view with URL query (?view=personal|volunteers) and sidebar clicks
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    function syncFromUrl() {
      const params = new URLSearchParams(window.location.search);
      const requested = params.get("view");
      if (!canConfirmAttendance) {
        setAttendanceView("personal");
        return;
      }
      setAttendanceView(requested === "personal" ? "personal" : "volunteers");
    }
    syncFromUrl();
    window.addEventListener("popstate", syncFromUrl);
    window.addEventListener("esagip:attendance-view", syncFromUrl);
    return () => {
      window.removeEventListener("popstate", syncFromUrl);
      window.removeEventListener("esagip:attendance-view", syncFromUrl);
    };
  }, [canConfirmAttendance]);

  function handleViewChange(nextView) {
    if (nextView === "volunteers" && !canConfirmAttendance) return;
    setAttendanceView(nextView);
    setError("");
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("view", nextView);
      window.history.replaceState({}, "", url.toString());
      window.dispatchEvent(new Event("esagip:attendance-view"));
    }
  }

  // Load attendance records (with AbortController cancellation + persistent SWR cache)
  useEffect(() => {
    if (attendanceView !== "volunteers" || !canConfirmAttendance) return undefined;
    let active = true;
    const controller = new AbortController();
    const queryParams = {
      operation_id: operationFilter,
      status: statusFilter,
      page,
    };
    const cacheKey = makeCacheKey("attendance", queryParams);
    const cached = getCached(cacheKey, { allowStale: true });
    if (cached) {
      Promise.resolve().then(() => {
        if (!active) return;
        setRecords(Array.isArray(cached.data) ? cached.data : []);
        if (cached.counts) setCounts(cached.counts);
        if (cached.meta) setMeta(cached.meta);
        setHasLoadedOnce(true);
        setLoading(false);
      });
    }

    getAttendance(queryParams, { signal: controller.signal })
      .then((res) => {
        if (!active) return;
        setCached(cacheKey, res);
        setRecords(Array.isArray(res?.data) ? res.data : []);
        if (res?.counts) setCounts(res.counts);
        if (res?.meta) setMeta(res.meta);
        setHasLoadedOnce(true);
        setError("");
      })
      .catch((err) => {
        if (isAbortError(err)) return;
        if (active) {
          setHasLoadedOnce(true);
          if (!cached) {
            setError(err instanceof Error ? err.message : "Failed to load attendance records.");
          }
        }
      })
      .finally(() => {
        if (active && !controller.signal.aborted) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [attendanceView, canConfirmAttendance, operationFilter, statusFilter, page, reloadTick]);

  // Load admin's personal duty attendance + personal operation attendance
  useEffect(() => {
    if (attendanceView !== "personal") return undefined;
    let active = true;
    const controller = new AbortController();
    const cacheKey = makeCacheKey("admin-personal-attendance", { page: personalPage });
    const cached = getCached(cacheKey, { allowStale: true });
    if (cached) {
      Promise.resolve().then(() => {
        if (!active) return;
        setPersonalRecords(Array.isArray(cached.data) ? cached.data : []);
        setActiveShift(cached.active_shift || null);
        if (cached.summary) setPersonalSummary(cached.summary);
        if (cached.meta) setPersonalMeta(cached.meta);
        setPersonalLoading(false);
      });
    } else {
      Promise.resolve().then(() => {
        if (active) setPersonalLoading(true);
      });
    }

    getMyAdminAttendance({ page: personalPage }, { signal: controller.signal })
      .then((res) => {
        if (!active) return;
        setCached(cacheKey, res);
        setPersonalRecords(Array.isArray(res?.data) ? res.data : []);
        setActiveShift(res?.active_shift || null);
        if (res?.summary) setPersonalSummary(res.summary);
        if (res?.meta) setPersonalMeta(res.meta);
        setError("");
      })
      .catch((err) => {
        if (isAbortError(err)) return;
        if (active && !cached) {
          setError(err instanceof Error ? err.message : "Failed to load personal attendance.");
        }
      })
      .finally(() => {
        if (active && !controller.signal.aborted) {
          setPersonalLoading(false);
        }
      });

    if (canConfirmAttendance) {
      getAttendance({ mine: 1, page: 1 }, { signal: controller.signal })
        .then((res) => {
          if (active) {
            setMyOpRecords(Array.isArray(res?.data) ? res.data : []);
          }
        })
        .catch(() => {});
    }

    return () => {
      active = false;
      controller.abort();
    };
  }, [attendanceView, canConfirmAttendance, personalPage, reloadTick]);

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
        setManualUserId((prev) => {
          if (prev && list.some((s) => String(s.user_id) === String(prev))) {
            return prev;
          }
          if (manualContext?.mode === "release" && String(manualContext.operationId) === String(manualOpId)) {
            return String(manualContext.userId);
          }
          return list[0] ? String(list[0].user_id) : "";
        });
      })
      .catch((err) => {
        if (active) {
          setManualSignups([]);
          if (!(manualContext?.mode === "release" && String(manualContext.operationId) === String(manualOpId))) {
            setManualUserId("");
            setManualErrorMsg(err instanceof Error ? err.message : "Unable to load signed-up volunteers.");
          }
        }
      })
      .finally(() => {
        if (active) setManualSignupsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [manualOpen, manualOpId, manualContext]);

  const selectedCodeOp =
    operations.find((op) => String(op.id) === String(codeOpId)) || operations[0] || null;

  async function handleCopyCode() {
    if (!selectedCodeOp?.checkin_code) return;
    try {
      await navigator.clipboard.writeText(String(selectedCodeOp.checkin_code));
      setCopiedCode(true);
      showToast({
        message: `Copied check-in code ${formatCode(selectedCodeOp.checkin_code)}.`,
        variant: "info",
        duration: 2600,
      });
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
      const msg = `Generated new check-in code for "${selectedCodeOp.title}".`;
      invalidateCache("operations");
      setNotice(msg);
      showToast({
        title: "New check-in code ready",
        message: nextCode ? `Code: ${formatCode(nextCode)}` : msg,
        variant: "success",
        action: nextCode
          ? {
              label: "Copy",
              copiedLabel: "Copied!",
              onClick: () => navigator.clipboard.writeText(String(nextCode)),
            }
          : null,
      });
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
      let msg = "";
      if (action === "confirm") {
        await confirmAttendance(record.id);
        msg = `Confirmed attendance for ${record.volunteer_name}.`;
      } else {
        await rejectAttendance(record.id);
        msg = `Rejected attendance for ${record.volunteer_name}.`;
      }
      invalidateCache("attendance");
      setNotice(msg);
      showToast({ message: msg, variant: action === "confirm" ? "success" : "info" });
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

    setManualContext(null);
    setManualOpId(defaultOp ? String(defaultOp.id) : "");
    setManualUserId("");
    setManualCheckin(defaultIn);
    setManualCheckout(defaultOut);
    setManualErrors({});
    setManualErrorMsg("");
    setManualOpen(true);
  }

  function openReleaseEarlyModal(row) {
    const checkinMs = row.checkin_at ? new Date(row.checkin_at).getTime() : Date.now() - 60 * 60 * 1000;
    const checkoutMs = Math.max(Date.now(), Number.isNaN(checkinMs) ? Date.now() : checkinMs + 60 * 1000);

    setManualContext({
      mode: "release",
      userId: String(row.user_id),
      volunteerName: row.volunteer_name || `Volunteer #${row.user_id}`,
      operationId: String(row.operation_id),
      operationTitle: row.operation_title || `Operation #${row.operation_id}`,
    });
    setManualOpId(String(row.operation_id));
    setManualUserId(String(row.user_id));
    setManualCheckin(toDatetimeLocal(row.checkin_at || new Date(checkinMs).toISOString()));
    setManualCheckout(toDatetimeLocal(new Date(checkoutMs).toISOString()));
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
      const msg =
        manualContext?.mode === "release"
          ? `Released early and confirmed attendance for ${manualContext.volunteerName}.`
          : "Manual attendance recorded and confirmed.";
      invalidateCache("attendance");
      setNotice(msg);
      showToast({ message: msg, variant: "success" });
      setManualOpen(false);
      setManualContext(null);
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

  const manualOperationOptions = (() => {
    const base = manualEligibleOps.map((op) => ({
      value: String(op.id),
      label: `${op.title} (${statusLabel(op.display_status || op.status)})`,
    }));
    if (
      manualContext?.mode === "release" &&
      manualContext.operationId &&
      !base.some((o) => o.value === String(manualContext.operationId))
    ) {
      base.unshift({
        value: String(manualContext.operationId),
        label: manualContext.operationTitle,
      });
    }
    return base;
  })();

  const manualVolunteerOptions = (() => {
    if (manualSignups.length > 0) {
      const opts = manualSignups.map((s) => ({
        value: String(s.user_id),
        label: `${s.name} (${s.email})`,
      }));
      if (
        manualContext?.mode === "release" &&
        manualContext.userId &&
        !opts.some((o) => o.value === String(manualContext.userId))
      ) {
        opts.unshift({
          value: String(manualContext.userId),
          label: manualContext.volunteerName,
        });
      }
      return opts;
    }
    if (manualContext?.mode === "release" && manualContext.userId) {
      return [
        {
          value: String(manualContext.userId),
          label: manualContext.volunteerName,
        },
      ];
    }
    if (manualSignupsLoading) {
      return [{ value: "", label: "Loading signed-up volunteers…" }];
    }
    return [{ value: "", label: "No active sign-ups for this operation" }];
  })();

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
      wrap: true,
      render: (val, row) => (
        <div className={styles.timeCell}>
          <span className={styles.mutedText}>
            {formatDateTime(row.recorded_offline && row.client_recorded_at ? row.client_recorded_at : val)}
          </span>
          {row.recorded_offline && (
            <small className={styles.offlineMeta}>
              Device time · Synced {formatDateTime(row.synced_at || val)}
            </small>
          )}
        </div>
      ),
    },
    {
      key: "checkout_at",
      label: "CHECK-OUT",
      wrap: true,
      render: (val, row) => {
        const displayOut = row.recorded_offline && row.client_checkout_at ? row.client_checkout_at : val;
        if (displayOut) {
          return (
            <div className={styles.timeCell}>
              <span className={styles.mutedText}>{formatDateTime(displayOut)}</span>
              {row.recorded_offline && row.client_checkout_at && (
                <small className={styles.offlineMeta}>Device check-out</small>
              )}
            </div>
          );
        }
        return (
          <span className={styles.mutedText}>
            {row.status === "absent" ? "—" : "Not checked out"}
          </span>
        );
      },
    },
    {
      key: "hours",
      label: "HOURS",
      render: (val) => <strong className={styles.hoursCell}>{formatHours(val)}</strong>,
    },
    {
      key: "source",
      label: "SOURCE",
      render: (val, row) => (
        <div className={styles.sourceCell}>
          <Badge variant={val === "manual" ? "primary" : "neutral"}>
            {val === "manual" ? "Manual" : "App"}
          </Badge>
          {row.recorded_offline && <Badge variant="warning">Offline</Badge>}
        </div>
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
      stickyRight: true,
      render: (_, row) => {
        if (row.status !== "pending") {
          return <span className={styles.mutedText}>Reviewed</span>;
        }
        const awaitingCheckout = Boolean(row.checkin_at) && !row.checkout_at;
        return (
          <div className={styles.rowActions}>
            {awaitingCheckout ? (
              <Button
                size="small"
                variant="primary"
                disabled={reviewingId === row.id}
                onClick={() => openReleaseEarlyModal(row)}
              >
                Release &amp; Confirm Early
              </Button>
            ) : (
              <Button
                size="small"
                variant="success"
                loading={reviewingId === row.id}
                onClick={() => handleReviewRow(row, "confirm")}
              >
                {reviewingId === row.id ? "Saving…" : "Confirm"}
              </Button>
            )}
            <Button
              size="small"
              variant="danger"
              disabled={reviewingId === row.id}
              onClick={() => handleReviewRow(row, "reject")}
            >
              Reject
            </Button>
          </div>
        );
      },
    },
  ];

  const hasActiveFilters = Boolean(statusFilter || operationFilter);

  function handleClearFilters() {
    setLoading(true);
    setStatusFilter("");
    setOperationFilter("");
    setPage(1);
  }

  async function handlePersonalClockToggle() {
    setPersonalSaving(true);
    setError("");
    setNotice("");
    try {
      const payload = shiftNote.trim() ? { notes: shiftNote.trim() } : {};
      if (activeShift) {
        await adminPersonalCheckout(payload);
        setNotice("Checked out of your personal duty shift.");
        showToast({ message: "Checked out successfully.", variant: "success" });
      } else {
        await adminPersonalCheckin(payload);
        setNotice("Checked in for your personal duty shift.");
        showToast({ message: "Checked in successfully.", variant: "success" });
      }
      setShiftNote("");
      invalidateCache("admin-personal-attendance");
      setReloadTick((t) => t + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update personal attendance.");
    } finally {
      setPersonalSaving(false);
    }
  }

  const personalColumns = [
    {
      key: "checked_in_at",
      label: "CHECK-IN",
      wrap: true,
      render: (val) => <span className={styles.mutedText}>{formatDateTime(val)}</span>,
    },
    {
      key: "checked_out_at",
      label: "CHECK-OUT",
      wrap: true,
      render: (val) => (
        <span className={styles.mutedText}>{val ? formatDateTime(val) : "Active shift"}</span>
      ),
    },
    {
      key: "hours_rendered",
      label: "HOURS RENDERED",
      render: (val) => <strong className={styles.hoursCell}>{formatHours(val)}</strong>,
    },
    {
      key: "notes",
      label: "NOTES",
      wrap: true,
      render: (val) => <span className={styles.mutedText}>{val || "—"}</span>,
    },
    {
      key: "status",
      label: "STATUS",
      render: (val) => (
        <Badge variant={val === "completed" ? "success" : "warning"}>
          {val === "completed" ? "Completed" : "Active"}
        </Badge>
      ),
    },
  ];

  const myOpColumns = columns.filter((col) => col.key !== "actions" && col.key !== "volunteer_name");

  const startItem = meta.total === 0 ? 0 : (meta.page - 1) * meta.per_page + 1;
  const endItem = Math.min(meta.total, meta.page * meta.per_page);
  const pageNumbers = Array.from({ length: Math.max(1, meta.last_page) }, (_, i) => i + 1);
  const viewOptions = canConfirmAttendance
    ? [
        { value: "volunteers", label: "Volunteer Attendance" },
        { value: "personal", label: "Personal Attendance" },
      ]
    : [{ value: "personal", label: "Personal Attendance" }];

  return (
    <div className={styles.page}>
      <div className={styles.headerRow}>
        <div>
          <h1>{attendanceView === "personal" ? "Personal attendance" : "Attendance & check-in"}</h1>
          <p>
            {attendanceView === "personal"
              ? "Clock in and out for your admin duty shifts and review your personal attendance log."
              : "Review volunteer check-ins, confirm duty hours, record manual attendance, and manage operation duty codes."}
          </p>
        </div>
        <div className={styles.headerActions}>
          <Select
            aria-label="Select attendance view"
            options={viewOptions}
            value={attendanceView}
            onChange={(event) => handleViewChange(event.target.value)}
          />
          {attendanceView === "volunteers" && canConfirmAttendance && (
            <Button
              leadingIcon={<Icon name="plus" className={styles.btnIcon} />}
              onClick={openManualModal}
              disabled={manualEligibleOps.length === 0}
            >
              Manual confirmation
            </Button>
          )}
        </div>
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

      {attendanceView === "personal" ? (
        <>
          <div className={styles.summaryGrid}>
            <Card>
              <div className={styles.summaryRow}>
                <span className={`${styles.summaryIcon} ${activeShift ? styles.green : styles.blue}`}>
                  <Icon name="attendance" />
                </span>
                <div>
                  <span className={styles.summaryLabel}>Current status</span>
                  <strong className={styles.summaryValue}>{activeShift ? "Clocked In" : "Off Duty"}</strong>
                  <small className={styles.summaryNote}>
                    {activeShift ? `Since ${formatDateTime(activeShift.checked_in_at)}` : "Ready to start shift"}
                  </small>
                </div>
              </div>
            </Card>
            <Card>
              <div className={styles.summaryRow}>
                <span className={`${styles.summaryIcon} ${styles.blue}`}><Icon name="check" /></span>
                <div>
                  <span className={styles.summaryLabel}>Total shifts</span>
                  <strong className={styles.summaryValue}>{personalSummary.total_shifts}</strong>
                  <small className={styles.summaryNote}>Recorded duty shifts</small>
                </div>
              </div>
            </Card>
            <Card>
              <div className={styles.summaryRow}>
                <span className={`${styles.summaryIcon} ${styles.green}`}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 7v5l3 2" />
                  </svg>
                </span>
                <div>
                  <span className={styles.summaryLabel}>Hours rendered</span>
                  <strong className={styles.summaryValue}>{formatHours(personalSummary.total_hours_rendered)}</strong>
                  <small className={styles.summaryNote}>Completed personal shifts</small>
                </div>
              </div>
            </Card>
          </div>

          <Card>
            <div className={styles.personalPanel}>
              <div>
                <h2 className={styles.sectionHeading}>Admin Duty Check-In / Check-Out</h2>
                <p className={styles.mutedText}>
                  {activeShift
                    ? `Active shift started on ${formatDateTime(activeShift.checked_in_at)}. Clock out when your duty ends.`
                    : "Clock in when starting your barangay or portal duty shift."}
                </p>
              </div>
              <div className={styles.personalControls}>
                <div className={styles.personalNoteInput}>
                  <Input
                    label="Shift note (optional)"
                    placeholder={activeShift ? "Handover or checkout note…" : "e.g. Morning desk duty"}
                    value={shiftNote}
                    onChange={(event) => setShiftNote(event.target.value)}
                    maxLength={500}
                  />
                </div>
                <Button
                  variant={activeShift ? "danger" : "primary"}
                  loading={personalSaving}
                  onClick={handlePersonalClockToggle}
                >
                  {activeShift ? "Clock Out" : "Clock In"}
                </Button>
              </div>
            </div>
          </Card>

          <Card>
            <h2 className={styles.sectionHeading}>My Duty Shift History</h2>
            {personalLoading && personalRecords.length === 0 ? (
              <TableSkeleton rows={4} columns={5} />
            ) : (
              <Table
                columns={personalColumns}
                rows={personalRecords}
                loading={personalLoading}
                emptyMessage="No personal duty shifts recorded yet."
              />
            )}
            {personalMeta.last_page > 1 && (
              <div className={styles.pagination}>
                <span className={styles.paginationText}>
                  Page {personalMeta.page} of {personalMeta.last_page} ({personalMeta.total} shifts)
                </span>
                <div className={styles.pageButtons}>
                  <button
                    type="button"
                    className={styles.pageBtn}
                    disabled={personalMeta.page <= 1 || personalLoading}
                    onClick={() => setPersonalPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    className={styles.pageBtn}
                    disabled={personalMeta.page >= personalMeta.last_page || personalLoading}
                    onClick={() => setPersonalPage((p) => Math.min(personalMeta.last_page, p + 1))}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </Card>

          {canConfirmAttendance && (
            <Card>
              <h2 className={styles.sectionHeading}>My Operation Attendance</h2>
              <Table
                columns={myOpColumns}
                rows={myOpRecords}
                loading={false}
                emptyMessage="No personal operation attendance records."
              />
            </Card>
          )}
        </>
      ) : (
        <>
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
                  if (statusFilter !== tab.value) {
                    setLoading(true);
                    setStatusFilter(tab.value);
                    setPage(1);
                  }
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
                setLoading(true);
                setOperationFilter(event.target.value);
                if (event.target.value) setCodeOpId(event.target.value);
                setPage(1);
              }}
            />
            {hasActiveFilters && (
              <Button size="small" variant="ghost" onClick={handleClearFilters}>
                Clear filters
              </Button>
            )}
          </div>
        </div>

        <LoadingBar active={loading && hasLoadedOnce} label="Updating attendance records" />

        {loading && !hasLoadedOnce ? (
          <TableSkeleton rows={5} columns={7} />
        ) : (
          <Table
            columns={columns}
            rows={records}
            loading={loading}
            emptyMessage="No attendance records match the selected operation and status."
          />
        )}

        <div className={styles.pagination}>
          <span className={styles.paginationText}>
            Showing {startItem}–{endItem} of {meta.total} records
          </span>
          <div className={styles.pageButtons}>
            <button
              type="button"
              className={styles.pageBtn}
              disabled={meta.page <= 1 || loading}
              onClick={() => {
                setLoading(true);
                setPage((p) => Math.max(1, p - 1));
              }}
            >
              Previous
            </button>
            {pageNumbers.map((num) => (
              <button
                key={num}
                type="button"
                className={`${styles.pageBtn} ${num === meta.page ? styles.pageBtnActive : ""}`.trim()}
                onClick={() => {
                  if (num !== meta.page) {
                    setLoading(true);
                    setPage(num);
                  }
                }}
                disabled={loading}
              >
                {num}
              </button>
            ))}
            <button
              type="button"
              className={styles.pageBtn}
              disabled={meta.page >= meta.last_page || loading}
              onClick={() => {
                setLoading(true);
                setPage((p) => Math.min(meta.last_page, p + 1));
              }}
            >
              Next
            </button>
          </div>
        </div>
      </Card>
        </>
      )}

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
            <Button loading={regenSaving} onClick={handleRegenerateCode}>
              {regenSaving ? "Generating…" : "Regenerate code"}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Manual Confirmation / Release & Confirm Early Modal */}
      <Modal
        open={manualOpen}
        onClose={() => {
          if (!manualSaving) {
            setManualOpen(false);
            setManualContext(null);
          }
        }}
        title={
          manualContext?.mode === "release"
            ? "Release & confirm volunteer early"
            : "Manual attendance confirmation"
        }
        subtitle={
          manualContext?.mode === "release"
            ? "Check out this volunteer now and confirm their duty hours in one step. Their mobile app will show Cleared & Confirmed."
            : "Record a confirmed attendance entry for a signed-up volunteer who could not check in via the mobile app."
        }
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
                disabled={manualContext?.mode === "release"}
                options={manualOperationOptions}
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
                disabled={
                  manualContext?.mode === "release" ||
                  (manualSignupsLoading && manualVolunteerOptions.length === 0) ||
                  (manualSignups.length === 0 && !manualContext)
                }
                options={manualVolunteerOptions}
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
            <strong>
              {manualContext?.mode === "release"
                ? "Immediate early release & confirmation"
                : "Saved as confirmed (manual)"}
            </strong>
            <p>
              {manualContext?.mode === "release"
                ? "This records the volunteer's check-out time, marks their attendance as confirmed, and credits their worked hours immediately."
                : (
                  <>
                    This immediately marks the volunteer&apos;s attendance as confirmed with source{" "}
                    <code>manual</code> and credits the calculated hours to their history.
                  </>
                )}
            </p>
          </div>

          <div className={styles.modalActions}>
            <Button
              variant="secondary"
              disabled={manualSaving}
              onClick={() => {
                setManualOpen(false);
                setManualContext(null);
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="success"
              loading={manualSaving}
              disabled={(!manualContext && manualSignupsLoading) || !manualUserId}
            >
              {manualSaving
                ? "Saving…"
                : manualContext?.mode === "release"
                  ? "Release & confirm attendance"
                  : "Save confirmed attendance"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
