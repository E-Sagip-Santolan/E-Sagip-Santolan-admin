"use client";

import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import Badge from "@/components/Badge";
import Button from "@/components/Button";
import Card from "@/components/Card";
import Icon from "@/components/Icon";
import Input from "@/components/Input";
import LoadingBar from "@/components/LoadingBar";
import NoAccess from "@/components/NoAccess";
import Select from "@/components/Select";
import { TableSkeleton } from "@/components/Skeleton";
import Table from "@/components/Table";
import { useToast } from "@/components/ToastProvider";
import { downloadActivityLogsCsv, getActivityLogs, isAbortError } from "@/lib/api";
import { can } from "@/lib/auth";
import { getCached, makeCacheKey, setCached } from "@/lib/cache";
import { formatDateTime } from "@/lib/rbac";
import styles from "./page.module.css";

const MODULE_OPTIONS = [
  { value: "", label: "All modules" },
  { value: "Auth", label: "Auth" },
  { value: "Volunteers", label: "Volunteers" },
  { value: "Operations", label: "Operations" },
  { value: "Attendance", label: "Attendance" },
  { value: "Community", label: "Community" },
  { value: "Reports", label: "Reports" },
  { value: "Admins", label: "Admins" },
];

function getModuleVariant(mod) {
  const key = String(mod || "").toLowerCase();
  if (key === "community") return "danger";
  if (key === "operations" || key === "attendance") return "primary";
  if (key === "volunteers") return "success";
  if (key === "reports" || key === "admins") return "warning";
  return "neutral";
}

