"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import Badge from "@/components/Badge";
import Button from "@/components/Button";
import Card from "@/components/Card";
import Icon from "@/components/Icon";
import Modal from "@/components/Modal";
import NoAccess from "@/components/NoAccess";
import { useToast } from "@/components/ToastProvider";
import { getCmsSettings, updateCmsSettings } from "@/lib/api";
import { can } from "@/lib/auth";
import styles from "./page.module.css";

const GROUPS = [
  { id: "branding", label: "Branding" },
  { id: "letters", label: "Letters & Certificates" },
  { id: "legal", label: "Privacy & Safety Copy" },
  { id: "rules", label: "Operational Rules" },
];

const EMBED_PAGES = [
  { path: "/dashboard", label: "Dashboard" },
  { path: "/volunteers", label: "Volunteers" },
  { path: "/operations", label: "Operations" },
  { path: "/attendance", label: "Attendance" },
  { path: "/community", label: "Community" },
  { path: "/reports", label: "Reports" },
  { path: "/admin-chat", label: "Admin Chat" },
  { path: "/signin", label: "Sign In" },
  { path: "/about", label: "About us" },
  { path: "/privacy", label: "Data privacy" },
  { path: "/terms", label: "Terms" },
  { path: "/contact", label: "Contact us" },
  { path: "/help", label: "Help / FAQ" },
];

