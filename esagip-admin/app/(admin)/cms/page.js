"use client";

import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import Badge from "@/components/Badge";
import Button from "@/components/Button";
import Card from "@/components/Card";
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

export default function CmsSettingsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isSuperadmin = can("superadmin_only", user);

  const [activeGroup, setActiveGroup] = useState("branding");
  const [items, setItems] = useState([]);
  const [draftValues, setDraftValues] = useState({});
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

  const groupItems = useMemo(
    () => items.filter((item) => item.group === activeGroup),
    [items, activeGroup],
  );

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

  const orgName = draftValues.org_name || "Barangay Santolan BDRRMC";
  const tagline = draftValues.app_tagline || "Where Help Meets Hope";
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
    <div className={styles.page}>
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

      <div className={styles.grid}>
        <Card
          title={GROUPS.find((g) => g.id === activeGroup)?.label || "Settings"}
          subtitle="Superadmin-only customization for app branding, letters, legal notices, and rules."
        >
          {loading ? (
            <p className={styles.hintText}>Loading CMS settings…</p>
          ) : (
            <form className={styles.fieldList} onSubmit={handleSave}>
              {groupItems.map((item) => {
                const value = draftValues[item.key] ?? "";
                const fieldErr = fieldErrors[item.key];
                return (
                  <div key={item.key} className={styles.field}>
                    <div className={styles.labelRow}>
                      <label htmlFor={`cms-${item.key}`} className={styles.label}>
                        {item.label}
                      </label>
                      <span className={styles.keyTag}>{item.key}</span>
                    </div>

                    {item.value_type === "textarea" ? (
                      <textarea
                        id={`cms-${item.key}`}
                        className={styles.textarea}
                        value={value}
                        onChange={(e) => handleChange(item.key, e.target.value)}
                      />
                    ) : item.value_type === "color" ? (
                      <div className={styles.colorRow}>
                        <input
                          type="color"
                          aria-label={`${item.label} color picker`}
                          className={styles.colorPicker}
                          value={/^#[0-9A-Fa-f]{6}$/.test(value) ? value : "#246BFD"}
                          onChange={(e) => handleChange(item.key, e.target.value.toUpperCase())}
                        />
                        <input
                          id={`cms-${item.key}`}
                          type="text"
                          className={styles.input}
                          value={value}
                          maxLength={7}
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
                        onChange={(e) => handleChange(item.key, e.target.value)}
                      />
                    ) : (
                      <input
                        id={`cms-${item.key}`}
                        type="text"
                        className={styles.input}
                        value={value}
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

        <Card
          title="Live Preview"
          subtitle="Preview how your branding and certificate wording appear to volunteers."
        >
          <div className={styles.previewBox}>
            <div className={styles.brandPreview} style={{ background: primaryColor }}>
              <strong>{orgName}</strong>
              <span>{tagline}</span>
              <small>Hotline: {hotline}</small>
            </div>

            <div className={styles.certPreview}>
              <small>{orgName.toUpperCase()}</small>
              <h4>{certTitle}</h4>
              <p>{certBody}</p>
              <div className={styles.certSignatory}>
                <strong>{draftValues.certificate_signatory_name || "Coordinator"}</strong>
                <span>{draftValues.certificate_signatory_title || "DRRMO"}</span>
              </div>
            </div>

            <p className={styles.hintText}>
              Supported certificate placeholders: <code>{"{name}"}</code>, <code>{"{code}"}</code>,{" "}
              <code>{"{hours}"}</code>, <code>{"{operations}"}</code>.
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}
