"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import Badge from "@/components/Badge";
import Button from "@/components/Button";
import Card from "@/components/Card";
import Icon from "@/components/Icon";
import LoadingBar from "@/components/LoadingBar";
import Modal from "@/components/Modal";
import Select from "@/components/Select";
import { TableSkeleton } from "@/components/Skeleton";
import Table from "@/components/Table";
import { useToast } from "@/components/ToastProvider";
import {
  approveVolunteer,
  archiveVolunteer,
  getSkills,
  getVolunteerIdDocumentUrl,
  getVolunteerSelfieUrl,
  getVolunteers,
  getVolunteersSummary,
  isAbortError,
  reactivateVolunteer,
  rejectVolunteer,
  restoreVolunteer,
} from "@/lib/api";
import { getCached, invalidateCache, makeCacheKey, setCached } from "@/lib/cache";
import {
  calculateAge,
  formatAvailability,
  formatDate,
  formatDateTime,
  getInitials,
} from "@/lib/rbac";
import styles from "./page.module.css";

const STATUS_TABS = [
  { value: "pending", label: "Pending", countKey: "pending" },
  { value: "approved", label: "Approved", countKey: "approved" },
  { value: "rejected", label: "Rejected", countKey: "rejected" },
  { value: "archived", label: "Archived", countKey: null },
  { value: "deleted", label: "Deactivated", countKey: null },
  { value: "", label: "All", countKey: "total" },
];

const AVAILABILITY_OPTIONS = [
  { value: "", label: "All availability" },
  { value: "available", label: "Available" },
  { value: "unavailable", label: "Unavailable" },
  { value: "on_operation", label: "On Operation" },
];

function statusVariant(status) {
  if (status === "approved") return "success";
  if (status === "pending") return "warning";
  if (status === "rejected") return "danger";
  return "neutral";
}

