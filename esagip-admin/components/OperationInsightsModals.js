"use client";

import { useEffect, useState } from "react";
import Badge from "@/components/Badge";
import Button from "@/components/Button";
import Icon from "@/components/Icon";
import Modal from "@/components/Modal";
import { useToast } from "@/components/ToastProvider";
import {
  getOperationMessages,
  getRecommendedVolunteers,
  postOperationMessage,
} from "@/lib/api";
import { formatAvailability, formatDateTime, getInitials } from "@/lib/rbac";
import styles from "./OperationInsightsModals.module.css";

export function RecommendedVolunteersModal({ operation, onClose }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [ranked, setRanked] = useState([]);
  const [skillGaps, setSkillGaps] = useState([]);

  useEffect(() => {
    if (!operation) return undefined;
    let active = true;
    async function loadRecommended() {
      await Promise.resolve();
      if (!active) return;
      setLoading(true);
      setError("");
      try {
        const res = await getRecommendedVolunteers(operation.id);
        if (!active) return;
        setRanked(Array.isArray(res?.data) ? res.data : []);
        setSkillGaps(Array.isArray(res?.meta?.skill_gaps) ? res.meta.skill_gaps : []);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Unable to load MCDA volunteer matches.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadRecommended();
    return () => {
      active = false;
    };
  }, [operation]);

  return (
    <Modal
      open={Boolean(operation)}
      onClose={onClose}
      title={operation ? `Smart Match (MCDA) · ${operation.title}` : "Smart Match"}
      subtitle="Weighted ranking: Skill Match (40%) + Sitio Proximity (25%) + Reliability (20%) + Workload Balance (15%)"
      icon={<Icon name="users" />}
      size="wide"
    >
      <div className={styles.stack}>
        {skillGaps.length > 0 && (
          <div className={styles.warnBanner} role="status">
            <strong>Skill-Gap Alert:</strong> No standby volunteers currently cover{" "}
            {skillGaps.join(", ")}. Consider cross-zone outreach or adjusting required skills.
          </div>
        )}

        {error && (
          <div className={styles.errorBanner} role="alert">
            {error}
          </div>
        )}

        {loading ? (
          <p className={styles.muted}>Computing MCDA volunteer suitability scores…</p>
        ) : ranked.length === 0 ? (
          <p className={styles.muted}>No active approved volunteers found to rank for this operation.</p>
        ) : (
          <div className={styles.rankedList}>
            {ranked.map((vol, idx) => (
              <div key={vol.user_id || vol.id || idx} className={styles.rankedRow}>
                <div className={styles.rankedLeft}>
                  <span className={styles.rankIndex}>#{idx + 1}</span>
                  <span className={styles.avatar}>{getInitials(vol.name)}</span>
                  <div className={styles.volMeta}>
                    <div className={styles.nameLine}>
                      <strong>{vol.name}</strong>
                      {vol.readiness_tier && <Badge variant="primary">{vol.readiness_tier}</Badge>}
                      {vol.availability && (
                        <Badge variant={vol.availability === "available" ? "success" : "neutral"}>
                          {formatAvailability(vol.availability)}
                        </Badge>
                      )}
                    </div>
                    <small>{vol.address_area || "Barangay Santolan"} · {vol.contact_number || vol.email}</small>
                    {Array.isArray(vol.skills) && vol.skills.length > 0 && (
                      <div className={styles.chipRow}>
                        {vol.skills.map((s) => (
                          <span key={s.id || s.name} className={styles.chip}>{s.name}</span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <div className={styles.scoreCol}>
                  <strong className={styles.matchScore}>{vol.match_score ?? 0}% Match</strong>
                  {vol.breakdown && (
                    <small className={styles.breakdown}>
                      Skill {vol.breakdown.skill_match}% · Zone {vol.breakdown.proximity}% · Rel {vol.breakdown.reliability}% · Load {vol.breakdown.workload_balance}%
                    </small>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className={styles.modalActions}>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function OperationTeamChatModal({ operation, onClose }) {
  const { showToast } = useToast();
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [isLocked, setIsLocked] = useState(false);
  const [draft, setDraft] = useState("");
  const [pinAnnouncement, setPinAnnouncement] = useState(false);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!operation) return undefined;
    let active = true;
    async function loadMessages() {
      await Promise.resolve();
      if (!active) return;
      setLoading(true);
      setError("");
      setDraft("");
      setPinAnnouncement(false);

      const displayStatus = operation.display_status || operation.status;
      const locallyLocked = displayStatus === "completed" || displayStatus === "cancelled";

      try {
        const res = await getOperationMessages(operation.id);
        if (!active) return;
        setMessages(Array.isArray(res?.data) ? res.data : []);
        setIsLocked(Boolean(res?.meta?.is_locked ?? locallyLocked));
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Unable to load operation team chat.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadMessages();
    return () => {
      active = false;
    };
  }, [operation]);

  async function handleSend(event) {
    event.preventDefault();
    if (!operation || isLocked) return;
    if (!draft.trim()) {
      setError("Enter a message or coordinator announcement before sending.");
      return;
    }

    setSending(true);
    setError("");
    try {
      const res = await postOperationMessage(operation.id, {
        message: draft.trim(),
        is_pinned: pinAnnouncement,
      });
      if (res?.data) {
        setMessages((prev) => [...prev, res.data]);
      }
      setDraft("");
      setPinAnnouncement(false);
      showToast({
        message: pinAnnouncement ? "Pinned announcement posted." : "Message posted to operation team chat.",
        variant: "success",
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to post message.");
    } finally {
      setSending(false);
    }
  }

  const pinnedMessages = messages.filter((m) => m.is_pinned);

  return (
    <Modal
      open={Boolean(operation)}
      onClose={onClose}
      title={operation ? `Team Chat · ${operation.title}` : "Team Chat"}
      subtitle="Scoped to signed-up operation volunteers & coordinators. Automatically locks read-only when the operation ends."
      icon={<Icon name="community" />}
      size="wide"
    >
      <div className={styles.stack}>
        {isLocked && (
          <div className={styles.warnBanner} role="status">
            <strong>Read-Only Archive:</strong> This operation has ended or been cancelled. Team chat is automatically locked.
          </div>
        )}

        {pinnedMessages.length > 0 && (
          <div className={styles.pinnedBox}>
            <span className={styles.pinnedEyebrow}>PINNED COORDINATOR ANNOUNCEMENTS</span>
            {pinnedMessages.map((pm) => (
              <div key={`pin-${pm.id}`} className={styles.pinnedItem}>
                <strong>{pm.sender_name || "Coordinator"}:</strong> {pm.message}
              </div>
            ))}
          </div>
        )}

        {error && (
          <div className={styles.errorBanner} role="alert">
            {error}
          </div>
        )}

        <div className={styles.threadBox}>
          {loading ? (
            <p className={styles.muted}>Loading operation messages…</p>
          ) : messages.length === 0 ? (
            <p className={styles.muted}>No messages yet for this operation.</p>
          ) : (
            messages.map((msg) => (
              <div key={msg.id} className={styles.msgCard}>
                <div className={styles.msgHeader}>
                  <div>
                    <strong>{msg.sender_name || "User"}</strong>{" "}
                    <Badge variant={msg.sender_role === "Coordinator" ? "primary" : "neutral"}>
                      {msg.sender_role || "Volunteer"}
                    </Badge>
                    {msg.is_pinned && <Badge variant="warning">Pinned</Badge>}
                  </div>
                  <small>{msg.created_at ? formatDateTime(msg.created_at) : ""}</small>
                </div>
                <p className={styles.msgBody}>{msg.message}</p>
              </div>
            ))
          )}
        </div>

        {!isLocked && (
          <form className={styles.chatForm} onSubmit={handleSend}>
            <textarea
              className={styles.textarea}
              rows={2}
              maxLength={1000}
              placeholder="Send an update or safety reminder to signed-up volunteers…"
              value={draft}
              disabled={sending}
              onChange={(e) => {
                setDraft(e.target.value);
                if (error) setError("");
              }}
            />
            <div className={styles.chatFooter}>
              <label className={styles.pinCheck}>
                <input
                  type="checkbox"
                  checked={pinAnnouncement}
                  disabled={sending}
                  onChange={(e) => setPinAnnouncement(e.target.checked)}
                />
                <span>Pin as coordinator announcement</span>
              </label>
              <div className={styles.modalActions}>
                <Button variant="secondary" onClick={onClose} disabled={sending}>
                  Close
                </Button>
                <Button type="submit" loading={sending}>
                  {sending ? "Sending…" : "Send message"}
                </Button>
              </div>
            </div>
          </form>
        )}

        {isLocked && (
          <div className={styles.modalActions}>
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
}
