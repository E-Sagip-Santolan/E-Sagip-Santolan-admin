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
import ScanPaperOperationPanel, { toManilaDatetimeLocal } from "@/components/ScanPaperOperationPanel";
import Select from "@/components/Select";
import { OperationCardSkeleton } from "@/components/Skeleton";
import Table from "@/components/Table";
import { useToast } from "@/components/ToastProvider";
import {
  archiveOperation,
  cancelOperation,
  completeOperation,
  createOperation,
  getAttendance,
  getOperation,
  getOperations,
  getSignups,
  getSkills,
  isAbortError,
  removeSignup,
  unarchiveOperation,
  updateOperation,
} from "@/lib/api";
import { can } from "@/lib/auth";
import { getCached, invalidateCache, makeCacheKey, setCached } from "@/lib/cache";
import { formatAvailability, formatDateTime, getInitials } from "@/lib/rbac";
import styles from "./page.module.css";

const DEFAULT_SAFETY_REMINDER =
  "Wear appropriate protective gear, bring drinking water, and follow Barangay Santolan BDRRMC coordinator instructions at all times.";

const STATUS_TABS = [
  { value: "", label: "All (Priority)" },
  { value: "ongoing", label: "Ongoing" },
  { value: "scheduled", label: "Scheduled" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
  { value: "archived", label: "Archived" },
];

function formatCheckinCode(code) {
  const digits = String(code || "").replace(/\s+/g, "");
  if (digits.length === 6) return `${digits.slice(0, 3)} ${digits.slice(3)}`;
  return digits || "—";
}

const AVAILABILITY_OPTIONS = [
  { value: "", label: "All availability" },
  { value: "available", label: "Available" },
  { value: "unavailable", label: "Unavailable" },
  { value: "on_operation", label: "On Operation" },
];

function statusVariant(status) {
  if (status === "ongoing") return "warning";
  if (status === "scheduled") return "primary";
  if (status === "completed") return "success";
  if (status === "cancelled") return "danger";
  return "neutral";
}

function statusLabel(status) {
  if (!status) return "Scheduled";
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function toDatetimeLocal(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function defaultStartEnd() {
  const start = new Date(Date.now() + 24 * 60 * 60 * 1000);
  start.setMinutes(0, 0, 0);
  const end = new Date(start.getTime() + 4 * 60 * 60 * 1000);
  return { starts_at: toDatetimeLocal(start.toISOString()), ends_at: toDatetimeLocal(end.toISOString()) };
}

function formatScheduleRange(startsAt, endsAt) {
  if (!startsAt) return "—";
  const startStr = formatDateTime(startsAt);
  if (!endsAt) return startStr;
  const s = new Date(startsAt);
  const e = new Date(endsAt);
  if (!Number.isNaN(s.getTime()) && !Number.isNaN(e.getTime()) && s.toDateString() === e.toDateString()) {
    const endTime = e.toLocaleTimeString("en-PH", { hour: "numeric", minute: "2-digit" });
    return `${startStr} – ${endTime}`;
  }
  return `${startStr} → ${formatDateTime(endsAt)}`;
}

export default function OperationsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const canCheckAttendance = can("attendance_confirmation", user);
  const [operations, setOperations] = useState([]);
  const [meta, setMeta] = useState({ page: 1, per_page: 10, total: 0, last_page: 1 });
  const [skills, setSkills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [createdCodeBanner, setCreatedCodeBanner] = useState(null); // { title, code }
  const [copiedCodeKey, setCopiedCodeKey] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  // Filters
  const [statusFilter, setStatusFilter] = useState("");
  const [skillFilter, setSkillFilter] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);

  // Create / Edit Modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingOp, setEditingOp] = useState(null);
  const [formLoadingDetail, setFormLoadingDetail] = useState(false);
  const [formState, setFormState] = useState({
    title: "",
    description: "",
    location: "",
    starts_at: "",
    ends_at: "",
    volunteer_slots: "20",
    safety_reminder: DEFAULT_SAFETY_REMINDER,
    skills: [],
  });
  const [formErrors, setFormErrors] = useState({});
  const [formErrorMsg, setFormErrorMsg] = useState("");
  const [formSaving, setFormSaving] = useState(false);

  // Complete / Cancel Confirmation Modal
  const [confirmAction, setConfirmAction] = useState(null); // { type: "complete" | "cancel", operation }
  const [confirmPendingAttendance, setConfirmPendingAttendance] = useState({ loading: false, count: null });
  const [confirmSaving, setConfirmSaving] = useState(false);
  const [confirmError, setConfirmError] = useState("");

  // Sign-up List Modal
  const [signupOp, setSignupOp] = useState(null);
  const [signups, setSignups] = useState([]);
  const [signupsLoading, setSignupsLoading] = useState(false);
  const [signupsError, setSignupsError] = useState("");
  const [signupSkillFilter, setSignupSkillFilter] = useState("");
  const [signupAvailFilter, setSignupAvailFilter] = useState("");
  const [signupAreaFilter, setSignupAreaFilter] = useState("");
  const [removingUserId, setRemovingUserId] = useState(null);

  useEffect(() => {
    let active = true;
    getSkills()
      .then((res) => {
        if (active && Array.isArray(res?.data)) setSkills(res.data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Keep operation sign-up counts fresh when the admin returns to this tab
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    let lastFocusRefresh = 0;
    function handleWindowFocus() {
      const now = Date.now();
      if (now - lastFocusRefresh < 5000) return;
      lastFocusRefresh = now;
      invalidateCache("operations");
      setReloadTick((t) => t + 1);
    }
    window.addEventListener("focus", handleWindowFocus);
    return () => window.removeEventListener("focus", handleWindowFocus);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (search !== debouncedSearch) {
        setLoading(true);
        setDebouncedSearch(search);
        setPage(1);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [search, debouncedSearch]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const isArchivedTab = statusFilter === "archived";
    const queryParams = {
      status: isArchivedTab ? "" : statusFilter,
      archived: isArchivedTab ? "true" : undefined,
      skill: skillFilter,
      search: debouncedSearch,
      page,
      per_page: 10,
    };
    const cacheKey = makeCacheKey("operations", queryParams);
    const cached = getCached(cacheKey);
    if (cached) {
      Promise.resolve().then(() => {
        if (!active) return;
        setOperations(Array.isArray(cached.data) ? cached.data : []);
        if (cached.meta) setMeta(cached.meta);
        setHasLoadedOnce(true);
      });
    }

    getOperations(queryParams, { signal: controller.signal })
      .then((res) => {
        if (!active) return;
        setCached(cacheKey, res);
        setOperations(Array.isArray(res?.data) ? res.data : []);
        if (res?.meta) setMeta(res.meta);
        setHasLoadedOnce(true);
        setError("");
      })
      .catch((err) => {
        if (isAbortError(err)) return;
        if (active) {
          setHasLoadedOnce(true);
          setError(err instanceof Error ? err.message : "Failed to load operations.");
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
  }, [statusFilter, skillFilter, debouncedSearch, page, reloadTick]);

  async function handleCopyCode(key, code) {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(String(code));
      setCopiedCodeKey(key);
      showToast({
        message: `Copied check-in code ${formatCheckinCode(code)}.`,
        variant: "info",
        duration: 2600,
      });
      setTimeout(() => {
        setCopiedCodeKey((current) => (current === key ? "" : current));
      }, 2000);
    } catch {
      setNotice(`Check-in code: ${code}`);
    }
  }

  const hasActiveFilters = Boolean(statusFilter || skillFilter || search.trim());

  function handleClearFilters() {
    setLoading(true);
    setStatusFilter("");
    setSkillFilter("");
    setSearch("");
    setDebouncedSearch("");
    setPage(1);
  }

  function openCreateModal() {
    const defaults = defaultStartEnd();
    setEditingOp(null);
    setFormState({
      title: "",
      description: "",
      location: "",
      starts_at: defaults.starts_at,
      ends_at: defaults.ends_at,
      volunteer_slots: "25",
      safety_reminder: DEFAULT_SAFETY_REMINDER,
      skills: [],
    });
    setFormErrors({});
    setFormErrorMsg("");
    setFormLoadingDetail(false);
    setFormOpen(true);
  }

  async function openEditModal(op) {
    setEditingOp(op);
    setFormErrors({});
    setFormErrorMsg("");
    setFormState({
      title: op.title || "",
      description: op.description || "",
      location: op.location || "",
      starts_at: toDatetimeLocal(op.starts_at),
      ends_at: toDatetimeLocal(op.ends_at),
      volunteer_slots: String(op.volunteer_slots ?? 10),
      safety_reminder: op.safety_reminder || DEFAULT_SAFETY_REMINDER,
      skills: (op.skills || []).map((s) => s.id),
    });
    setFormOpen(true);

    // Fetch full operation details (including safety_reminder) from GET /api/operations/{id}
    setFormLoadingDetail(true);
    try {
      const detail = await getOperation(op.id);
      if (detail?.data) {
        const d = detail.data;
        setEditingOp(d);
        setFormState({
          title: d.title || "",
          description: d.description || "",
          location: d.location || "",
          starts_at: toDatetimeLocal(d.starts_at),
          ends_at: toDatetimeLocal(d.ends_at),
          volunteer_slots: String(d.volunteer_slots ?? 10),
          safety_reminder: d.safety_reminder || DEFAULT_SAFETY_REMINDER,
          skills: (d.skills || []).map((s) => s.id),
        });
      }
    } catch {
      // Keep prefilled list values if detail fetch fails
    } finally {
      setFormLoadingDetail(false);
    }
  }

  function toggleSkill(skillId) {
    setFormState((prev) => {
      const exists = prev.skills.includes(skillId);
      return {
        ...prev,
        skills: exists ? prev.skills.filter((id) => id !== skillId) : [...prev.skills, skillId],
      };
    });
  }

  async function handleFormSubmit(event) {
    event.preventDefault();
    setFormErrors({});
    setFormErrorMsg("");

    const errors = {};
    if (!formState.title.trim()) errors.title = "Operation title is required.";
    if (!formState.location.trim()) errors.location = "Location is required.";
    if (!formState.starts_at) errors.starts_at = "Start date and time is required.";
    if (!formState.ends_at) errors.ends_at = "End date and time is required.";
    else if (formState.starts_at && new Date(formState.ends_at).getTime() <= new Date(formState.starts_at).getTime()) {
      errors.ends_at = "End time must be after start time.";
    }
    const slots = Number(formState.volunteer_slots);
    if (!Number.isInteger(slots) || slots < 1 || slots > 500) {
      errors.volunteer_slots = "Enter a whole number between 1 and 500.";
    } else if (editingOp && slots < (editingOp.signed_up_count || 0)) {
      errors.volunteer_slots = `Cannot be lower than current sign-ups (${editingOp.signed_up_count}).`;
    }
    if (!formState.safety_reminder.trim()) {
      errors.safety_reminder = "Safety reminder is required for volunteer sign-ups.";
    }

    if (Object.keys(errors).length) {
      setFormErrors(errors);
      return;
    }

    const payload = {
      title: formState.title.trim(),
      description: formState.description.trim() || null,
      location: formState.location.trim(),
      starts_at: new Date(formState.starts_at).toISOString(),
      ends_at: new Date(formState.ends_at).toISOString(),
      volunteer_slots: slots,
      safety_reminder: formState.safety_reminder.trim(),
      skills: formState.skills,
    };

    setFormSaving(true);
    try {
      if (editingOp) {
        await updateOperation(editingOp.id, payload);
        const msg = `Updated "${payload.title}".`;
        setNotice(msg);
        showToast({ message: msg, variant: "success" });
      } else {
        const created = await createOperation(payload);
        const createdCode = created?.data?.checkin_code;
        if (createdCode) {
          const codeStr = String(createdCode);
          setCreatedCodeBanner({
            title: created?.data?.title || payload.title,
            code: codeStr,
          });
          setNotice("");
          showToast({
            title: "Operation created",
            message: `Check-in code: ${formatCheckinCode(codeStr)}`,
            variant: "success",
            duration: 7500,
            action: {
              label: "Copy",
              copiedLabel: "Copied!",
              onClick: () => navigator.clipboard.writeText(codeStr),
            },
          });
        } else {
          const msg = `Created "${payload.title}".`;
          setNotice(msg);
          showToast({ message: msg, variant: "success" });
        }
      }
      invalidateCache("operations");
      setFormOpen(false);
      setLoading(true);
      setReloadTick((t) => t + 1);
    } catch (err) {
      if (err?.errors) {
        const mapped = {};
        Object.entries(err.errors).forEach(([key, msgs]) => {
          mapped[key] = Array.isArray(msgs) ? msgs[0] : String(msgs);
        });
        setFormErrors(mapped);
      }
      setFormErrorMsg(err instanceof Error ? err.message : "Unable to save operation.");
    } finally {
      setFormSaving(false);
    }
  }

  async function handleConfirmStatusAction() {
    if (!confirmAction) return;
    setConfirmSaving(true);
    setConfirmError("");
    try {
      let msg = "";
      if (confirmAction.type === "complete") {
        await completeOperation(confirmAction.operation.id);
        msg = `Marked "${confirmAction.operation.title}" as completed.`;
      } else if (confirmAction.type === "cancel") {
        await cancelOperation(confirmAction.operation.id);
        msg = `Cancelled "${confirmAction.operation.title}".`;
      } else if (confirmAction.type === "archive") {
        await archiveOperation(confirmAction.operation.id);
        msg = `Archived "${confirmAction.operation.title}".`;
      } else if (confirmAction.type === "unarchive") {
        await unarchiveOperation(confirmAction.operation.id);
        msg = `Restored "${confirmAction.operation.title}" back to operations.`;
      }
      invalidateCache("operations");
      setNotice(msg);
      showToast({ message: msg, variant: "success" });
      setConfirmAction(null);
      setLoading(true);
      setReloadTick((t) => t + 1);
    } catch (err) {
      setConfirmError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setConfirmSaving(false);
    }
  }

  function syncOperationSignupCount(operationId, liveCount) {
    const safeCount = Math.max(0, Number(liveCount) || 0);
    setOperations((prev) =>
      prev.map((item) => {
        if (String(item.id) !== String(operationId)) return item;
        const slots = Number(item.volunteer_slots) || 0;
        const remaining = Math.max(slots - safeCount, 0);
        return {
          ...item,
          signed_up_count: safeCount,
          remaining_slots: remaining,
          is_full: slots > 0 && remaining === 0,
        };
      }),
    );
    setSignupOp((prev) => {
      if (!prev || String(prev.id) !== String(operationId)) return prev;
      const slots = Number(prev.volunteer_slots) || 0;
      const remaining = Math.max(slots - safeCount, 0);
      return {
        ...prev,
        signed_up_count: safeCount,
        remaining_slots: remaining,
        is_full: slots > 0 && remaining === 0,
      };
    });
  }

  async function loadSignupsForOperation(op) {
    if (!op) return;
    setSignupsError("");
    setSignupsLoading(true);
    try {
      const res = await getSignups(op.id, { per_page: 50 });
      const rows = Array.isArray(res?.data) ? res.data : [];
      const liveTotal = typeof res?.meta?.total === "number" ? res.meta.total : rows.length;
      setSignups(rows);
      syncOperationSignupCount(op.id, liveTotal);
      if (liveTotal !== (op.signed_up_count ?? 0)) {
        invalidateCache("operations");
      }
    } catch (err) {
      setSignupsError(err instanceof Error ? err.message : "Failed to load sign-up list.");
    } finally {
      setSignupsLoading(false);
    }
  }

  async function openSignupsModal(op) {
    setSignupOp(op);
    setSignups([]);
    setSignupSkillFilter("");
    setSignupAvailFilter("");
    setSignupAreaFilter("");
    await loadSignupsForOperation(op);
  }

  async function handleRemoveVolunteer(userId) {
    if (!signupOp) return;
    setRemovingUserId(userId);
    setSignupsError("");
    try {
      await removeSignup(signupOp.id, userId);
      invalidateCache("operations");
      const nextCount = Math.max(0, (signupOp.signed_up_count ?? signups.length) - 1);
      setSignups((prev) => prev.filter((item) => item.user_id !== userId));
      syncOperationSignupCount(signupOp.id, nextCount);
      showToast({ message: "Volunteer removed from operation.", variant: "info" });
      setReloadTick((t) => t + 1);
    } catch (err) {
      setSignupsError(err instanceof Error ? err.message : "Unable to remove volunteer.");
    } finally {
      setRemovingUserId(null);
    }
  }

  const skillOptions = [
    { value: "", label: "All skills" },
    ...skills.map((item) => ({ value: String(item.id), label: item.name })),
  ];

  // Client-side filtering inside the Sign-up List modal (skill, availability, area/search)
  const filteredSignups = signups.filter((row) => {
    if (signupSkillFilter) {
      const matchesSkill = (row.skills || []).some((s) => String(s.id) === String(signupSkillFilter));
      if (!matchesSkill) return false;
    }
    if (signupAvailFilter) {
      if (row.availability !== signupAvailFilter) return false;
    }
    if (signupAreaFilter.trim()) {
      const q = signupAreaFilter.trim().toLowerCase();
      const hay = `${row.name || ""} ${row.email || ""} ${row.contact_number || ""} ${row.address_area || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const hasSignupFilters = Boolean(signupAreaFilter.trim() || signupSkillFilter || signupAvailFilter);

  const signupColumns = [
    {
      key: "name",
      label: "VOLUNTEER",
      wrap: true,
      render: (_, row) => (
        <div className={styles.volunteerCell}>
          <span className={styles.avatar}>{getInitials(row.name)}</span>
          <div className={styles.volunteerDetails}>
            <strong>{row.name}</strong>
            <small>{row.email}</small>
            {row.acknowledged_at && (
              <small className={styles.signupTimestamp}>Joined {formatDateTime(row.acknowledged_at)}</small>
            )}
          </div>
        </div>
      ),
    },
    {
      key: "contact_number",
      label: "CONTACT & AREA",
      wrap: true,
      render: (_, row) => (
        <div className={styles.contactCell}>
          <strong>{row.contact_number || "—"}</strong>
          <small>{row.address_area || "Barangay Santolan"}</small>
        </div>
      ),
    },
    {
      key: "skills",
      label: "SKILLS & STATUS",
      wrap: true,
      render: (list, row) => (
        <div className={styles.signupSkillsCell}>
          {row.availability && <Badge variant="neutral">{formatAvailability(row.availability)}</Badge>}
          {Array.isArray(list) && list.length > 0 && (
            <div className={styles.skillList}>
              {list.slice(0, 2).map((s) => (
                <span key={s.id || s.name} className={styles.skillChip}>{s.name}</span>
              ))}
              {list.length > 2 && <span className={styles.skillChip}>+{list.length - 2}</span>}
            </div>
          )}
        </div>
      ),
    },
    {
      key: "actions",
      label: "ACTION",
      stickyRight: true,
      render: (_, row) => (
        <Button
          size="small"
          variant="danger"
          loading={removingUserId === row.user_id}
          onClick={() => handleRemoveVolunteer(row.user_id)}
        >
          {removingUserId === row.user_id ? "Removing…" : "Remove"}
        </Button>
      ),
    },
  ];

  const ongoingCount = operations.filter((op) => op.display_status === "ongoing").length;
  const scheduledCount = operations.filter((op) => op.display_status === "scheduled").length;
  const totalSignups = operations.reduce((acc, op) => acc + (op.signed_up_count || 0), 0);

  const startItem = meta.total === 0 ? 0 : (meta.page - 1) * meta.per_page + 1;
  const endItem = Math.min(meta.total, meta.page * meta.per_page);
  const pageNumbers = Array.from({ length: Math.max(1, meta.last_page) }, (_, i) => i + 1);

  return (
    <div className={styles.page}>
      <div className={styles.headerRow}>
        <div>
          <h1>Disaster operations</h1>
          <p>Create, edit, monitor sign-ups, and complete or cancel Barangay Santolan response operations.</p>
        </div>
        <div className={styles.headerActions}>
          <Button
            variant="secondary"
            size="small"
            disabled={loading}
            onClick={() => {
              invalidateCache("operations");
              setLoading(true);
              setReloadTick((t) => t + 1);
            }}
          >
            {loading ? "Refreshing…" : "Refresh"}
          </Button>
          <Button
            leadingIcon={<Icon name="plus" className={styles.btnIcon} />}
            onClick={openCreateModal}
          >
            Create operation
          </Button>
        </div>
      </div>

      {createdCodeBanner && (
        <div className={styles.createdCodeBanner} role="status">
          <div className={styles.createdCodeBody}>
            <span className={styles.createdCodeEyebrow}>Operation created · Share check-in code</span>
            <strong>{createdCodeBanner.title}</strong>
            <p>Volunteers can enter this 6-digit code in the mobile app once the operation starts.</p>
          </div>
          <div className={styles.createdCodeRight}>
            <span className={styles.createdCodeValue} aria-label={`Check-in code ${createdCodeBanner.code}`}>
              {formatCheckinCode(createdCodeBanner.code)}
            </span>
            <Button
              size="small"
              onClick={() => handleCopyCode("created-banner", createdCodeBanner.code)}
            >
              {copiedCodeKey === "created-banner" ? "Copied!" : "Copy code"}
            </Button>
            <button
              type="button"
              className={styles.bannerDismiss}
              onClick={() => setCreatedCodeBanner(null)}
              aria-label="Dismiss check-in code banner"
            >
              ×
            </button>
          </div>
        </div>
      )}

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
            <span className={`${styles.summaryIcon} ${styles.blue}`}><Icon name="operations" /></span>
            <div>
              <span className={styles.summaryLabel}>Total operations</span>
              <strong className={styles.summaryValue}>{meta.total}</strong>
              <small className={styles.summaryNote}>Matching current filter</small>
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
              <span className={styles.summaryLabel}>Scheduled &amp; ongoing</span>
              <strong className={styles.summaryValue}>{scheduledCount + ongoingCount}</strong>
              <small className={styles.summaryNote}>{ongoingCount} ongoing automatically</small>
            </div>
          </div>
        </Card>
        <Card>
          <div className={styles.summaryRow}>
            <span className={`${styles.summaryIcon} ${styles.green}`}><Icon name="users" /></span>
            <div>
              <span className={styles.summaryLabel}>Active sign-ups</span>
              <strong className={styles.summaryValue}>{totalSignups}</strong>
              <small className={styles.summaryNote}>Across shown operations</small>
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <div className={styles.toolbar}>
          <div className={styles.tabs} role="tablist" aria-label="Filter operations by status">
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
            <input
              type="search"
              className={styles.filterInput}
              placeholder="Search title or location…"
              aria-label="Search operations"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
              }}
            />
            <Select
              aria-label="Filter by required skill"
              options={skillOptions}
              value={skillFilter}
              onChange={(event) => {
                setLoading(true);
                setSkillFilter(event.target.value);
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

        <LoadingBar active={loading && hasLoadedOnce} label="Updating operations" />

        {loading && !hasLoadedOnce ? (
          <OperationCardSkeleton count={3} />
        ) : operations.length === 0 ? (
          <div className={styles.emptyState}>
            <strong>
              {statusFilter === "archived" ? "No archived operations" : "No operations found"}
            </strong>
            <p>
              {statusFilter === "archived"
                ? "Completed or cancelled operations you archive will appear here and remain available for reports."
                : "Try adjusting your status or search filter, or create a new Barangay Santolan operation."}
            </p>
          </div>
        ) : (
          <div
            className={`${styles.opList} ${loading ? styles.opListLoading : ""}`.trim()}
            aria-busy={loading ? "true" : undefined}
          >
            {operations.map((op) => {
              const displayStatus = op.display_status || op.status;
              const isArchived = Boolean(op.archived_at) || statusFilter === "archived";
              const canManageState =
                !isArchived &&
                op.status === "scheduled" &&
                displayStatus !== "completed" &&
                displayStatus !== "cancelled";
              const canArchive =
                !isArchived && (displayStatus === "completed" || displayStatus === "cancelled");
              const showCardCheckinCode =
                !isArchived &&
                (displayStatus === "scheduled" || displayStatus === "ongoing") &&
                Boolean(op.checkin_code);
              const copyKey = `op-${op.id}`;
              const pct = op.volunteer_slots > 0
                ? Math.min(100, Math.round(((op.signed_up_count || 0) / op.volunteer_slots) * 100))
                : 0;

              return (
                <article key={op.id} className={styles.opCard}>
                  <div className={styles.opTop}>
                    <div className={styles.opTitleGroup}>
                      <div className={styles.opBadges}>
                        <Badge variant={statusVariant(displayStatus)}>{statusLabel(displayStatus)}</Badge>
                        {isArchived && <Badge variant="neutral">Archived</Badge>}
                        {op.is_full && !isArchived && displayStatus !== "completed" && displayStatus !== "cancelled" && (
                          <Badge variant="danger">Full</Badge>
                        )}
                      </div>
                      <h2>{op.title}</h2>
                      {op.description && <p className={styles.opDescription}>{op.description}</p>}
                    </div>

                    <div className={styles.slotBox}>
                      <div className={styles.slotNumbers}>
                        <strong>{op.signed_up_count ?? 0} / {op.volunteer_slots} signed up</strong>
                        <span>
                          {op.remaining_slots === 0
                            ? "Slot limit reached"
                            : `${op.remaining_slots} slots left`}
                        </span>
                      </div>
                      <div className={styles.progressTrack} aria-hidden="true">
                        <div
                          className={`${styles.progressBar} ${op.is_full ? styles.progressBarFull : ""}`.trim()}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className={styles.opMeta}>
                    <span className={styles.metaItem}>
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10Z" />
                        <circle cx="12" cy="11" r="2.2" />
                      </svg>
                      {op.location}
                    </span>
                    <span className={styles.metaItem}>
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <rect x="3" y="5" width="18" height="16" rx="2" />
                        <path d="M16 3v4M8 3v4M3 10h18" />
                      </svg>
                      {formatScheduleRange(op.starts_at, op.ends_at)}
                    </span>
                    {showCardCheckinCode && (
                      <span className={styles.codePill}>
                        <span className={styles.codePillLabel}>Check-in code</span>
                        <strong className={styles.codePillValue}>{formatCheckinCode(op.checkin_code)}</strong>
                        <button
                          type="button"
                          className={styles.codeCopyBtn}
                          onClick={() => handleCopyCode(copyKey, op.checkin_code)}
                        >
                          {copiedCodeKey === copyKey ? "Copied!" : "Copy"}
                        </button>
                      </span>
                    )}
                    {isArchived && op.archived_at && (
                      <span className={styles.metaItem}>
                        Archived {formatDateTime(op.archived_at)}
                      </span>
                    )}
                  </div>

                  <div className={styles.opBottom}>
                    <div className={styles.skillList}>
                      {(op.skills || []).length > 0 ? (
                        op.skills.map((skill) => (
                          <span key={skill.id || skill.name} className={styles.skillChip}>
                            {skill.name}
                          </span>
                        ))
                      ) : (
                        <span className={styles.mutedText}>Open to all approved volunteers</span>
                      )}
                    </div>

                    <div className={styles.opActions}>
                      <Button size="small" variant="secondary" onClick={() => openSignupsModal(op)}>
                        Sign-up list ({op.signed_up_count ?? 0})
                      </Button>
                      {!isArchived && (
                        <Button size="small" variant="secondary" onClick={() => openEditModal(op)}>
                          Edit
                        </Button>
                      )}
                      {canManageState && (
                        <>
                          <Button
                            size="small"
                            variant="success"
                            onClick={() => {
                              setConfirmError("");
                              setConfirmAction({ type: "complete", operation: op });
                              if (canCheckAttendance) {
                                setConfirmPendingAttendance({ loading: true, count: null });
                                getAttendance({ operation_id: op.id, status: "pending" })
                                  .then((res) => {
                                    const pending =
                                      typeof res?.counts?.pending === "number"
                                        ? res.counts.pending
                                        : Array.isArray(res?.data)
                                          ? res.data.length
                                          : 0;
                                    setConfirmPendingAttendance({ loading: false, count: pending });
                                  })
                                  .catch(() => {
                                    setConfirmPendingAttendance({ loading: false, count: null });
                                  });
                              } else {
                                setConfirmPendingAttendance({ loading: false, count: null });
                              }
                            }}
                          >
                            Complete
                          </Button>
                          <Button
                            size="small"
                            variant="danger"
                            onClick={() => {
                              setConfirmError("");
                              setConfirmAction({ type: "cancel", operation: op });
                            }}
                          >
                            Cancel
                          </Button>
                        </>
                      )}
                      {canArchive && (
                        <Button
                          size="small"
                          variant="secondary"
                          onClick={() => {
                            setConfirmError("");
                            setConfirmAction({ type: "archive", operation: op });
                          }}
                        >
                          Archive
                        </Button>
                      )}
                      {isArchived && (
                        <Button
                          size="small"
                          variant="secondary"
                          onClick={() => {
                            setConfirmError("");
                            setConfirmAction({ type: "unarchive", operation: op });
                          }}
                        >
                          Unarchive
                        </Button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <div className={styles.pagination}>
          <span className={styles.paginationText}>
            Showing {startItem}–{endItem} of {meta.total} operations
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

      {/* Create / Edit Operation Modal */}
      <Modal
        open={formOpen}
        onClose={() => !formSaving && setFormOpen(false)}
        title={editingOp ? "Edit operation" : "Create operation"}
        subtitle={
          editingOp
            ? "Update schedule, slots, safety reminder, or required skills. Ongoing shows automatically at start time."
            : "Publish a new Barangay Santolan volunteer operation. Approved volunteers can join right away."
        }
        icon={<Icon name="operations" />}
        size="wide"
      >
        <form className={styles.modalForm} onSubmit={handleFormSubmit} noValidate>
          {formErrorMsg && (
            <div className={styles.errorBanner} role="alert">
              {formErrorMsg}
            </div>
          )}

          {formLoadingDetail && (
            <p className={styles.helperText}>Loading full operation details…</p>
          )}

          {!editingOp && (
            <ScanPaperOperationPanel
              disabled={formSaving}
              onExtracted={(extracted) => {
                setFormState((prev) => {
                  const next = {
                    ...prev,
                    title: extracted.title ?? prev.title,
                    description: extracted.description ?? prev.description,
                    location: extracted.location ?? prev.location,
                    starts_at: extracted.starts_at
                      ? toManilaDatetimeLocal(extracted.starts_at) || prev.starts_at
                      : prev.starts_at,
                    ends_at: extracted.ends_at
                      ? toManilaDatetimeLocal(extracted.ends_at) || prev.ends_at
                      : prev.ends_at,
                    volunteer_slots:
                      extracted.volunteer_slots !== null && extracted.volunteer_slots !== undefined
                        ? String(extracted.volunteer_slots)
                        : prev.volunteer_slots,
                    safety_reminder: extracted.safety_reminder ?? prev.safety_reminder,
                    skills: Array.isArray(extracted.skills)
                      ? extracted.skills.map(Number).filter((id) => Number.isInteger(id))
                      : prev.skills,
                  };
                  const missing = {};
                  if (!String(next.title || "").trim()) missing.title = "Please enter the operation title.";
                  if (!String(next.location || "").trim()) missing.location = "Please enter the location.";
                  if (!next.starts_at) missing.starts_at = "Please verify the start date and time.";
                  if (!next.ends_at) missing.ends_at = "Please verify the end date and time.";
                  if (!next.volunteer_slots) missing.volunteer_slots = "Please verify volunteer slots.";
                  if (!String(next.safety_reminder || "").trim()) {
                    missing.safety_reminder = "Please verify the safety reminder.";
                  }
                  setFormErrors(missing);
                  return next;
                });
              }}
            />
          )}

          <div className={styles.twoCol}>
            <Input
              label="Operation title"
              placeholder="Flood Relief Distribution"
              value={formState.title}
              onChange={(event) => setFormState((prev) => ({ ...prev, title: event.target.value }))}
              error={formErrors.title}
            />
            <Input
              label="Location"
              placeholder="Santolan Covered Court"
              value={formState.location}
              onChange={(event) => setFormState((prev) => ({ ...prev, location: event.target.value }))}
              error={formErrors.location}
            />
          </div>

          <div className={styles.fieldGroup}>
            <label className={styles.fieldLabel} htmlFor="op-description">
              Description (optional)
            </label>
            <textarea
              id="op-description"
              className={styles.textarea}
              rows={2}
              maxLength={2000}
              placeholder="Brief overview of tasks, assembly area, and items to bring…"
              value={formState.description}
              onChange={(event) => setFormState((prev) => ({ ...prev, description: event.target.value }))}
            />
            {formErrors.description && <span className={styles.fieldError}>{formErrors.description}</span>}
          </div>

          <div className={styles.threeCol}>
            <Input
              label="Starts at"
              type="datetime-local"
              value={formState.starts_at}
              onChange={(event) => setFormState((prev) => ({ ...prev, starts_at: event.target.value }))}
              error={formErrors.starts_at}
            />
            <Input
              label="Ends at"
              type="datetime-local"
              value={formState.ends_at}
              onChange={(event) => setFormState((prev) => ({ ...prev, ends_at: event.target.value }))}
              error={formErrors.ends_at}
            />
            <div>
              <Input
                label="Volunteer slots"
                type="number"
                min={editingOp?.signed_up_count || 1}
                max={500}
                value={formState.volunteer_slots}
                onChange={(event) => setFormState((prev) => ({ ...prev, volunteer_slots: event.target.value }))}
                error={formErrors.volunteer_slots}
              />
              {editingOp && (
                <p className={styles.helperText}>
                  Current sign-ups: {editingOp.signed_up_count ?? 0} (minimum allowed)
                </p>
              )}
            </div>
          </div>

          <div className={styles.fieldGroup}>
            <label className={styles.fieldLabel} htmlFor="op-safety">
              Safety reminder (required — volunteers must acknowledge before joining)
            </label>
            <textarea
              id="op-safety"
              className={styles.textarea}
              rows={2}
              maxLength={2000}
              placeholder="Safety gear, assembly rules, and coordinator instructions…"
              value={formState.safety_reminder}
              onChange={(event) => setFormState((prev) => ({ ...prev, safety_reminder: event.target.value }))}
            />
            {formErrors.safety_reminder && (
              <span className={styles.fieldError}>{formErrors.safety_reminder}</span>
            )}
          </div>

          <div className={styles.skillBox}>
            <div className={styles.skillBoxHeader}>
              <h4>Required skills (optional)</h4>
              <span>{formState.skills.length} selected</span>
            </div>
            <div className={styles.skillCheckGrid}>
              {skills.map((skill) => {
                const checked = formState.skills.includes(skill.id);
                return (
                  <label
                    key={skill.id}
                    className={`${styles.skillCheckItem} ${checked ? styles.skillCheckItemChecked : ""}`.trim()}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSkill(skill.id)}
                    />
                    <span>{skill.name}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className={styles.modalActions}>
            <Button variant="secondary" disabled={formSaving} onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={formSaving}>
              {formSaving
                ? "Saving…"
                : editingOp
                  ? "Save changes"
                  : "Create operation"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Complete / Cancel / Archive / Unarchive Confirmation Modal */}
      <Modal
        open={Boolean(confirmAction)}
        onClose={() => !confirmSaving && setConfirmAction(null)}
        title={
          confirmAction?.type === "complete"
            ? "Mark operation as completed?"
            : confirmAction?.type === "cancel"
              ? "Cancel this operation?"
              : confirmAction?.type === "archive"
                ? "Archive this operation?"
                : "Restore archived operation?"
        }
        subtitle={
          confirmAction?.type === "complete"
            ? "Completed operations close volunteer sign-ups and move to operation history."
            : confirmAction?.type === "cancel"
              ? "Cancelling stops new sign-ups and marks this operation as cancelled for volunteers."
              : confirmAction?.type === "archive"
                ? "Archived operations are hidden from active lists, while volunteer hours and attendance reports stay intact."
                : "Unarchiving returns this operation to the regular Completed or Cancelled list."
        }
        icon={<Icon name="operations" />}
      >
        {confirmAction && (
          <div className={styles.confirmBody}>
            <div className={styles.confirmSummary}>
              <strong>{confirmAction.operation.title}</strong>
              <p>
                {confirmAction.operation.location} ·{" "}
                {formatScheduleRange(confirmAction.operation.starts_at, confirmAction.operation.ends_at)}
              </p>
              <span>
                {confirmAction.operation.signed_up_count ?? 0} of {confirmAction.operation.volunteer_slots} slots signed up
              </span>
            </div>

            {confirmAction.type === "complete" && (
              <div
                className={
                  confirmPendingAttendance.count > 0 ? styles.pendingWarnBox : styles.pendingInfoBox
                }
                role="status"
              >
                {confirmPendingAttendance.loading ? (
                  <span>Checking pending attendance records…</span>
                ) : typeof confirmPendingAttendance.count === "number" ? (
                  <>
                    <strong>
                      {confirmPendingAttendance.count > 0
                        ? `${confirmPendingAttendance.count} attendance ${confirmPendingAttendance.count === 1 ? "record is" : "records are"} still pending review`
                        : "0 attendance records pending review"}
                    </strong>
                    <p>
                      Completing this operation also marks any signed-up volunteers with no attendance record as absent.
                    </p>
                  </>
                ) : (
                  <p>
                    Completing this operation marks any signed-up volunteers with no attendance record as absent.
                  </p>
                )}
              </div>
            )}

            {confirmError && (
              <div className={styles.errorBanner} role="alert">
                {confirmError}
              </div>
            )}

            <div className={styles.modalActions}>
              <Button variant="secondary" disabled={confirmSaving} onClick={() => setConfirmAction(null)}>
                {confirmAction.type === "archive" || confirmAction.type === "unarchive" ? "Cancel" : "Keep open"}
              </Button>
              <Button
                variant={
                  confirmAction.type === "complete"
                    ? "success"
                    : confirmAction.type === "cancel"
                      ? "danger"
                      : "primary"
                }
                loading={confirmSaving}
                onClick={handleConfirmStatusAction}
              >
                {confirmSaving
                  ? "Updating…"
                  : confirmAction.type === "complete"
                    ? "Confirm complete"
                    : confirmAction.type === "cancel"
                      ? "Confirm cancel"
                      : confirmAction.type === "archive"
                        ? "Archive operation"
                        : "Unarchive operation"}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Sign-up List Modal */}
      <Modal
        open={Boolean(signupOp)}
        onClose={() => setSignupOp(null)}
        title={signupOp ? `Sign-up list · ${signupOp.title}` : "Sign-up list"}
        subtitle={
          signupOp
            ? `${signupOp.location} · ${signupOp.signed_up_count ?? signups.length} of ${signupOp.volunteer_slots} slots filled`
            : ""
        }
        icon={<Icon name="users" />}
        size="wide"
      >
        {signupOp && (
          <div className={styles.signupModal}>
            <div className={styles.signupSummaryBar}>
              <div className={styles.signupCountMeta}>
                <Badge variant={signupOp.is_full ? "danger" : "primary"}>
                  {signupOp.signed_up_count ?? signups.length} / {signupOp.volunteer_slots} signed up
                </Badge>
                <span className={styles.mutedText}>
                  {signupOp.remaining_slots === 0
                    ? "Slot limit reached"
                    : `${signupOp.remaining_slots ?? Math.max((signupOp.volunteer_slots || 0) - signups.length, 0)} slots left`}
                </span>
              </div>
              <Button
                size="small"
                variant="secondary"
                loading={signupsLoading}
                onClick={() => loadSignupsForOperation(signupOp)}
              >
                {signupsLoading ? "Refreshing…" : "Refresh list"}
              </Button>
            </div>

            <div className={styles.signupFilters}>
              <input
                type="search"
                className={styles.filterInput}
                placeholder="Search name, contact, or area…"
                aria-label="Filter signed-up volunteers by name, contact, or area"
                value={signupAreaFilter}
                onChange={(event) => setSignupAreaFilter(event.target.value)}
              />
              <Select
                aria-label="Filter sign-ups by skill"
                options={skillOptions}
                value={signupSkillFilter}
                onChange={(event) => setSignupSkillFilter(event.target.value)}
              />
              <Select
                aria-label="Filter sign-ups by availability"
                options={AVAILABILITY_OPTIONS}
                value={signupAvailFilter}
                onChange={(event) => setSignupAvailFilter(event.target.value)}
              />
              {hasSignupFilters && (
                <Button
                  size="small"
                  variant="ghost"
                  onClick={() => {
                    setSignupAreaFilter("");
                    setSignupSkillFilter("");
                    setSignupAvailFilter("");
                  }}
                >
                  Clear
                </Button>
              )}
            </div>

            {signupsError && (
              <div className={styles.errorBanner} role="alert">
                {signupsError}
              </div>
            )}

            <Table
              columns={signupColumns}
              rows={filteredSignups}
              loading={signupsLoading && signups.length > 0}
              emptyMessage={
                signupsLoading
                  ? "Loading signed-up volunteers…"
                  : signups.length === 0
                    ? "No volunteers have signed up for this operation yet."
                    : "No signed-up volunteers match the selected filters."
              }
            />

            <div className={styles.modalActions}>
              <Button variant="secondary" onClick={() => setSignupOp(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