function statusLabel(status) {
  if (!status) return "—";
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function formatArchiveReason(reason) {
  if (!reason) return "Archived";
  if (reason === "inactive_12_months" || reason === "inactivity_12m") return "Inactive 12+ months";
  if (reason === "manual_archive" || reason === "admin_archived") return "Archived by admin";
  return String(reason).replace(/_/g, " ");
}

function getGraceDaysLeft(deletedAt) {
  if (!deletedAt) return null;
  const deletedMs = new Date(deletedAt).getTime();
  if (Number.isNaN(deletedMs)) return null;
  const deadlineMs = deletedMs + 60 * 24 * 60 * 60 * 1000;
  return Math.max(0, Math.ceil((deadlineMs - Date.now()) / (24 * 60 * 60 * 1000)));
}

export default function VolunteersPage() {
  const { setPendingVolunteerCount, refreshPendingCount } = useAuth();
  const { showToast } = useToast();
  const [summary, setSummary] = useState({ total: 0, pending: 0, approved: 0, rejected: 0 });
  const [skills, setSkills] = useState([]);
  const [volunteers, setVolunteers] = useState([]);
  const [meta, setMeta] = useState({ page: 1, per_page: 10, total: 0, last_page: 1 });
  const [loading, setLoading] = useState(true);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Filters & debounced search
  const [tab, setTab] = useState("");
  const [skill, setSkill] = useState("");
  const [availability, setAvailability] = useState("");
  const [addressArea, setAddressArea] = useState("");
  const [debouncedArea, setDebouncedArea] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);

  // Selected volunteer for Review Modal, Detail Drawer, or Lifecycle Confirm Modal
  const [reviewTarget, setReviewTarget] = useState(null);
  const [detailTarget, setDetailTarget] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionLoading, setActionLoading] = useState(""); // "" | "approve" | "reject"
  const [lifecycleModal, setLifecycleModal] = useState(null); // { type: "archive" | "reactivate" | "restore", volunteer }
  const [lifecycleSaving, setLifecycleSaving] = useState(false);
  const [lifecycleError, setLifecycleError] = useState("");

  // Valid ID + live selfie preview state (fetched via /id-document and /selfie)
  const [idDocState, setIdDocState] = useState({ volunteerId: null, url: null, selfieUrl: null, loading: false, error: "" });
  const [lightbox, setLightbox] = useState({ open: false, kind: "id", volunteerName: "", zoom: 1 });

  const [reloadTick, setReloadTick] = useState(0);
  const handledReviewQueryRef = useRef(false);

  // Support deep links from Dashboard: /volunteers?tab=pending or /volunteers?review=<id>
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const requestedTab = params.get("tab");
    const requestedReview = params.get("review");
    if (requestedTab && ["pending", "approved", "rejected", "archived", "deleted"].includes(requestedTab)) {
      Promise.resolve().then(() => setTab(requestedTab));
    } else if (requestedReview) {
      Promise.resolve().then(() => setTab("pending"));
    }
  }, []);

  useEffect(() => {
    if (handledReviewQueryRef.current || typeof window === "undefined" || volunteers.length === 0) {
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const requestedReview = params.get("review");
    if (!requestedReview) return;
    const match = volunteers.find((v) => String(v.id) === String(requestedReview));
    if (match) {
      handledReviewQueryRef.current = true;
      Promise.resolve().then(() => {
        setDetailTarget(null);
        setReviewTarget(match);
        setRejectionReason("");
        setActionError("");
      });
      params.delete("review");
      const nextQs = params.toString();
      window.history.replaceState(null, "", nextQs ? `${window.location.pathname}?${nextQs}` : window.location.pathname);
    }
  }, [volunteers]);

  const isArchivedTab = tab === "archived";
  const isDeletedTab = tab === "deleted";

  // Debounce search and address area inputs by 300ms
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const nextSearch = search.trim();
      const nextArea = addressArea.trim();
      if (nextSearch !== debouncedSearch || nextArea !== debouncedArea) {
        setLoading(true);
        setDebouncedSearch(nextSearch);
        setDebouncedArea(nextArea);
        setPage(1);
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search, addressArea, debouncedSearch, debouncedArea]);

  const activeIdTarget = reviewTarget || detailTarget;
  const activeIdVolunteerId = activeIdTarget?.id ?? null;
  const activeIdHasValidId = activeIdTarget?.has_valid_id;

  useEffect(() => {
    let active = true;
    let createdIdUrl = null;
    let createdSelfieUrl = null;

    if (!activeIdVolunteerId || activeIdHasValidId === false) {
      Promise.resolve().then(() => {
        if (active) {
          setIdDocState({ volunteerId: activeIdVolunteerId, url: null, selfieUrl: null, loading: false, error: "" });
        }
      });
      return () => {
        active = false;
      };
    }

    Promise.resolve().then(() => {
      if (active) {
        setIdDocState({ volunteerId: activeIdVolunteerId, url: null, selfieUrl: null, loading: true, error: "" });
      }
    });

    Promise.all([
      getVolunteerIdDocumentUrl(activeIdVolunteerId),
      getVolunteerSelfieUrl(activeIdVolunteerId).catch(() => null),
    ])
      .then(([url, selfieUrl]) => {
        if (!active) {
          if (url) URL.revokeObjectURL(url);
          if (selfieUrl) URL.revokeObjectURL(selfieUrl);
          return;
        }
        createdIdUrl = url;
        createdSelfieUrl = selfieUrl;
        setIdDocState({ volunteerId: activeIdVolunteerId, url, selfieUrl, loading: false, error: "" });
      })
      .catch((err) => {
        if (active) {
          setIdDocState({
            volunteerId: activeIdVolunteerId,
            url: null,
            selfieUrl: null,
            loading: false,
            error: err instanceof Error ? err.message : "Unable to load valid ID.",
          });
        }
      });

    return () => {
      active = false;
      if (createdIdUrl) URL.revokeObjectURL(createdIdUrl);
      if (createdSelfieUrl) URL.revokeObjectURL(createdSelfieUrl);
    };
  }, [activeIdVolunteerId, activeIdHasValidId]);

  useEffect(() => {
    let active = true;
    Promise.all([getVolunteersSummary(), getSkills()])
      .then(([sumRes, skillsRes]) => {
        if (!active) return;
        if (sumRes?.data) {
          setSummary(sumRes.data);
          if (typeof sumRes.data.pending === "number") {
            setPendingVolunteerCount(sumRes.data.pending);
          }
        }
        if (Array.isArray(skillsRes?.data)) setSkills(skillsRes.data);
      })
      .catch(() => {
        // Handled gracefully by list fetch error banner if API is unreachable
      });
    return () => {
      active = false;
    };
  }, [reloadTick, setPendingVolunteerCount]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const queryParams = {
      skill,
      availability,
      address_area: debouncedArea,
      search: debouncedSearch,
      page,
      per_page: 10,
    };
    if (isArchivedTab) {
      queryParams.archived = "true";
    } else if (isDeletedTab) {
      queryParams.deleted = "true";
    } else if (tab) {
      queryParams.status = tab;
    }

    const cacheKey = makeCacheKey("volunteers", queryParams);
    const cached = getCached(cacheKey);
    if (cached) {
      Promise.resolve().then(() => {
        if (!active) return;
        setVolunteers(Array.isArray(cached.data) ? cached.data : []);
        if (cached.meta) setMeta(cached.meta);
        setHasLoadedOnce(true);
      });
    }

    getVolunteers(queryParams, { signal: controller.signal })
      .then((res) => {
        if (!active) return;
        setCached(cacheKey, res);
        setVolunteers(Array.isArray(res?.data) ? res.data : []);
        if (res?.meta) setMeta(res.meta);
        setHasLoadedOnce(true);
        setError("");
      })
      .catch((err) => {
        if (isAbortError(err)) return;
        if (active) {
          setHasLoadedOnce(true);
          setError(err instanceof Error ? err.message : "Failed to load volunteers.");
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
  }, [tab, isArchivedTab, isDeletedTab, skill, availability, debouncedArea, debouncedSearch, page, reloadTick]);

  useEffect(() => {
    if (!detailTarget) return undefined;
    function onKeyDown(event) {
      if (event.key === "Escape") setDetailTarget(null);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [detailTarget]);

  useEffect(() => {
    if (!lightbox.open) return undefined;
    function onKeyDown(event) {
      if (event.key === "Escape") {
        setLightbox((prev) => ({ ...prev, open: false }));
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [lightbox.open]);

  function openLightbox(kind, volunteerName) {
    setLightbox({ open: true, kind, volunteerName: volunteerName || "Volunteer", zoom: 1 });
  }

  function openReview(volunteer) {
    setDetailTarget(null);
    setReviewTarget(volunteer);
    setRejectionReason("");
    setActionError("");
  }

  async function handleApprove() {
    if (!reviewTarget) return;
    setActionLoading("approve");
    setActionError("");
    try {
      await approveVolunteer(reviewTarget.id);
      const msg = `${reviewTarget.name} has been approved.`;
      invalidateCache("volunteers");
      setNotice(msg);
      showToast({ message: msg, variant: "success" });
      setReviewTarget(null);
      setLoading(true);
      setReloadTick((t) => t + 1);
      refreshPendingCount();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to approve volunteer.");
    } finally {
      setActionLoading("");
    }
  }

  async function handleReject() {
    if (!reviewTarget) return;
    if (rejectionReason.trim().length > 255) {
      setActionError("Rejection reason must be 255 characters or fewer.");
      return;
    }
    setActionLoading("reject");
    setActionError("");
    try {
      await rejectVolunteer(reviewTarget.id, rejectionReason);
      const msg = `${reviewTarget.name} has been rejected.`;
      invalidateCache("volunteers");
      setNotice(msg);
      showToast({ message: msg, variant: "info" });
      setReviewTarget(null);
      setLoading(true);
      setReloadTick((t) => t + 1);
      refreshPendingCount();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to reject volunteer.");
    } finally {
      setActionLoading("");
    }
  }

  async function handleLifecycleConfirm() {
    if (!lifecycleModal) return;
    const { type, volunteer } = lifecycleModal;
    setLifecycleSaving(true);
    setLifecycleError("");
    try {
      let msg = "";
      if (type === "reactivate") {
        await reactivateVolunteer(volunteer.id);
        msg = `${volunteer.name} has been reactivated and returned to the active roster.`;
      } else if (type === "restore") {
        await restoreVolunteer(volunteer.id);
        msg = `${volunteer.name}'s account has been restored within the 60-day recovery window.`;
      } else {
        await archiveVolunteer(volunteer.id, "manual_archive");
        msg = `${volunteer.name} has been moved to Archived volunteers.`;
      }
      invalidateCache("volunteers");
      setNotice(msg);
      showToast({ message: msg, variant: "success" });
      setLifecycleModal(null);
      setDetailTarget(null);
      setLoading(true);
      setReloadTick((t) => t + 1);
      refreshPendingCount();
    } catch (err) {
      setLifecycleError(err instanceof Error ? err.message : "Unable to update volunteer account.");
    } finally {
      setLifecycleSaving(false);
    }
  }

  const hasActiveFilters = Boolean(tab || skill || availability || addressArea.trim() || search.trim());

  function handleClearFilters() {
    setLoading(true);
    setTab("");
    setSkill("");
    setAvailability("");
    setAddressArea("");
    setDebouncedArea("");
    setSearch("");
    setDebouncedSearch("");
    setPage(1);
  }

  const skillOptions = [
    { value: "", label: "All skills" },
    ...skills.map((item) => ({ value: String(item.id), label: item.name })),
  ];

  const columns = [
    {
      key: "name",
      label: "VOLUNTEER",
      render: (_, row) => (
        <div className={styles.volunteerCell}>
          <span className={styles.avatar}>{getInitials(row.name)}</span>
          <div className={styles.volunteerMeta}>
            <div className={styles.nameRow}>
              <strong>{row.name}</strong>
              {row.email_verified_at && (
                <span className={styles.verifiedTag} title={`Email verified on ${formatDateTime(row.email_verified_at)}`}>
                  ✓ Verified email
                </span>
              )}
            </div>
            <small>{row.email}</small>
          </div>
        </div>
      ),
    },
    {
      key: "skills",
      label: "SKILLS",
      wrap: true,
      render: (list) => (
        <div className={styles.skillList}>
          {(list || []).length > 0 ? (
            <>
              {list.slice(0, 3).map((item) => (
                <span key={item.id || item.name} className={styles.skillChip}>{item.name}</span>
              ))}
              {list.length > 3 && (
                <span className={styles.skillChip}>+{list.length - 3}</span>
              )}
            </>
          ) : (
            <span className={styles.mutedText}>—</span>
          )}
        </div>
      ),
    },
    ...(isArchivedTab
      ? [
          {
            key: "archive_reason",
            label: "ARCHIVE STATUS",
            render: (val, row) => (
              <div className={styles.lifecycleCell}>
                <Badge variant="neutral">{formatArchiveReason(val)}</Badge>
                {row.last_login_at && (
                  <small className={styles.mutedText}>Last login {formatDate(row.last_login_at)}</small>
                )}
              </div>
            ),
          },
          {
            key: "archived_at",
            label: "ARCHIVED",
            render: (val) => <span className={styles.mutedText}>{formatDateTime(val)}</span>,
          },
        ]
      : isDeletedTab
        ? [
            {
              key: "deleted_at",
              label: "DEACTIVATED",
              render: (val) => {
                const daysLeft = getGraceDaysLeft(val);
                return (
                  <div className={styles.lifecycleCell}>
                    <Badge variant="warning">
                      {daysLeft !== null ? `${daysLeft}d left to restore` : "Soft deleted"}
                    </Badge>
                    <small className={styles.mutedText}>{formatDateTime(val)}</small>
                  </div>
                );
              },
            },
          ]
        : [
            {
              key: "availability",
              label: "AVAILABILITY",
              render: (val) => <Badge variant="neutral">{formatAvailability(val)}</Badge>,
            },
            {
              key: "status",
              label: "STATUS",
              render: (val) => <Badge variant={statusVariant(val)}>{statusLabel(val)}</Badge>,
            },
            {
              key: "created_at",
              label: "REGISTERED",
              render: (val) => <span className={styles.mutedText}>{formatDate(val)}</span>,
            },
          ]),
    {
      key: "actions",
      label: "ACTIONS",
      stickyRight: true,
      render: (_, row) => (
        <div className={styles.rowActions}>
          {isArchivedTab ? (
            <Button
              size="small"
              variant="success"
              onClick={() => {
                setLifecycleError("");
                setLifecycleModal({ type: "reactivate", volunteer: row });
              }}
            >
              Reactivate
            </Button>
          ) : isDeletedTab ? (
            <Button
              size="small"
              variant="primary"
              onClick={() => {
                setLifecycleError("");
                setLifecycleModal({ type: "restore", volunteer: row });
              }}
            >
              Restore
            </Button>
          ) : (
            row.status === "pending" && (
              <Button size="small" variant="primary" onClick={() => openReview(row)}>
                Review
              </Button>
            )
          )}
          <Button size="small" variant="secondary" onClick={() => setDetailTarget(row)}>
            View profile
          </Button>
        </div>
      ),
    },
  ];

  const startItem = meta.total === 0 ? 0 : (meta.page - 1) * meta.per_page + 1;
  const endItem = Math.min(meta.total, meta.page * meta.per_page);
  const pageNumbers = Array.from({ length: Math.max(1, meta.last_page) }, (_, i) => i + 1);

  return (
    <div className={styles.page}>
      <div className={styles.headerBlock}>
        <h1>Volunteer account approval</h1>
        <p>Review applications, search the roster, manage archived or deactivated accounts, and filter by skills or area.</p>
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
        <Card className={styles.summaryCard}>
          <div className={styles.summaryRow}>
            <span className={`${styles.summaryIcon} ${styles.blue}`}><Icon name="users" /></span>
            <div>
              <span className={styles.summaryLabel}>Registered volunteers</span>
              <strong className={styles.summaryValue}>{summary.total}</strong>
              <small className={styles.summaryNote}>Active roster total</small>
            </div>
          </div>
        </Card>
        <Card className={styles.summaryCard}>
          <div className={styles.summaryRow}>
            <span className={`${styles.summaryIcon} ${styles.green}`}><Icon name="check" /></span>
            <div>
              <span className={styles.summaryLabel}>Approved accounts</span>
              <strong className={styles.summaryValue}>{summary.approved}</strong>
              <small className={styles.summaryNote}>Active volunteers</small>
            </div>
          </div>
        </Card>
        <Card className={styles.summaryCard}>
          <div className={styles.summaryRow}>
            <span className={`${styles.summaryIcon} ${styles.orange}`}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
              </svg>
            </span>
            <div>
              <span className={styles.summaryLabel}>Pending approval</span>
              <strong className={styles.summaryValue}>{summary.pending}</strong>
              <small className={styles.summaryNote}>{summary.rejected} rejected</small>
            </div>
          </div>
        </Card>
      </div>

      <Card className={styles.tableCard}>
        <div className={styles.toolbar}>
          <div className={styles.tabs} role="tablist" aria-label="Filter by status">
            {STATUS_TABS.map((item) => {
              const tabCount = item.countKey ? summary[item.countKey] ?? 0 : null;
              return (
                <button
                  key={item.value || "all"}
                  type="button"
                  role="tab"
                  aria-selected={tab === item.value}
                  className={`${styles.tab} ${tab === item.value ? styles.tabActive : ""}`.trim()}
                  onClick={() => {
                    if (tab !== item.value) {
                      setLoading(true);
                      setTab(item.value);
                      setPage(1);
                    }
                  }}
                >
                  <span>{item.label}</span>
                  {tabCount !== null && <span className={styles.tabCount}>{tabCount}</span>}
                </button>
              );
            })}
          </div>

          <div className={styles.filters}>
            <input
              type="search"
              className={styles.filterInput}
              placeholder="Search name, email, contact…"
              aria-label="Search volunteers"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            <input
              type="text"
              className={styles.filterInput}
              placeholder="Filter area (e.g. Zone 1)"
              aria-label="Filter by address area"
              value={addressArea}
              onChange={(event) => setAddressArea(event.target.value)}
            />
            <Select
              aria-label="Filter by skill"
              options={skillOptions}
              value={skill}
              onChange={(event) => {
                setLoading(true);
                setSkill(event.target.value);
                setPage(1);
              }}
            />
            {!isArchivedTab && !isDeletedTab && (
              <Select
                aria-label="Filter by availability"
                options={AVAILABILITY_OPTIONS}
                value={availability}
                onChange={(event) => {
                  setLoading(true);
                  setAvailability(event.target.value);
                  setPage(1);
                }}
              />
            )}
            {hasActiveFilters && (
              <Button size="small" variant="ghost" onClick={handleClearFilters}>
                Clear filters
              </Button>
            )}
          </div>
        </div>

        <LoadingBar active={loading && hasLoadedOnce} label="Updating volunteers" />

        {loading && !hasLoadedOnce ? (
          <TableSkeleton rows={5} columns={6} />
        ) : (
          <Table
            columns={columns}
            rows={volunteers}
            loading={loading}
            emptyMessage={
              isArchivedTab
                ? "No archived or sleeping volunteers found."
                : isDeletedTab
                  ? "No deactivated accounts within the 60-day recovery window."
                  : "No volunteers match the selected filters."
            }
          />
        )}

        <div className={styles.pagination}>
          <span className={styles.paginationText}>
            Showing {startItem}–{endItem} of {meta.total} volunteers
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
                  if (num !== page) {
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

      {/* Volunteer Application Review Modal */}
      <Modal
        open={Boolean(reviewTarget)}
        onClose={() => !actionLoading && setReviewTarget(null)}
        title="Volunteer application review"
        subtitle="Verify Santolan residency, age eligibility (18+), and profile details."
        icon={<Icon name="users" />}
        size="wide"
      >
        {reviewTarget && (
          <div className={styles.reviewLayout}>
            <div className={styles.eligibilityCard}>
              <div>
                <span className={styles.eligibilityHeader}>AUTHORIZED BARANGAY SANTOLAN DRRMO REVIEW ONLY</span>
                <strong className={styles.eligibilityTag}>SUBMITTED VALID ID</strong>
              </div>

              <div className={styles.idPreviewFrame}>
                {idDocState.loading && idDocState.volunteerId === reviewTarget.id ? (
                  <span className={styles.idPreviewPlaceholder}>Loading valid ID &amp; selfie…</span>
                ) : idDocState.url && idDocState.volunteerId === reviewTarget.id ? (
                  <button
                    type="button"
                    className={styles.idPreviewBtn}
                    title="Click to inspect valid ID in lightbox"
                    onClick={() => openLightbox("id", reviewTarget.name)}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={idDocState.url}
                      alt={`Valid ID submitted by ${reviewTarget.name}`}
                      className={styles.idPreviewImg}
                    />
                    <span className={styles.idPreviewCaption}>Inspect valid ID (Lightbox) ⤢</span>
                  </button>
                ) : idDocState.error && idDocState.volunteerId === reviewTarget.id ? (
                  <span className={styles.idPreviewPlaceholder}>{idDocState.error}</span>
                ) : (
                  <span className={styles.idPreviewPlaceholder}>
                    No valid ID photo uploaded for this record.
                  </span>
                )}
              </div>

              {idDocState.selfieUrl && idDocState.volunteerId === reviewTarget.id && (
                <div className={styles.idPreviewFrame}>
                  <button
                    type="button"
                    className={styles.idPreviewBtn}
                    title="Click to inspect live selfie in lightbox"
                    onClick={() => openLightbox("selfie", reviewTarget.name)}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={idDocState.selfieUrl}
                      alt={`Live selfie submitted by ${reviewTarget.name}`}
                      className={styles.idPreviewImg}
                    />
                    <span className={styles.idPreviewCaption}>Live selfie · Inspect in Lightbox ⤢</span>
                  </button>
                </div>
              )}

              <div className={styles.eligibilityBottom}>
                <div className={styles.eligibilityAvatar}>{getInitials(reviewTarget.name)}</div>
                <div>
                  <small>ELIGIBILITY &amp; CONSENT SUMMARY</small>
                  <h3>{reviewTarget.name}</h3>
                  <p>
                    {reviewTarget.is_resident ? "Santolan resident" : "Non-resident"} ·{" "}
                    {calculateAge(reviewTarget.birthdate) !== null
                      ? `Age ${calculateAge(reviewTarget.birthdate)}`
                      : "Age N/A"}{" "}
                    · {reviewTarget.has_valid_id ? "ID uploaded" : "No ID on file"}
                  </p>
                </div>
              </div>
            </div>

            <div className={styles.reviewDetails}>
              <span className={styles.detailEyebrow}>SUBMISSION DETAILS</span>
              <h3 className={styles.reviewName}>{reviewTarget.name}</h3>
              <p className={styles.reviewEmail}>
                {reviewTarget.email}{" "}
                {reviewTarget.email_verified_at && (
                  <Badge variant="success">Verified email</Badge>
                )}
              </p>

              <dl className={styles.detailList}>
                <div><dt>Contact</dt><dd>{reviewTarget.contact_number || "—"}</dd></div>
                <div><dt>Address / Area</dt><dd>{reviewTarget.address_area || "—"}</dd></div>
                <div>
                  <dt>Birthdate</dt>
                  <dd>
                    {formatDate(reviewTarget.birthdate)}
                    {calculateAge(reviewTarget.birthdate) !== null ? ` (${calculateAge(reviewTarget.birthdate)} yrs)` : ""}
                  </dd>
                </div>
                <div><dt>Availability</dt><dd>{formatAvailability(reviewTarget.availability)}</dd></div>
                <div><dt>Skills</dt><dd>{(reviewTarget.skills || []).map((s) => s.name).join(", ") || "—"}</dd></div>
                <div><dt>Training</dt><dd>{reviewTarget.training || "None listed"}</dd></div>
              </dl>

              <label className={styles.reasonLabel} htmlFor="rejection-reason">
                REJECTION REASON / REVIEW NOTE ({rejectionReason.length}/255)
              </label>
              <textarea
                id="rejection-reason"
                className={styles.textarea}
                rows={3}
                maxLength={255}
                placeholder="Optional reason when rejecting (max 255 characters)"
                value={rejectionReason}
                onChange={(event) => setRejectionReason(event.target.value)}
              />

              <div className={styles.privacyCallout}>
                <strong>Protected personal information</strong>
                <p>Contact details (email, phone, address) are restricted to authorized DRRMO admins.</p>
              </div>

              {actionError && <p className={styles.actionError} role="alert">{actionError}</p>}

              <div className={styles.reviewActions}>
                <Button
                  variant="danger"
                  loading={actionLoading === "reject"}
                  disabled={Boolean(actionLoading)}
                  onClick={handleReject}
                >
                  {actionLoading === "reject" ? "Rejecting…" : "Reject volunteer"}
                </Button>
                <Button
                  variant="success"
                  loading={actionLoading === "approve"}
                  disabled={Boolean(actionLoading) || (reviewTarget.has_valid_id && idDocState.loading)}
                  leadingIcon={<Icon name="check" className={styles.btnIcon} />}
                  onClick={handleApprove}
                >
                  {actionLoading === "approve"
                    ? "Approving…"
                    : reviewTarget.has_valid_id && idDocState.loading
                      ? "Loading ID…"
                      : "Approve volunteer"}
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Lifecycle Confirmation Modal (Archive / Reactivate / Restore) */}
      <Modal
        open={Boolean(lifecycleModal)}
        onClose={() => !lifecycleSaving && setLifecycleModal(null)}
        title={
          lifecycleModal?.type === "reactivate"
            ? "Reactivate archived volunteer?"
            : lifecycleModal?.type === "restore"
              ? "Restore deactivated account?"
              : "Archive volunteer account?"
        }
        subtitle={
          lifecycleModal?.type === "reactivate"
            ? "Returns this volunteer to the active Barangay Santolan roster."
            : lifecycleModal?.type === "restore"
              ? "Re-enables login before the 60-day RA 10173 anonymization deadline."
              : "Moves this volunteer to the Archived tab while keeping participation history intact."
        }
        icon={<Icon name="users" />}
      >
        {lifecycleModal && (
          <div className={styles.confirmBody}>
            <div className={styles.confirmSummary}>
              <strong>{lifecycleModal.volunteer.name}</strong>
              <p>{lifecycleModal.volunteer.email} · {lifecycleModal.volunteer.address_area || "Barangay Santolan"}</p>
            </div>
            {lifecycleError && <p className={styles.actionError} role="alert">{lifecycleError}</p>}
            <div className={styles.reviewActions}>
              <Button variant="secondary" disabled={lifecycleSaving} onClick={() => setLifecycleModal(null)}>
                Cancel
              </Button>
              <Button
                variant={lifecycleModal.type === "archive" ? "danger" : "success"}
                loading={lifecycleSaving}
                onClick={handleLifecycleConfirm}
              >
                {lifecycleSaving
                  ? "Updating…"
                  : lifecycleModal.type === "reactivate"
                    ? "Confirm reactivate"
                    : lifecycleModal.type === "restore"
                      ? "Confirm restore"
                      : "Confirm archive"}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Volunteer Detail Panel Slide-over Drawer */}
      {detailTarget && (
        <div
          className={styles.drawerOverlay}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setDetailTarget(null);
          }}
        >
          <aside className={styles.drawer} role="dialog" aria-modal="true" aria-label="Volunteer details">
            <header className={styles.drawerHeader}>
              <div>
                <span className={styles.detailEyebrow}>VOLUNTEER PROFILE</span>
                <h2>Volunteer details</h2>
              </div>
              <button
                type="button"
                className={styles.drawerClose}
                onClick={() => setDetailTarget(null)}
                aria-label="Close panel"
              >
                ×
              </button>
            </header>

            <div className={styles.drawerBody}>
              <div className={styles.drawerHero}>
                <span className={styles.drawerAvatar}>{getInitials(detailTarget.name)}</span>
                <div>
                  <h3>{detailTarget.name}</h3>
                  <p>{detailTarget.email} · ID #{detailTarget.id}</p>
                  <div className={styles.drawerBadges}>
                    <Badge variant={statusVariant(detailTarget.status)}>{statusLabel(detailTarget.status)}</Badge>
                    <Badge variant="neutral">{formatAvailability(detailTarget.availability)}</Badge>
                    {detailTarget.email_verified_at && <Badge variant="success">Verified email</Badge>}
                    {detailTarget.archived_at && <Badge variant="warning">Archived</Badge>}
                    {detailTarget.deleted_at && <Badge variant="danger">Deactivated</Badge>}
                    {detailTarget.is_resident && <Badge variant="primary">Santolan Resident</Badge>}
                  </div>
                </div>
              </div>

              <div className={styles.drawerSection}>
                <h4>CONTACT &amp; PROFILE</h4>
                <dl className={styles.drawerList}>
                  <div><dt>Contact number</dt><dd>{detailTarget.contact_number || "—"}</dd></div>
                  <div><dt>Address / Area</dt><dd>{detailTarget.address_area || "—"}</dd></div>
                  <div>
                    <dt>Birthdate</dt>
                    <dd>
                      {formatDate(detailTarget.birthdate)}
                      {calculateAge(detailTarget.birthdate) !== null ? ` (${calculateAge(detailTarget.birthdate)} yrs)` : ""}
                    </dd>
                  </div>
                  <div><dt>Training</dt><dd>{detailTarget.training || "None listed"}</dd></div>
                  <div><dt>Registered</dt><dd>{formatDateTime(detailTarget.created_at)}</dd></div>
                  {detailTarget.last_login_at && (
                    <div><dt>Last login</dt><dd>{formatDateTime(detailTarget.last_login_at)}</dd></div>
                  )}
                </dl>
              </div>

              <div className={styles.drawerSection}>
                <h4>SUBMITTED VALID ID</h4>
                <div className={styles.drawerIdBox}>
                  {idDocState.loading && idDocState.volunteerId === detailTarget.id ? (
                    <span className={styles.mutedText}>Loading valid ID…</span>
                  ) : idDocState.url && idDocState.volunteerId === detailTarget.id ? (
                    <button
                      type="button"
                      className={styles.idPreviewBtn}
                      onClick={() => openLightbox("id", detailTarget.name)}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={idDocState.url}
                        alt={`Valid ID submitted by ${detailTarget.name}`}
                        className={styles.drawerIdImg}
                      />
                      <span>Inspect in Lightbox ⤢</span>
                    </button>
                  ) : (
                    <span className={styles.mutedText}>
                      {idDocState.error || "No valid ID photo uploaded (or purged after 30-day RA 10173 retention)."}
                    </span>
                  )}
                </div>
              </div>

              <div className={styles.drawerSection}>
                <h4>SKILLS &amp; CERTIFICATIONS</h4>
                <div className={styles.skillList}>
                  {(detailTarget.skills || []).length ? (
                    detailTarget.skills.map((item) => (
                      <span key={item.id || item.name} className={styles.skillChipBlue}>
                        {item.name}
                      </span>
                    ))
                  ) : (
                    <span className={styles.mutedText}>No skills listed</span>
                  )}
                </div>
              </div>

              <div className={`${styles.verifyBox} ${detailTarget.status === "rejected" || detailTarget.deleted_at ? styles.verifyBoxDanger : ""}`.trim()}>
                <div>
                  <strong>
                    {detailTarget.deleted_at
                      ? "Account deactivated (60-day recovery window)"
                      : detailTarget.archived_at
                        ? `Archived (${formatArchiveReason(detailTarget.archive_reason)})`
                        : detailTarget.status === "approved"
                          ? "Eligibility & consent verified"
                          : detailTarget.status === "pending"
                            ? "Pending administrator review"
                            : "Application rejected"}
                  </strong>
                  <p>
                    {detailTarget.deleted_at
                      ? `Deactivated on ${formatDateTime(detailTarget.deleted_at)}. Personal data will be anonymized after 60 days unless restored.`
                      : detailTarget.archived_at
                        ? `Archived on ${formatDateTime(detailTarget.archived_at)}. Reactivate anytime if the volunteer returns.`
                        : detailTarget.status === "approved"
                          ? `Approved on ${formatDateTime(detailTarget.approved_at)}`
                          : detailTarget.status === "pending"
                            ? "Awaiting approval by an authorized Barangay Santolan administrator."
                            : detailTarget.rejection_reason || "No rejection reason provided."}
                  </p>
                </div>
                <Badge variant={statusVariant(detailTarget.status)}>{statusLabel(detailTarget.status)}</Badge>
              </div>
            </div>

            <footer className={styles.drawerFooter}>
              <Button variant="secondary" onClick={() => setDetailTarget(null)}>Close</Button>
              {detailTarget.archived_at ? (
                <Button
                  variant="success"
                  onClick={() => {
                    setLifecycleError("");
                    setLifecycleModal({ type: "reactivate", volunteer: detailTarget });
                  }}
                >
                  Reactivate
                </Button>
              ) : detailTarget.deleted_at ? (
                <Button
                  variant="primary"
                  onClick={() => {
                    setLifecycleError("");
                    setLifecycleModal({ type: "restore", volunteer: detailTarget });
                  }}
                >
                  Restore account
                </Button>
              ) : detailTarget.status === "pending" ? (
                <>
                  <Button variant="danger" onClick={() => openReview(detailTarget)}>Reject</Button>
                  <Button variant="success" onClick={() => openReview(detailTarget)}>Approve</Button>
                </>
              ) : detailTarget.status === "approved" ? (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setLifecycleError("");
                    setLifecycleModal({ type: "archive", volunteer: detailTarget });
                  }}
                >
                  Archive
                </Button>
              ) : null}
              {detailTarget.status === "approved" && (
                <Link
                  href={`/verify/${encodeURIComponent(
                    detailTarget.certificate_code ||
                      `ESAGIP-CERT-2026-${String(detailTarget.id).padStart(4, "0")}`,
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    height: "36px",
                    padding: "0 14px",
                    borderRadius: "var(--radius-md)",
                    border: "1px solid var(--color-border)",
                    background: "var(--color-surface)",
                    color: "var(--color-primary)",
                    fontSize: "var(--font-size-xs)",
                    fontWeight: 700,
                    textDecoration: "none",
                  }}
                >
                  Verify Digital ID ↗
                </Link>
              )}
            </footer>
          </aside>
        </div>
      )}
      {lightbox.open && (
        <div
          className={styles.lightboxOverlay}
          role="dialog"
          aria-modal="true"
          aria-label="Volunteer ID and selfie lightbox"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setLightbox((prev) => ({ ...prev, open: false }));
            }
          }}
        >
          <div className={styles.lightboxBar}>
            <div className={styles.lightboxTitle}>
              <strong>
                {lightbox.volunteerName} — {lightbox.kind === "selfie" ? "Live Selfie" : "Submitted Valid ID"}
              </strong>
              <small>Press Esc or click outside to close · Zoom {Math.round(lightbox.zoom * 100)}%</small>
            </div>
            <div className={styles.lightboxControls}>
              {idDocState.url && (
                <button
                  type="button"
                  className={`${styles.lightboxBtn} ${lightbox.kind === "id" ? styles.lightboxBtnActive : ""}`}
                  onClick={() => setLightbox((prev) => ({ ...prev, kind: "id", zoom: 1 }))}
                >
                  Valid ID
                </button>
              )}
              {idDocState.selfieUrl && (
                <button
                  type="button"
                  className={`${styles.lightboxBtn} ${lightbox.kind === "selfie" ? styles.lightboxBtnActive : ""}`}
                  onClick={() => setLightbox((prev) => ({ ...prev, kind: "selfie", zoom: 1 }))}
                >
                  Live Selfie
                </button>
              )}
              <button
                type="button"
                className={styles.lightboxBtn}
                onClick={() => setLightbox((prev) => ({ ...prev, zoom: Math.max(0.5, Number((prev.zoom - 0.25).toFixed(2))) }))}
              >
                −
              </button>
              <button
                type="button"
                className={styles.lightboxBtn}
                onClick={() => setLightbox((prev) => ({ ...prev, zoom: 1 }))}
              >
                Reset
              </button>
              <button
                type="button"
                className={styles.lightboxBtn}
                onClick={() => setLightbox((prev) => ({ ...prev, zoom: Math.min(3, Number((prev.zoom + 0.25).toFixed(2))) }))}
              >
                +
              </button>
              <button
                type="button"
                className={styles.lightboxBtn}
                onClick={() => setLightbox((prev) => ({ ...prev, open: false }))}
              >
                Close ✕
              </button>
            </div>
          </div>

          <div
            className={styles.lightboxStage}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                setLightbox((prev) => ({ ...prev, open: false }));
              }
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightbox.kind === "selfie" ? idDocState.selfieUrl : idDocState.url}
              alt={`${lightbox.kind === "selfie" ? "Live selfie" : "Valid ID"} for ${lightbox.volunteerName}`}
              className={styles.lightboxImg}
              style={{ transform: `scale(${lightbox.zoom})` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
