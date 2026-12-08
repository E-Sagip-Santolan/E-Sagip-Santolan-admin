"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import Badge from "@/components/Badge";
import Button from "@/components/Button";
import Icon from "@/components/Icon";
import Input from "@/components/Input";
import Modal from "@/components/Modal";
import ScanPaperOperationPanel, { toManilaDatetimeLocal } from "@/components/ScanPaperOperationPanel";
import Select from "@/components/Select";
import { useToast } from "@/components/ToastProvider";
import {
  approveVolunteer,
  createCommunityItem,
  createOperation,
  getOperations,
  getSkills,
  getVolunteerIdDocumentUrl,
  getVolunteers,
  publishCommunityItem,
  regenerateCheckinCode,
  rejectVolunteer,
} from "@/lib/api";
import { invalidateCache } from "@/lib/cache";
import {
  calculateAge,
  formatAvailability,
  formatDate,
  formatDateTime,
  getInitials,
} from "@/lib/rbac";
import styles from "./DashboardQuickModals.module.css";

const DEFAULT_SAFETY_REMINDER =
  "Wear appropriate protective gear, bring drinking water, and follow Barangay Santolan BDRRMC coordinator instructions at all times.";

const ITEM_TYPE_OPTIONS = [
  { value: "advisory", label: "Advisory" },
  { value: "announcement", label: "Announcement" },
  { value: "emergency_alert", label: "Emergency alert" },
];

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

