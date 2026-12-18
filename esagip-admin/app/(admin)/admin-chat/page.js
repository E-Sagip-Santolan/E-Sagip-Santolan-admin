"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import Badge from "@/components/Badge";
import Button from "@/components/Button";
import Card from "@/components/Card";
import { getAdminChatPeers, getAdminChats, isAbortError, postAdminChat } from "@/lib/api";
import { can } from "@/lib/auth";
import { getCached, makeCacheKey, setCached } from "@/lib/cache";
import { formatDateTime } from "@/lib/rbac";
import styles from "./page.module.css";

const CHANNELS = [
  { id: "general", label: "General Channel" },
  { id: "dm", label: "Direct Messages (PM)" },
  { id: "announcement", label: "Announcements" },
];

export default function AdminChatPage() {
  const { user } = useAuth();
  const canAnnounce = useMemo(
    () =>
      can("superadmin_only", user) ||
      can("community_publishing", user) ||
      can("operation_management", user),
    [user],
  );

  const [channel, setChannel] = useState("general");
  const [peers, setPeers] = useState([]);
  const [selectedPeerId, setSelectedPeerId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const requestSeqRef = useRef(0);
  const activeAbortRef = useRef(null);

  useEffect(() => {
    let active = true;
    const CHAT_CACHE_TTL_MS = 15 * 60 * 1000;
    const cachedPeers = getCached("admin-chat-peers", { allowStale: true });
    if (Array.isArray(cachedPeers) && cachedPeers.length > 0) {
      Promise.resolve().then(() => {
        if (!active) return;
        setPeers(cachedPeers);
        setSelectedPeerId((prev) => prev ?? cachedPeers[0].id);
      });
    }
    getAdminChatPeers()
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res?.data) ? res.data : [];
        setPeers(list);
        setCached("admin-chat-peers", list, CHAT_CACHE_TTL_MS);
        if (list.length > 0) {
          setSelectedPeerId((prev) => prev ?? list[0].id);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const loadMessages = useCallback(
    async ({ silent = false } = {}) => {
      activeAbortRef.current?.abort();
      const seq = ++requestSeqRef.current;

      if (channel === "dm" && !selectedPeerId) {
        await Promise.resolve();
        if (seq !== requestSeqRef.current) return;
        setMessages([]);
        setLoading(false);
        return;
      }

      const CHAT_CACHE_TTL_MS = 15 * 60 * 1000;
      const cacheKey = makeCacheKey("admin-chat", {
        channel,
        recipient_id: channel === "dm" ? selectedPeerId : null,
      });
      const cached = getCached(cacheKey, { allowStale: true });
      if (Array.isArray(cached)) {
        await Promise.resolve();
        if (seq !== requestSeqRef.current) return;
        setMessages(cached);
        setLoading(false);
      } else if (!silent) {
        await Promise.resolve();
        if (seq !== requestSeqRef.current) return;
        setLoading(true);
      }

      const controller = new AbortController();
      activeAbortRef.current = controller;
      setError("");
      try {
        const res = await getAdminChats({
          channel,
          recipient_id: channel === "dm" ? selectedPeerId : null,
          signal: controller.signal,
        });
        if (seq !== requestSeqRef.current) return;
        const rows = Array.isArray(res?.data) ? res.data : [];
        setMessages(rows);
        setCached(cacheKey, rows, CHAT_CACHE_TTL_MS);
      } catch (err) {
        if (isAbortError(err) || seq !== requestSeqRef.current) return;
        if (!Array.isArray(cached)) {
          setError(err instanceof Error ? err.message : "Unable to load admin chat.");
        }
      } finally {
        if (seq === requestSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [channel, selectedPeerId],
  );

  useEffect(() => {
    let active = true;
    (async () => {
      if (!active) return;
      await loadMessages();
    })();
    const timer = setInterval(() => {
      if (active) loadMessages({ silent: true });
    }, 15000);
    return () => {
      active = false;
      activeAbortRef.current?.abort();
      clearInterval(timer);
    };
  }, [loadMessages]);

  function handleSelectChannel(nextChannel) {
    if (nextChannel === channel) return;
    activeAbortRef.current?.abort();
    requestSeqRef.current += 1;
    const cached = getCached(
      makeCacheKey("admin-chat", {
        channel: nextChannel,
        recipient_id: nextChannel === "dm" ? selectedPeerId : null,
      }),
      { allowStale: true },
    );
    setMessages(Array.isArray(cached) ? cached : []);
    setError("");
    setLoading(!Array.isArray(cached));
    setChannel(nextChannel);
  }

  function handleSelectPeer(peerId) {
    if (String(peerId) === String(selectedPeerId)) return;
    activeAbortRef.current?.abort();
    requestSeqRef.current += 1;
    const cached = getCached(
      makeCacheKey("admin-chat", { channel: "dm", recipient_id: peerId }),
      { allowStale: true },
    );
    setMessages(Array.isArray(cached) ? cached : []);
    setError("");
    setLoading(!Array.isArray(cached));
    setSelectedPeerId(peerId);
  }

  async function handleSend(event) {
    event.preventDefault();
    const text = draft.trim();
    if (!text) {
      setError("Enter a message before sending.");
      return;
    }
    if (channel === "dm" && !selectedPeerId) {
      setError("Select an administrator to message.");
      return;
    }

    setSending(true);
    setError("");
    try {
      const res = await postAdminChat({
        message: text,
        channel,
        recipient_id: channel === "dm" ? selectedPeerId : null,
      });
      if (res?.data) {
        setMessages((prev) => {
          const next = [...prev, res.data];
          setCached(
            makeCacheKey("admin-chat", {
              channel,
              recipient_id: channel === "dm" ? selectedPeerId : null,
            }),
            next,
          );
          return next;
        });
      }
      setDraft("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to send message.");
    } finally {
      setSending(false);
    }
  }

  const selectedPeer = peers.find((p) => String(p.id) === String(selectedPeerId)) || null;
  const canCompose = channel !== "announcement" || canAnnounce;

  const cardTitle =
    channel === "announcement"
      ? "Coordinator Announcements"
      : channel === "dm"
        ? selectedPeer
          ? `Direct Message — ${selectedPeer.name}`
          : "Direct Messages (PM)"
        : "General Coordinator Channel";

  const cardSubtitle =
    channel === "announcement"
      ? "Official updates posted by Superadmin and authorized announcement coordinators."
      : channel === "dm"
        ? "Private 1-on-1 messages visible only to you and the selected administrator."
        : "Shared shift and operations coordination channel for all Barangay Santolan admins.";

  return (
    <div className={styles.page}>
      <div className={styles.topBar}>
        <div className={styles.tabs} role="tablist" aria-label="Admin chat channels">
          {CHANNELS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={channel === item.id}
              className={`${styles.tabBtn} ${channel === item.id ? styles.tabBtnActive : ""}`}
              onClick={() => handleSelectChannel(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <Button type="button" variant="secondary" loading={loading} onClick={() => loadMessages()}>
          Refresh
        </Button>
      </div>

      <div className={channel === "dm" ? styles.layout : styles.layoutSingle}>
        {channel === "dm" && (
          <Card title="Administrators" subtitle="Select a teammate for private PMs">
            <div className={styles.peerList}>
              {peers.length === 0 ? (
                <p className={styles.emptyText}>No other active administrators found.</p>
              ) : (
                peers.map((peer) => {
                  const active = String(peer.id) === String(selectedPeerId);
                  return (
                    <button
                      key={peer.id}
                      type="button"
                      className={`${styles.peerBtn} ${active ? styles.peerBtnActive : ""}`}
                      onClick={() => handleSelectPeer(peer.id)}
                    >
                      <strong>{peer.name}</strong>
                      <small>{peer.role} · {peer.email}</small>
                    </button>
                  );
                })
              )}
            </div>
          </Card>
        )}

        <Card title={cardTitle} subtitle={cardSubtitle}>
          <div className={styles.chatBox}>
            {error && (
              <div className={styles.errorBanner} role="alert">
                {error}
              </div>
            )}

            <div className={styles.feed}>
              {loading ? (
                <p className={styles.emptyText}>Loading messages…</p>
              ) : messages.length === 0 ? (
                <p className={styles.emptyText}>
                  {channel === "dm" && !selectedPeer
                    ? "Select an administrator on the left to start a private conversation."
                    : "No messages here yet."}
                </p>
              ) : (
                messages.map((msg) => {
                  const isSelf = user?.id && String(msg.sender_id) === String(user.id);
                  const cls = [
                    styles.msg,
                    isSelf ? styles.msgSelf : "",
                    channel === "announcement" ? styles.msgAnnouncement : "",
                  ]
                    .filter(Boolean)
                    .join(" ");

                  return (
                    <div key={msg.id} className={cls}>
                      <div className={styles.msgHead}>
                        <div className={styles.msgSender}>
                          <strong>{msg.sender_name || "Admin"}</strong>
                          <Badge variant={msg.sender_role === "Superadmin" ? "primary" : "neutral"}>
                            {msg.sender_role || "Admin"}
                          </Badge>
                          {channel === "announcement" && <Badge variant="warning">Announcement</Badge>}
                        </div>
                        <span className={styles.msgTime}>{formatDateTime(msg.created_at)}</span>
                      </div>
                      <p className={styles.msgBody}>{msg.message}</p>
                    </div>
                  );
                })
              )}
            </div>

            {canCompose ? (
              <form className={styles.composer} onSubmit={handleSend}>
                <input
                  type="text"
                  className={styles.input}
                  placeholder={
                    channel === "announcement"
                      ? "Post an official announcement to all administrators…"
                      : channel === "dm" && selectedPeer
                        ? `Send a private message to ${selectedPeer.name}…`
                        : "Write a message to fellow administrators…"
                  }
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  disabled={sending || (channel === "dm" && !selectedPeer)}
                />
                <Button
                  type="submit"
                  loading={sending}
                  disabled={channel === "dm" && !selectedPeer}
                >
                  {sending ? "Sending…" : channel === "announcement" ? "Announce" : "Send"}
                </Button>
              </form>
            ) : (
              <div className={styles.readOnlyBanner}>
                Only Superadmins and administrators with <strong>Community Publishing</strong> or{" "}
                <strong>Operation Management</strong> permission can post announcements.
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