export default function CmsSettingsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isSuperadmin = can("superadmin_only", user);

  const [activeGroup, setActiveGroup] = useState("branding");
  const [items, setItems] = useState([]);
  const [draftValues, setDraftValues] = useState({});
  const [focusedKey, setFocusedKey] = useState(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewMode, setPreviewMode] = useState("embed"); // "embed" | "fields"
  const [embedPath, setEmbedPath] = useState("/dashboard");
  const [embedViewport, setEmbedViewport] = useState("desktop"); // "desktop" | "mobile"
  const [selectedEmbedField, setSelectedEmbedField] = useState(null); // { type: "setting" | "text", key, label, originalText }
  const iframeRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    if (!isSuperadmin) return undefined;
    let active = true;
    (async () => {
      try {
        const res = await getCmsSettings();
        if (!active) return;
        const rows = Array.isArray(res?.data) ? res.data : [];
        setItems(rows);
        const initial = {};
        rows.forEach((row) => {
          initial[row.key] = row.value ?? "";
        });
        setDraftValues(initial);
        setError("");
      } catch (err) {
        if (active) {
          setError(err?.message || "Unable to load CMS settings.");
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [isSuperadmin]);

  const dirtyEntries = useMemo(() => {
    return items
      .filter((item) => (draftValues[item.key] ?? "") !== (item.value ?? ""))
      .map((item) => ({ key: item.key, value: draftValues[item.key] ?? "" }));
  }, [items, draftValues]);

  const dirtyKeySet = useMemo(
    () => new Set(dirtyEntries.map((entry) => entry.key)),
    [dirtyEntries],
  );

  const groupItems = useMemo(
    () => items.filter((item) => item.group === activeGroup),
    [items, activeGroup],
  );

  function pushDraftToEmbed() {
    if (typeof window === "undefined") return;
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      { type: "esagip:cms-preview", values: draftValues },
      window.location.origin,
    );
  }

  useEffect(() => {
    if (!previewOpen || previewMode !== "embed") return;
    pushDraftToEmbed();
  });

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    function handleFrameMessage(event) {
      if (event.origin !== window.location.origin) return;
      if (event.data?.type === "esagip:cms-select" && event.data.field) {
        const key = event.data.field;
        const matched = items.find((item) => item.key === key);
        setSelectedEmbedField({
          type: "setting",
          key,
          label: matched?.label || event.data.label || key,
        });
        setFocusedKey(key);
        setDraftValues((prev) =>
          prev[key] !== undefined ? prev : { ...prev, [key]: event.data.value ?? "" },
        );
      } else if (event.data?.type === "esagip:cms-select-text" && event.data.originalText) {
        setSelectedEmbedField({
          type: "text",
          key: "ui_text_overrides",
          label: "Portal Text Override",
          originalText: event.data.originalText,
        });
      }
    }
    window.addEventListener("message", handleFrameMessage);
    return () => window.removeEventListener("message", handleFrameMessage);
  }, [items]);

  if (!isSuperadmin) {
    return (
      <NoAccess
        title="Superadmin CMS access required"
        description="Only Superadmin accounts can customize organization branding, letters, certificate wording, and privacy notices."
      />
    );
  }

  function handleChange(key, value) {
    setDraftValues((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function handleResetDraft() {
    const reset = {};
    items.forEach((row) => {
      reset[row.key] = row.value ?? "";
    });
    setDraftValues(reset);
    setFieldErrors({});
  }

  async function handleSave(event) {
    event.preventDefault();
    if (!dirtyEntries.length) {
      showToast({ message: "No changes to save.", variant: "info" });
      return;
    }

    setSaving(true);
    setError("");
    setFieldErrors({});
    try {
      const res = await updateCmsSettings(dirtyEntries);
      const updated = Array.isArray(res?.data) ? res.data : [];
      if (updated.length) {
        setItems(updated);
        const synced = {};
        updated.forEach((row) => {
          synced[row.key] = row.value ?? "";
        });
        setDraftValues(synced);
      }
      showToast({ message: res?.message || "CMS settings updated.", variant: "success" });
    } catch (err) {
      const mapped = {};
      if (err?.errors && typeof err.errors === "object") {
        Object.entries(err.errors).forEach(([errKey, messages]) => {
          const match = /^settings\.(\d+)\./.exec(errKey);
          if (match) {
            const idx = Number(match[1]);
            const targetKey = dirtyEntries[idx]?.key;
            if (targetKey && Array.isArray(messages) && messages[0]) {
              mapped[targetKey] = messages[0];
            }
          }
        });
      }
      setFieldErrors(mapped);
      setError(err?.message || "Unable to save CMS settings.");
    } finally {
      setSaving(false);
    }
  }

  function hlClass(key) {
    if (focusedKey === key) return `${styles.hlBox} ${styles.hlFocused}`;
    if (dirtyKeySet.has(key)) return `${styles.hlBox} ${styles.hlChanged}`;
    return styles.hlBox;
  }

  function getUiTextOverrides() {
    try {
      const parsed = JSON.parse(draftValues.ui_text_overrides || "{}");
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }

  function handleUiTextOverrideChange(originalText, nextText) {
    const current = getUiTextOverrides();
    const updated = { ...current };
    if (!nextText || nextText === originalText) {
      delete updated[originalText];
    } else {
      updated[originalText] = nextText;
    }
    handleChange("ui_text_overrides", JSON.stringify(updated));
  }

  const orgName = draftValues.org_name || "Barangay Santolan BDRRMC";
  const tagline = draftValues.app_tagline || "Where Help Meets Hope";
  const orgAddress = draftValues.org_address || "Barangay Santolan Hall, Pasig City";
  const hotline = draftValues.org_hotline || "(02) 8551 5409";
  const primaryColor = /^#[0-9A-Fa-f]{6}$/.test(draftValues.primary_color || "")
    ? draftValues.primary_color
    : "#246BFD";
  const certTitle = draftValues.certificate_title || "Service-Hour E-Certificate";
  const certBody = (
    draftValues.certificate_body_template ||
    "This certifies that {name} ({code}) has rendered {hours} confirmed volunteer hours across {operations} operations."
  )
    .replaceAll("{name}", "Maria Santos")
    .replaceAll("{code}", "ESG-000014")
    .replaceAll("{hours}", "12.50")
    .replaceAll("{operations}", "3");

  return (
    <div className={styles.page} data-cms-no-override="true">
      <div className={styles.topBar}>
        <div className={styles.tabs} role="tablist" aria-label="CMS setting groups">
          {GROUPS.map((group) => (
            <button
              key={group.id}
              type="button"
              role="tab"
              aria-selected={activeGroup === group.id}
              className={`${styles.tabBtn} ${activeGroup === group.id ? styles.tabBtnActive : ""}`}
              onClick={() => setActiveGroup(group.id)}
            >
              {group.label}
            </button>
          ))}
        </div>

        <div className={styles.actions}>
          {dirtyEntries.length > 0 && (
            <Badge variant="warning">{dirtyEntries.length} unsaved change(s)</Badge>
          )}
          <Button
            type="button"
            variant="secondary"
            disabled={loading}
            onClick={() => setPreviewOpen(true)}
          >
            Live Preview
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={!dirtyEntries.length || saving}
            onClick={handleResetDraft}
          >
            Discard
          </Button>
          <Button
            type="button"
            loading={saving}
            disabled={!dirtyEntries.length || loading}
            onClick={handleSave}
          >
            {saving ? "Saving…" : "Save Changes"}
          </Button>
        </div>
      </div>

      {error && (
        <div className={styles.errorBanner} role="alert">
          {error}
        </div>
      )}

      <Card
        title={GROUPS.find((g) => g.id === activeGroup)?.label || "Settings"}
        subtitle="Edit any field below, then click Live Preview to see your changes highlighted in context."
      >
        {loading ? (
          <p className={styles.hintText}>Loading CMS settings…</p>
        ) : (
          <form className={styles.fieldList} onSubmit={handleSave}>
            {groupItems.map((item) => {
              const value = draftValues[item.key] ?? "";
              const fieldErr = fieldErrors[item.key];
              const isDirty = dirtyKeySet.has(item.key);
              const isFocused = focusedKey === item.key;
              const fieldCls = `${styles.field} ${isFocused ? styles.fieldFocused : isDirty ? styles.fieldDirty : ""}`.trim();

              return (
                <div key={item.key} className={fieldCls}>
                  <div className={styles.labelRow}>
                    <div className={styles.labelLeft}>
                      <label htmlFor={`cms-${item.key}`} className={styles.label}>
                        {item.label}
                      </label>
                      {isDirty && <Badge variant="warning">Edited</Badge>}
                      {isFocused && <Badge variant="primary">Editing</Badge>}
                    </div>
                    <span className={styles.keyTag}>{item.key}</span>
                  </div>

                  {item.value_type === "textarea" ? (
                    <textarea
                      id={`cms-${item.key}`}
                      className={styles.textarea}
                      value={value}
                      onFocus={() => setFocusedKey(item.key)}
                      onChange={(e) => handleChange(item.key, e.target.value)}
                    />
                  ) : item.value_type === "color" ? (
                    <div className={styles.colorRow}>
                      <input
                        type="color"
                        aria-label={`${item.label} color picker`}
                        className={styles.colorPicker}
                        value={/^#[0-9A-Fa-f]{6}$/.test(value) ? value : "#246BFD"}
                        onFocus={() => setFocusedKey(item.key)}
                        onChange={(e) => handleChange(item.key, e.target.value.toUpperCase())}
                      />
                      <input
                        id={`cms-${item.key}`}
                        type="text"
                        className={styles.input}
                        value={value}
                        maxLength={7}
                        onFocus={() => setFocusedKey(item.key)}
                        onChange={(e) => handleChange(item.key, e.target.value)}
                      />
                    </div>
                  ) : item.value_type === "integer" ? (
                    <input
                      id={`cms-${item.key}`}
                      type="number"
                      min={1}
                      max={3650}
                      className={styles.input}
                      value={value}
                      onFocus={() => setFocusedKey(item.key)}
                      onChange={(e) => handleChange(item.key, e.target.value)}
                    />
                  ) : (
                    <input
                      id={`cms-${item.key}`}
                      type="text"
                      className={styles.input}
                      value={value}
                      onFocus={() => setFocusedKey(item.key)}
                      onChange={(e) => handleChange(item.key, e.target.value)}
                    />
                  )}

                  {fieldErr && <span className={styles.fieldError}>{fieldErr}</span>}
                </div>
              );
            })}
          </form>
        )}
      </Card>

      <Modal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title={`Live Preview — ${previewMode === "embed" ? (EMBED_PAGES.find((p) => p.path === embedPath)?.label || embedPath) : (GROUPS.find((g) => g.id === activeGroup)?.label || "CMS")}`}
        subtitle={
          previewMode === "embed"
            ? "Actual embedded page preview with your live unsaved CMS edits applied."
            : "Highlighted boxes show the exact fields you edited (amber) or last focused (blue)."
        }
        icon={<Icon name="community" />}
        size="wide"
      >
        <div className={styles.previewModalBody}>
          <div className={styles.previewLegend}>
            <div className={styles.tabs}>
              <button
                type="button"
                className={`${styles.tabBtn} ${previewMode === "embed" ? styles.tabBtnActive : ""}`}
                onClick={() => setPreviewMode("embed")}
              >
                Live Page Embed
              </button>
              <button
                type="button"
                className={`${styles.tabBtn} ${previewMode === "fields" ? styles.tabBtnActive : ""}`}
                onClick={() => setPreviewMode("fields")}
              >
                Field Highlights
              </button>
            </div>
            <span>
              {dirtyEntries.length
                ? `${dirtyEntries.length} pending change(s)`
                : "Synced with saved CMS"}
            </span>
          </div>

          {previewMode === "embed" ? (
            <div className={styles.embedWrap}>
              <div className={styles.embedToolbar}>
                <div className={styles.embedPages} role="tablist" aria-label="Select page to preview">
                  {EMBED_PAGES.map((pg) => (
                    <button
                      key={pg.path}
                      type="button"
                      role="tab"
                      aria-selected={embedPath === pg.path}
                      className={`${styles.embedPageBtn} ${embedPath === pg.path ? styles.embedPageBtnActive : ""}`}
                      onClick={() => setEmbedPath(pg.path)}
                    >
                      {pg.label}
                    </button>
                  ))}
                </div>
                <div className={styles.embedControls}>
                  <button
                    type="button"
                    className={`${styles.embedPageBtn} ${embedViewport === "desktop" ? styles.embedPageBtnActive : ""}`}
                    onClick={() => setEmbedViewport("desktop")}
                  >
                    Desktop
                  </button>
                  <button
                    type="button"
                    className={`${styles.embedPageBtn} ${embedViewport === "mobile" ? styles.embedPageBtnActive : ""}`}
                    onClick={() => setEmbedViewport("mobile")}
                  >
                    Mobile
                  </button>
                  <a
                    href={embedPath}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.embedOpenLink}
                  >
                    Open ↗
                  </a>
                </div>
              </div>

              <div className={styles.embedQuickBar}>
                {selectedEmbedField ? (
                  <div className={styles.embedQuickEditor}>
                    <div className={styles.embedQuickHeader}>
                      <strong>Editing: {selectedEmbedField.label}</strong>
                      <code>
                        {selectedEmbedField.type === "text"
                          ? selectedEmbedField.originalText
                          : selectedEmbedField.key}
                      </code>
                      {selectedEmbedField.type === "text" && (
                        <button
                          type="button"
                          className={styles.embedQuickClose}
                          onClick={() => handleUiTextOverrideChange(selectedEmbedField.originalText, "")}
                        >
                          Reset default
                        </button>
                      )}
                      <button
                        type="button"
                        className={styles.embedQuickClose}
                        onClick={() => setSelectedEmbedField(null)}
                      >
                        Done
                      </button>
                    </div>
                    {selectedEmbedField.type === "text" ? (
                      <input
                        type="text"
                        className={styles.embedQuickInput}
                        value={
                          getUiTextOverrides()[selectedEmbedField.originalText] ??
                          selectedEmbedField.originalText
                        }
                        onChange={(e) =>
                          handleUiTextOverrideChange(selectedEmbedField.originalText, e.target.value)
                        }
                        placeholder="Enter replacement text…"
                      />
                    ) : (
                      <input
                        type="text"
                        className={styles.embedQuickInput}
                        value={draftValues[selectedEmbedField.key] ?? ""}
                        onChange={(e) => handleChange(selectedEmbedField.key, e.target.value)}
                        placeholder={`Enter text for ${selectedEmbedField.label}…`}
                      />
                    )}
                  </div>
                ) : (
                  <p className={styles.hintText}>
                    Tip: Click any text inside the preview below (Dashboard, Operations, Sign In, etc.) to edit it live for all Admin &amp; Superadmin accounts.
                  </p>
                )}
              </div>

              <div className={styles.embedStage}>
                <iframe
                  ref={iframeRef}
                  key={embedPath}
                  src={`${embedPath}?cms_preview=1`}
                  title={`Live preview of ${embedPath}`}
                  className={`${styles.embedFrame} ${embedViewport === "mobile" ? styles.embedFrameMobile : ""}`}
                  onLoad={pushDraftToEmbed}
                />
              </div>
            </div>
          ) : (
            <>
              <div className={styles.tabs}>
                {GROUPS.map((group) => (
                  <button
                    key={group.id}
                    type="button"
                    className={`${styles.tabBtn} ${activeGroup === group.id ? styles.tabBtnActive : ""}`}
                    onClick={() => setActiveGroup(group.id)}
                  >
                    {group.label}
                  </button>
                ))}
              </div>

          {activeGroup === "branding" && (
            <div className={styles.brandPreview} style={{ background: primaryColor }}>
              <div className={hlClass("org_name")}>
                <strong>{orgName}</strong>
              </div>
              <div className={hlClass("app_tagline")}>
                <span>{tagline}</span>
              </div>
              <div className={hlClass("org_address")}>
                <small>Address: {orgAddress}</small>
              </div>
              <div className={hlClass("org_hotline")}>
                <small>Hotline: {hotline}</small>
              </div>
              <div className={hlClass("primary_color")}>
                <small>Theme Accent: {primaryColor}</small>
              </div>
            </div>
          )}

          {activeGroup === "letters" && (
            <>
              <div className={styles.certPreview}>
                <small>{orgName.toUpperCase()}</small>
                <h4 className={hlClass("certificate_title")}>{certTitle}</h4>
                <p className={hlClass("certificate_body_template")}>{certBody}</p>
                <div className={styles.certSignatory}>
                  <strong className={hlClass("certificate_signatory_name")}>
                    {draftValues.certificate_signatory_name || "Coordinator"}
                  </strong>
                  <span className={hlClass("certificate_signatory_title")}>
                    {draftValues.certificate_signatory_title || "DRRMO"}
                  </span>
                </div>
              </div>

              <div className={styles.previewGrid}>
                <div className={styles.previewCard}>
                  <h4>Admin Welcome Email</h4>
                  <p className={hlClass("admin_welcome_subject")}>
                    <strong>Subject:</strong> {draftValues.admin_welcome_subject || "—"}
                  </p>
                  <p className={hlClass("admin_welcome_body")}>
                    {draftValues.admin_welcome_body || "—"}
                  </p>
                </div>
                <div className={styles.previewCard}>
                  <h4>Volunteer Approval &amp; Rejection</h4>
                  <p className={hlClass("volunteer_approved_message")}>
                    <strong>Approved:</strong> {draftValues.volunteer_approved_message || "—"}
                  </p>
                  <p className={hlClass("volunteer_rejected_default")}>
                    <strong>Default Reject Note:</strong> {draftValues.volunteer_rejected_default || "—"}
                  </p>
                </div>
              </div>
            </>
          )}

          {activeGroup === "legal" && (
            <div className={styles.previewGrid}>
              <div className={styles.previewCard}>
                <h4>Data Privacy Notice (English)</h4>
                <p className={hlClass("privacy_notice_en")}>
                  {draftValues.privacy_notice_en || "—"}
                </p>
              </div>
              <div className={styles.previewCard}>
                <h4>Data Privacy Notice (Filipino)</h4>
                <p className={hlClass("privacy_notice_fil")}>
                  {draftValues.privacy_notice_fil || "—"}
                </p>
              </div>
              <div className={styles.previewCard}>
                <h4>Default Safety Reminder</h4>
                <p className={hlClass("safety_reminder_default")}>
                  {draftValues.safety_reminder_default || "—"}
                </p>
              </div>
              <div className={styles.previewCard}>
                <h4>E-Sagip Guide Welcome</h4>
                <p className={hlClass("guide_welcome_message")}>
                  {draftValues.guide_welcome_message || "—"}
                </p>
              </div>
            </div>
          )}

          {activeGroup === "rules" && (
            <div className={styles.previewGrid}>
              <div className={styles.previewCard}>
                <h4>Volunteer Eligibility Rule</h4>
                <p className={hlClass("min_volunteer_age")}>
                  Applicants must be at least <strong>{draftValues.min_volunteer_age || "18"}</strong> years old to register.
                </p>
              </div>
              <div className={styles.previewCard}>
                <h4>RA 10173 ID Retention</h4>
                <p className={hlClass("id_retention_days")}>
                  Uploaded valid IDs and selfies are automatically purged after{" "}
                  <strong>{draftValues.id_retention_days || "30"}</strong> days.
                </p>
              </div>
            </div>
          )}
            </>
          )}

          <div className={styles.actions}>
            <Button type="button" variant="secondary" onClick={() => setPreviewOpen(false)}>
              Close Preview
            </Button>
            {dirtyEntries.length > 0 && (
              <Button type="button" loading={saving} onClick={handleSave}>
                {saving ? "Saving…" : "Save Changes"}
              </Button>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