function formatCode(code) {
  const digits = String(code || "").replace(/\s+/g, "");
  if (digits.length === 6) return `${digits.slice(0, 3)} ${digits.slice(3)}`;
  return digits || "— — —  — — —";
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

/* ============================================================================
 * 1. Create Operation Quick Modal
 * ========================================================================== */
function buildFreshOperationForm() {
  const { starts_at, ends_at } = defaultStartEnd();
  return {
    title: "",
    description: "",
    location: "",
    starts_at,
    ends_at,
    volunteer_slots: "20",
    safety_reminder: DEFAULT_SAFETY_REMINDER,
    skills: [],
  };
}

export function CreateOperationQuickModal({ open, onClose, onSuccess }) {
  const { showToast } = useToast();
  const [skills, setSkills] = useState([]);
  const [formState, setFormState] = useState(buildFreshOperationForm);
  const [formErrors, setFormErrors] = useState({});
  const [formErrorMsg, setFormErrorMsg] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    getSkills()
      .then((res) => {
        if (active && Array.isArray(res?.data)) setSkills(res.data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open]);

  function handleClose() {
    if (saving) return;
    setFormState(buildFreshOperationForm());
    setFormErrors({});
    setFormErrorMsg("");
    onClose?.();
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

  async function handleSubmit(event) {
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

    setSaving(true);
    try {
      const created = await createOperation(payload);
      const createdCode = created?.data?.checkin_code;
      invalidateCache("operations");

      if (createdCode) {
        const codeStr = String(createdCode);
        showToast({
          title: "Operation created",
          message: `Check-in code: ${formatCode(codeStr)}`,
          variant: "success",
          duration: 7500,
          action: {
            label: "Copy",
            copiedLabel: "Copied!",
            onClick: () => navigator.clipboard.writeText(codeStr),
          },
        });
      } else {
        showToast({ message: `Created "${payload.title}".`, variant: "success" });
      }

      setFormState(buildFreshOperationForm());
      setFormErrors({});
      setFormErrorMsg("");
      onClose?.();
      onSuccess?.();
    } catch (err) {
      if (err?.errors) {
        const mapped = {};
        Object.entries(err.errors).forEach(([key, msgs]) => {
          mapped[key] = Array.isArray(msgs) ? msgs[0] : String(msgs);
        });
        setFormErrors(mapped);
      }
      setFormErrorMsg(err instanceof Error ? err.message : "Unable to create operation.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Create operation"
      subtitle="Publish a new Barangay Santolan volunteer operation directly from the Dashboard."
      icon={<Icon name="operations" />}
      size="wide"
    >
      <form className={styles.modalForm} onSubmit={handleSubmit} noValidate>
        {formErrorMsg && (
          <div className={styles.errorBanner} role="alert">
            {formErrorMsg}
          </div>
        )}

        <ScanPaperOperationPanel
          disabled={saving}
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
          <label className={styles.fieldLabel} htmlFor="quick-op-description">
            Description (optional)
          </label>
          <textarea
            id="quick-op-description"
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
          <Input
            label="Volunteer slots"
            type="number"
            min={1}
            max={500}
            value={formState.volunteer_slots}
            onChange={(event) => setFormState((prev) => ({ ...prev, volunteer_slots: event.target.value }))}
            error={formErrors.volunteer_slots}
          />
        </div>

        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel} htmlFor="quick-op-safety">
            Safety reminder (required — volunteers must acknowledge before joining)
          </label>
          <textarea
            id="quick-op-safety"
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
          <Button variant="secondary" disabled={saving} onClick={handleClose}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {saving ? "Creating…" : "Create operation"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

/* ============================================================================
 * 2. Attendance Code Quick Modal (Ongoing & Scheduled Operations)
 * ========================================================================== */
export function AttendanceCodeQuickModal({ open, onClose, canManageOperations, onSuccess }) {
  const { showToast } = useToast();
  const [operations, setOperations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copiedId, setCopiedId] = useState(null);
  const [regenId, setRegenId] = useState(null);

  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        setLoading(true);
        setError("");
      }
    });

    getOperations({ per_page: 50 })
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res?.data) ? res.data : [];
        setOperations(list);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Unable to load operations.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open]);

  const ongoingOps = operations.filter(
    (op) => !op.archived_at && (op.display_status || op.status) === "ongoing",
  );
  const scheduledOps = operations.filter(
    (op) => !op.archived_at && (op.display_status || op.status) === "scheduled",
  );

  async function handleCopy(op) {
    if (!op.checkin_code) return;
    try {
      await navigator.clipboard.writeText(String(op.checkin_code));
      setCopiedId(op.id);
      showToast({
        message: `Copied check-in code ${formatCode(op.checkin_code)} for ${op.title}.`,
        variant: "success",
      });
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === op.id ? null : prev));
      }, 2000);
    } catch {
      showToast({ message: "Unable to copy code to clipboard.", variant: "error" });
    }
  }

  async function handleRegenerate(op) {
    setRegenId(op.id);
    setError("");
    try {
      const res = await regenerateCheckinCode(op.id);
      const nextCode = res?.data?.checkin_code || res?.checkin_code;
      invalidateCache("operations");
      if (nextCode) {
        setOperations((prev) =>
          prev.map((item) => (item.id === op.id ? { ...item, checkin_code: nextCode } : item)),
        );
        showToast({
          title: "New check-in code generated",
          message: `${op.title}: ${formatCode(nextCode)}`,
          variant: "success",
        });
      } else {
        const refreshed = await getOperations({ per_page: 50 });
        setOperations(Array.isArray(refreshed?.data) ? refreshed.data : []);
        showToast({ message: `Regenerated code for ${op.title}.`, variant: "success" });
      }
      onSuccess?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to regenerate attendance code.");
    } finally {
      setRegenId(null);
    }
  }

  function renderOperationCodeCard(op, isOngoing) {
    return (
      <div
        key={op.id}
        className={`${styles.codeCard} ${isOngoing ? styles.codeCardOngoing : ""}`.trim()}
      >
        <div className={styles.codeCardInfo}>
          <div className={styles.codeCardBadges}>
            <Badge variant={isOngoing ? "primary" : "warning"}>
              {isOngoing ? "Ongoing" : "Scheduled"}
            </Badge>
            <small>{op.location || "Barangay Santolan"}</small>
          </div>
          <strong>{op.title}</strong>
          <small>{formatScheduleRange(op.starts_at, op.ends_at)}</small>
        </div>

        <div className={styles.codeCardRight}>
          {op.checkin_code ? (
            <>
              <span className={styles.codeDisplay} aria-label={`Attendance code for ${op.title}`}>
                {formatCode(op.checkin_code)}
              </span>
              <Button
                size="small"
                variant="primary"
                onClick={() => handleCopy(op)}
              >
                {copiedId === op.id ? "Copied!" : "Copy code"}
              </Button>
              {canManageOperations && (
                <Button
                  size="small"
                  variant="secondary"
                  loading={regenId === op.id}
                  disabled={regenId !== null}
                  onClick={() => handleRegenerate(op)}
                >
                  Regenerate
                </Button>
              )}
            </>
          ) : (
            <small style={{ color: "var(--color-text-secondary)", fontSize: "0.75rem" }}>
              {canManageOperations
                ? "Code unavailable"
                : "Requires operation_management access to view code"}
            </small>
          )}
        </div>
      </div>
    );
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Attendance codes"
      subtitle="Share the 6-digit check-in code with volunteers onsite — no GPS required."
      icon={<Icon name="key" />}
      size="wide"
    >
      {error && (
        <div className={styles.errorBanner} role="alert" style={{ marginBottom: 12 }}>
          {error}
        </div>
      )}

      {loading ? (
        <div className={styles.loadingText}>Loading ongoing operations and check-in codes…</div>
      ) : ongoingOps.length === 0 && scheduledOps.length === 0 ? (
        <div className={styles.emptyBox}>
          <strong>No ongoing or scheduled operations</strong>
          <p>Create an operation first to generate a 6-digit check-in code for volunteers.</p>
        </div>
      ) : (
        <div className={styles.sectionStack}>
          <div>
            <h3 className={styles.sectionHeading}>
              Ongoing operations ({ongoingOps.length})
            </h3>
            {ongoingOps.length === 0 ? (
              <p className={styles.loadingText} style={{ padding: "12px 0", textAlign: "left" }}>
                No operations are currently ongoing right now.
              </p>
            ) : (
              <div className={styles.codeList}>
                {ongoingOps.map((op) => renderOperationCodeCard(op, true))}
              </div>
            )}
          </div>

          {scheduledOps.length > 0 && (
            <div>
              <h3 className={styles.sectionHeading}>
                Upcoming scheduled operations ({scheduledOps.length})
              </h3>
              <div className={styles.codeList}>
                {scheduledOps.map((op) => renderOperationCodeCard(op, false))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className={styles.modalFooterSplit}>
        <Link href="/attendance" className={styles.footerLink} onClick={onClose}>
          Open full Attendance console →
        </Link>
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      </div>
    </Modal>
  );
}

/* ============================================================================
 * 3. Review IDs Quick Modal (Pending List + Inline Valid ID Verification)
 * ========================================================================== */
export function ReviewIdsQuickModal({ open, onClose, initialVolunteer = null, onSuccess }) {
  const { refreshPendingCount } = useAuth();
  const { showToast } = useToast();
  const [pendingList, setPendingList] = useState([]);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState("");
  const [selectedVolunteer, setSelectedVolunteer] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionLoading, setActionLoading] = useState("");
  const [idDocState, setIdDocState] = useState({ volunteerId: null, url: null, loading: false, error: "" });

  // Sync initialVolunteer & fetch pending volunteers whenever modal opens
  useEffect(() => {
    if (!open) return undefined;
    let active = true;

    Promise.resolve().then(() => {
      if (!active) return;
      setSelectedVolunteer(initialVolunteer || null);
      setRejectionReason("");
      setActionError("");
      setListLoading(true);
      setListError("");
    });

    getVolunteers({ status: "pending", per_page: 50 })
      .then((res) => {
        if (!active) return;
        const rows = Array.isArray(res?.data) ? res.data : [];
        setPendingList(rows);
        if (initialVolunteer) {
          const fullRecord = rows.find((v) => v.id === initialVolunteer.id);
          if (fullRecord) setSelectedVolunteer(fullRecord);
        }
      })
      .catch((err) => {
        if (active) {
          setListError(err instanceof Error ? err.message : "Unable to load pending volunteers.");
        }
      })
      .finally(() => {
        if (active) setListLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, initialVolunteer]);

  // Fetch Valid ID image for currently selected volunteer
  const activeIdVolunteerId = open && selectedVolunteer ? selectedVolunteer.id : null;
  const activeIdHasValidId = selectedVolunteer?.has_valid_id;

  useEffect(() => {
    let active = true;
    let createdUrl = null;

    if (!activeIdVolunteerId || activeIdHasValidId === false) {
      Promise.resolve().then(() => {
        if (active) {
          setIdDocState({ volunteerId: activeIdVolunteerId, url: null, loading: false, error: "" });
        }
      });
      return () => {
        active = false;
      };
    }

    Promise.resolve().then(() => {
      if (active) {
        setIdDocState({ volunteerId: activeIdVolunteerId, url: null, loading: true, error: "" });
      }
    });

    getVolunteerIdDocumentUrl(activeIdVolunteerId)
      .then((url) => {
        if (!active) {
          if (url) URL.revokeObjectURL(url);
          return;
        }
        createdUrl = url;
        setIdDocState({ volunteerId: activeIdVolunteerId, url, loading: false, error: "" });
      })
      .catch((err) => {
        if (active) {
          setIdDocState({
            volunteerId: activeIdVolunteerId,
            url: null,
            loading: false,
            error: err instanceof Error ? err.message : "Unable to load valid ID.",
          });
        }
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [activeIdVolunteerId, activeIdHasValidId]);

  function openVolunteerReview(volunteer) {
    setSelectedVolunteer(volunteer);
    setRejectionReason("");
    setActionError("");
  }

  async function handleDecision(decision) {
    if (!selectedVolunteer) return;
    setActionLoading(decision);
    setActionError("");
    try {
      if (decision === "approve") {
        await approveVolunteer(selectedVolunteer.id);
        showToast({ message: `Approved ${selectedVolunteer.name}.`, variant: "success" });
      } else {
        await rejectVolunteer(selectedVolunteer.id, rejectionReason);
        showToast({ message: `Rejected ${selectedVolunteer.name}.`, variant: "info" });
      }

      invalidateCache("volunteers");
      refreshPendingCount();
      const reviewedId = selectedVolunteer.id;
      setPendingList((prev) => prev.filter((item) => item.id !== reviewedId));
      setSelectedVolunteer(null);
      setRejectionReason("");
      onSuccess?.();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : `Unable to ${decision} volunteer.`);
    } finally {
      setActionLoading("");
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => !actionLoading && onClose?.()}
      title={selectedVolunteer ? `Review ID — ${selectedVolunteer.name}` : "Pending volunteer ID reviews"}
      subtitle={
        selectedVolunteer
          ? "Verify the submitted Valid ID and Barangay Santolan eligibility before approving."
          : "Select a pending volunteer to inspect their Valid ID and approve or reject."
      }
      icon={<Icon name="users" />}
      size="wide"
    >
      {listError && (
        <div className={styles.errorBanner} role="alert" style={{ marginBottom: 12 }}>
          {listError}
        </div>
      )}

      {selectedVolunteer ? (
        <div>
          <div className={styles.backBar}>
            <button
              type="button"
              className={styles.backButton}
              disabled={Boolean(actionLoading)}
              onClick={() => {
                setSelectedVolunteer(null);
                setActionError("");
              }}
            >
              ← Back to pending list ({pendingList.length})
            </button>
            <Badge variant="warning">Pending approval</Badge>
          </div>

          <div className={styles.reviewGrid}>
            <div className={styles.idCard}>
              <div className={styles.idCardHeader}>
                <small>SUBMITTED VALID ID</small>
                <Badge variant="primary">ID #{selectedVolunteer.id}</Badge>
              </div>

              <div className={styles.idPreviewBox}>
                {idDocState.loading && idDocState.volunteerId === selectedVolunteer.id ? (
                  <span className={styles.idPreviewPlaceholder}>Loading valid ID image…</span>
                ) : idDocState.url && idDocState.volunteerId === selectedVolunteer.id ? (
                  <a
                    href={idDocState.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.idPreviewLink}
                    title="Open full-size valid ID in new tab"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={idDocState.url}
                      alt={`Valid ID submitted by ${selectedVolunteer.name}`}
                      className={styles.idPreviewImg}
                    />
                    <span className={styles.idPreviewCaption}>Open full image ↗</span>
                  </a>
                ) : idDocState.error && idDocState.volunteerId === selectedVolunteer.id ? (
                  <span className={styles.idPreviewPlaceholder}>{idDocState.error}</span>
                ) : (
                  <span className={styles.idPreviewPlaceholder}>
                    No valid ID photo uploaded for this record.
                  </span>
                )}
              </div>

              <div className={styles.eligibilityBottom}>
                <div className={styles.eligibilityAvatar}>{getInitials(selectedVolunteer.name)}</div>
                <div>
                  <small>ELIGIBILITY &amp; CONSENT SUMMARY</small>
                  <h3>{selectedVolunteer.name}</h3>
                  <p>
                    {selectedVolunteer.is_resident ? "Santolan resident" : "Residency pending"} ·{" "}
                    {calculateAge(selectedVolunteer.birthdate) !== null
                      ? `Age ${calculateAge(selectedVolunteer.birthdate)}`
                      : "Age N/A"}{" "}
                    · {selectedVolunteer.has_valid_id === false ? "No ID on file" : "ID uploaded"}
                  </p>
                </div>
              </div>
            </div>

            <div className={styles.reviewDetails}>
              <span className={styles.detailEyebrow}>SUBMISSION DETAILS</span>
              <h3 className={styles.reviewName}>{selectedVolunteer.name}</h3>
              <p className={styles.reviewEmail}>
                {selectedVolunteer.email || "—"}
                {selectedVolunteer.email_verified_at && (
                  <Badge variant="success">Verified email</Badge>
                )}
              </p>

              <dl className={styles.detailList}>
                <div><dt>Contact</dt><dd>{selectedVolunteer.contact_number || "—"}</dd></div>
                <div><dt>Address / Area</dt><dd>{selectedVolunteer.address_area || "—"}</dd></div>
                <div>
                  <dt>Birthdate</dt>
                  <dd>
                    {formatDate(selectedVolunteer.birthdate)}
                    {calculateAge(selectedVolunteer.birthdate) !== null
                      ? ` (${calculateAge(selectedVolunteer.birthdate)} yrs)`
                      : ""}
                  </dd>
                </div>
                <div><dt>Availability</dt><dd>{formatAvailability(selectedVolunteer.availability)}</dd></div>
                <div>
                  <dt>Skills</dt>
                  <dd>{(selectedVolunteer.skills || []).map((s) => s.name).join(", ") || "—"}</dd>
                </div>
                <div><dt>Training</dt><dd>{selectedVolunteer.training || "None listed"}</dd></div>
              </dl>

              <label className={styles.reasonLabel} htmlFor="quick-rejection-reason">
                REJECTION REASON / REVIEW NOTE ({rejectionReason.length}/255)
              </label>
              <textarea
                id="quick-rejection-reason"
                className={styles.textarea}
                rows={2}
                maxLength={255}
                placeholder="Optional reason when rejecting (max 255 characters)"
                value={rejectionReason}
                onChange={(event) => setRejectionReason(event.target.value)}
              />

              <div className={styles.privacyCallout}>
                <strong>Protected personal information (RA 10173)</strong>
                <p>Contact details and Valid IDs are restricted to authorized DRRMO admins.</p>
              </div>

              {actionError && (
                <div className={styles.errorBanner} role="alert">
                  {actionError}
                </div>
              )}

              <div className={styles.reviewActions}>
                <Button
                  variant="danger"
                  loading={actionLoading === "reject"}
                  disabled={Boolean(actionLoading)}
                  onClick={() => handleDecision("reject")}
                >
                  {actionLoading === "reject" ? "Rejecting…" : "Reject volunteer"}
                </Button>
                <Button
                  variant="success"
                  loading={actionLoading === "approve"}
                  disabled={
                    Boolean(actionLoading) ||
                    (selectedVolunteer.has_valid_id !== false && idDocState.loading)
                  }
                  leadingIcon={<Icon name="check" className={styles.btnIcon} />}
                  onClick={() => handleDecision("approve")}
                >
                  {actionLoading === "approve"
                    ? "Approving…"
                    : selectedVolunteer.has_valid_id !== false && idDocState.loading
                      ? "Loading ID…"
                      : "Approve volunteer"}
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : listLoading ? (
        <div className={styles.loadingText}>Loading pending volunteer applications…</div>
      ) : pendingList.length === 0 ? (
        <div className={styles.emptyBox}>
          <strong>All caught up!</strong>
          <p>There are no pending volunteer applications awaiting ID review right now.</p>
        </div>
      ) : (
        <div className={styles.pendingList}>
          {pendingList.map((volunteer) => {
            const skillsText = (volunteer.skills || []).map((s) => s.name).join(", ") || "No skills listed";
            return (
              <div key={volunteer.id} className={styles.pendingRow}>
                <span className={styles.avatar}>{getInitials(volunteer.name)}</span>
                <div className={styles.pendingInfo}>
                  <div className={styles.pendingNameRow}>
                    <strong>{volunteer.name}</strong>
                    {volunteer.email_verified_at && <Badge variant="success">Verified email</Badge>}
                  </div>
                  <small>
                    {volunteer.email} · {skillsText} · Applied {formatDateTime(volunteer.created_at)}
                  </small>
                </div>
                <Button size="small" variant="primary" onClick={() => openVolunteerReview(volunteer)}>
                  Review ID
                </Button>
              </div>
            );
          })}
        </div>
      )}

      {!selectedVolunteer && (
        <div className={styles.modalFooterSplit}>
          <Link href="/volunteers?tab=pending" className={styles.footerLink} onClick={onClose}>
            Open full Volunteers roster →
          </Link>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      )}
    </Modal>
  );
}

/* ============================================================================
 * 4. Post Advisory Quick Modal (Community Information Item)
 * ========================================================================== */
const FRESH_ITEM_FORM = { type: "advisory", title: "", body: "" };

export function PostAdvisoryQuickModal({ open, onClose, onSuccess }) {
  const { showToast } = useToast();
  const [form, setForm] = useState(FRESH_ITEM_FORM);
  const [errors, setErrors] = useState({});
  const [errorMsg, setErrorMsg] = useState("");
  const [savingMode, setSavingMode] = useState(""); // "" | "draft" | "publish"

  function handleClose() {
    if (savingMode) return;
    setForm(FRESH_ITEM_FORM);
    setErrors({});
    setErrorMsg("");
    onClose?.();
  }

  async function submitItem(publishImmediately) {
    const errs = {};
    if (!form.title.trim()) errs.title = "Title is required.";
    else if (form.title.trim().length > 150) errs.title = "Title must be 150 characters or fewer.";
    if (!form.body.trim()) errs.body = "Message body is required.";
    if (Object.keys(errs).length) {
      setErrors(errs);
      return;
    }

    setSavingMode(publishImmediately ? "publish" : "draft");
    setErrors({});
    setErrorMsg("");
    try {
      const payload = {
        type: form.type,
        title: form.title.trim(),
        body: form.body.trim(),
      };
      const created = await createCommunityItem(payload);
      const createdId = created?.data?.id;

      if (publishImmediately && createdId) {
        await publishCommunityItem(createdId);
        showToast({
          title: "Advisory published",
          message: `"${payload.title}" is now visible to Barangay Santolan volunteers.`,
          variant: "success",
        });
      } else {
        showToast({
          message: created?.message || `Saved "${payload.title}" as draft.`,
          variant: "success",
        });
      }

      setForm(FRESH_ITEM_FORM);
      setErrors({});
      setErrorMsg("");
      onClose?.();
      onSuccess?.();
    } catch (err) {
      if (err?.errors) {
        setErrors({
          type: err.errors.type?.[0],
          title: err.errors.title?.[0],
          body: err.errors.body?.[0],
        });
      }
      setErrorMsg(err instanceof Error ? err.message : "Unable to save community item.");
    } finally {
      setSavingMode("");
    }
  }

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Post community advisory"
      subtitle="Draft or publish an advisory, announcement, or emergency alert directly from the Dashboard."
      icon={<Icon name="community" />}
    >
      <form
        className={styles.modalForm}
        onSubmit={(event) => {
          event.preventDefault();
          submitItem(true);
        }}
        noValidate
      >
        {errorMsg && (
          <div className={styles.errorBanner} role="alert">
            {errorMsg}
          </div>
        )}

        <Select
          label="Information type"
          options={ITEM_TYPE_OPTIONS}
          value={form.type}
          onChange={(event) => setForm((prev) => ({ ...prev, type: event.target.value }))}
        />
        {errors.type && <span className={styles.fieldError}>{errors.type}</span>}

        <Input
          label={`Title (${form.title.length}/150)`}
          maxLength={150}
          placeholder="e.g. Orange Rainfall Warning"
          value={form.title}
          error={errors.title}
          onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
        />

        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel} htmlFor="quick-advisory-body">
            Message
          </label>
          <textarea
            id="quick-advisory-body"
            rows={5}
            placeholder="Write the full announcement, advisory, or emergency alert details…"
            value={form.body}
            onChange={(event) => setForm((prev) => ({ ...prev, body: event.target.value }))}
            className={`${styles.textarea} ${errors.body ? styles.textareaInvalid : ""}`.trim()}
          />
          {errors.body && <span className={styles.fieldError}>{errors.body}</span>}
        </div>

        <div className={styles.modalActions}>
          <Button variant="secondary" disabled={Boolean(savingMode)} onClick={handleClose}>
            Cancel
          </Button>
          <Button
            variant="secondary"
            loading={savingMode === "draft"}
            disabled={Boolean(savingMode)}
            onClick={() => submitItem(false)}
          >
            {savingMode === "draft" ? "Saving…" : "Save as draft"}
          </Button>
          <Button
            type="submit"
            variant="primary"
            loading={savingMode === "publish"}
            disabled={Boolean(savingMode)}
          >
            {savingMode === "publish" ? "Publishing…" : "Publish now"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