function formatModuleLabel(mod) {
  const raw = String(mod || "").trim();
  if (!raw) return "General";
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

function formatActionLabel(action) {
  return String(action || "—").replace(/_/g, " ");
}

export default function ActivityLogsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const hasAccess = can("activity_logs", user);

  const [logs, setLogs] = useState([]);
  const [meta, setMeta] = useState({ page: 1, per_page: 20, total: 0, last_page: 1 });
  const [loading, setLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [exporting, setExporting] = useState(false);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [moduleFilter, setModuleFilter] = useState("");
  const [yearFilter, setYearFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);

  const yearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear();
    const years = [currentYear, currentYear - 1, currentYear - 2].filter((y) => y >= 2024);
    return [
      { value: "", label: "All years" },
      ...years.map((y) => ({ value: String(y), label: String(y) })),
    ];
  }, []);

  useEffect(() => {
    const trimmed = search.trim();
    const timer = window.setTimeout(() => {
      if (trimmed !== debouncedSearch) {
        setLoading(true);
        setDebouncedSearch(trimmed);
        setPage(1);
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search, debouncedSearch]);

  useEffect(() => {
    if (!hasAccess) return undefined;
    let active = true;
    const controller = new AbortController();
    const queryParams = {
      module: moduleFilter,
      search: debouncedSearch,
      date_from: dateFrom,
      date_to: dateTo,
      year: yearFilter,
      page,
    };
    const cacheKey = makeCacheKey("activity-logs", queryParams);
    const cached = getCached(cacheKey);
    if (cached) {
      Promise.resolve().then(() => {
        if (!active) return;
        setLogs(cached.data || []);
        if (cached.meta) setMeta(cached.meta);
        setHasLoadedOnce(true);
      });
    }

    (async () => {
      try {
        const response = await getActivityLogs(queryParams, { signal: controller.signal });
        if (active) {
          setCached(cacheKey, response);
          setLogs(response?.data || []);
          setMeta(response?.meta || { page, per_page: 20, total: 0, last_page: 1 });
          setHasLoadedOnce(true);
          setError("");
        }
      } catch (err) {
        if (isAbortError(err)) return;
        if (active) {
          setHasLoadedOnce(true);
          setError(err?.message || "Unable to load activity logs.");
        }
      } finally {
        if (active && !controller.signal.aborted) {
          setLoading(false);
        }
      }
    })();
    return () => {
      active = false;
      controller.abort();
    };
  }, [hasAccess, moduleFilter, debouncedSearch, dateFrom, dateTo, yearFilter, page]);

  if (!hasAccess) {
    return (
      <NoAccess
        title="Activity logs restricted"
        description="Your account does not have the activity_logs permission required to inspect the administrative audit trail."
      />
    );
  }

  const hasActiveFilters = Boolean(search || moduleFilter || yearFilter || dateFrom || dateTo);

  function handleResetFilters() {
    setSearch("");
    setDebouncedSearch("");
    setModuleFilter("");
    setYearFilter("");
    setDateFrom("");
    setDateTo("");
    setPage(1);
    setLoading(true);
  }

  async function handleExportCsv() {
    setExporting(true);
    setFeedback(null);
    try {
      const { filename } = await downloadActivityLogsCsv({
        module: moduleFilter,
        search: debouncedSearch,
        date_from: dateFrom,
        date_to: dateTo,
        year: yearFilter,
      });
      setFeedback({ type: "success", text: `Downloaded ${filename}.` });
      showToast({ message: `Exported ${filename}.`, variant: "success" });
    } catch (err) {
      const msg = err?.message || "Failed to export activity logs CSV.";
      setFeedback({ type: "error", text: msg });
      showToast({ message: msg, variant: "error" });
    } finally {
      setExporting(false);
    }
  }

  const columns = [
    {
      key: "user_name",
      label: "User",
      render: (value) => <strong className={styles.userName}>{value || "System"}</strong>,
    },
    {
      key: "action",
      label: "Action",
      render: (value, row) => (
        <div className={styles.actionCell}>
          <span className={styles.actionCode}>{formatActionLabel(value)}</span>
          {row.details && <small className={styles.actionDetails}>{row.details}</small>}
        </div>
      ),
    },
    {
      key: "module",
      label: "Module",
      render: (value) => <Badge variant={getModuleVariant(value)}>{formatModuleLabel(value)}</Badge>,
    },
    {
      key: "ip_address",
      label: "IP address",
      render: (value) => <code className={styles.ipCode}>{value || "—"}</code>,
    },
    {
      key: "created_at",
      label: "Time",
      render: (value) => <span className={styles.timeText}>{formatDateTime(value)}</span>,
    },
  ];

  const startIdx = meta.total === 0 ? 0 : (meta.page - 1) * meta.per_page + 1;
  const endIdx = Math.min(meta.total, meta.page * meta.per_page);

  return (
    <div className={styles.page}>
      <div className={styles.headerRow}>
        <div>
          <h1>Activity logs</h1>
          <p>Read-only audit trail of administrative approvals, operations, attendance, reports, and community actions.</p>
        </div>
        <Button
          leadingIcon={<Icon name="download" className={styles.btnIcon} />}
          onClick={handleExportCsv}
          loading={exporting}
        >
          {exporting ? "Exporting…" : "Export CSV"}
        </Button>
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
        </div>
      )}

      <Card>
        <div className={styles.filterGrid}>
          <Input
            label="Search action or details"
            type="search"
            placeholder="e.g. approved, exported, operation..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Select
            label="Module"
            options={MODULE_OPTIONS}
            value={moduleFilter}
            onChange={(e) => {
              setModuleFilter(e.target.value);
              setPage(1);
              setLoading(true);
            }}
          />
          <Select
            label="Year"
            options={yearOptions}
            value={yearFilter}
            onChange={(e) => {
              setYearFilter(e.target.value);
              setPage(1);
              setLoading(true);
            }}
          />
          <Input
            label="Date from"
            type="date"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setPage(1);
              setLoading(true);
            }}
          />
          <Input
            label="Date to"
            type="date"
            value={dateTo}
            onChange={(e) => {
              setDateTo(e.target.value);
              setPage(1);
              setLoading(true);
            }}
          />
        </div>
        {hasActiveFilters && (
          <div className={styles.filterActions}>
            <Button variant="secondary" size="small" onClick={handleResetFilters}>
              Clear filters
            </Button>
          </div>
        )}
      </Card>

      <Card
        title="Audit trail"
        subtitle={
          meta.total > 0
            ? `Showing ${startIdx}–${endIdx} of ${meta.total} log ${meta.total === 1 ? "entry" : "entries"}`
            : "No matching audit records"
        }
      >
        {loading && logs.length > 0 && (
          <div className={styles.loadingBar} role="status" aria-live="polite">
            <span className={styles.spinner} aria-hidden="true" />
            <span>Updating activity logs…</span>
          </div>
        )}

        <Table
          columns={columns}
          rows={logs}
          loading={loading}
          emptyMessage={
            loading
              ? "Loading activity logs…"
              : "No activity log entries match the current filters."
          }
        />

        <div className={styles.pagination}>
          <span className={styles.pageMeta}>
            Page {meta.page} of {meta.last_page}
          </span>
          <div className={styles.pageButtons}>
            <Button
              variant="secondary"
              size="small"
              disabled={loading || meta.page <= 1}
              onClick={() => {
                setPage((p) => Math.max(1, p - 1));
                setLoading(true);
              }}
            >
              Previous
            </Button>
            <Button
              variant="secondary"
              size="small"
              disabled={loading || meta.page >= meta.last_page}
              onClick={() => {
                setPage((p) => Math.min(meta.last_page, p + 1));
                setLoading(true);
              }}
            >
              Next
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
