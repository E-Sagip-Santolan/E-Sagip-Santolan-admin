"use client";

import Input from "@/components/Input";
import Select from "@/components/Select";
import {
  DEFAULT_ZONES,
  HAZARD_TYPE_OPTIONS,
  getCategoryOptionsForHazard,
  isRetroactiveScheduleEdit,
  normalizeZone,
  toDatetimeLocal,
} from "@/lib/operationsConfig";
import styles from "./OperationFormFields.module.css";

export default function OperationFormFields({
  idPrefix = "op",
  formState,
  setFormState,
  formErrors = {},
  skills = [],
  zones = DEFAULT_ZONES,
  editingOp = null,
  initialStartsAt = "",
  onToggleSkill,
}) {
  const categoryOptions = getCategoryOptionsForHazard(formState.hazard_type);
  const normalizedZones = (Array.isArray(zones) && zones.length ? zones : DEFAULT_ZONES)
    .map(normalizeZone)
    .filter(Boolean);

  const hasCurrentZone = normalizedZones.some((z) => z.code === formState.zone_code);
  const zoneOptions = [
    { value: "", label: "Select sitio / zone…" },
    ...normalizedZones.map((z) => ({ value: z.code, label: z.name })),
    ...(!hasCurrentZone && formState.zone_code
      ? [{ value: formState.zone_code, label: formState.zone_code }]
      : []),
  ];

  const minStartsAt = !editingOp ? toDatetimeLocal(new Date().toISOString()) : undefined;
  const showLateReason = isRetroactiveScheduleEdit(formState, { editingOp, initialStartsAt });

  function handleHazardChange(nextHazard) {
    const nextCats = getCategoryOptionsForHazard(nextHazard);
    setFormState((prev) => {
      const keepCat = nextCats.some((c) => c.value === prev.category);
      return {
        ...prev,
        hazard_type: nextHazard,
        category: keepCat ? prev.category : nextCats[0]?.value || "",
      };
    });
  }

  return (
    <>
      <div className={styles.twoCol}>
        <div className={styles.fieldGroup}>
          <Input
            label="Operation title"
            placeholder="Flood Relief & Drainage Clearing"
            maxLength={120}
            value={formState.title}
            onChange={(event) => setFormState((prev) => ({ ...prev, title: event.target.value }))}
            error={formErrors.title}
          />
          <span className={styles.charCount}>{String(formState.title || "").length} / 120</span>
        </div>
        <Input
          label="Specific location / landmark"
          placeholder="Santolan Covered Court"
          maxLength={200}
          value={formState.location}
          onChange={(event) => setFormState((prev) => ({ ...prev, location: event.target.value }))}
          error={formErrors.location}
        />
      </div>

      <div className={styles.threeCol}>
        <Select
          label="Hazard type"
          value={formState.hazard_type}
          onChange={(event) => handleHazardChange(event.target.value)}
          error={formErrors.hazard_type}
          options={[{ value: "", label: "Select hazard type…" }, ...HAZARD_TYPE_OPTIONS]}
        />
        <Select
          label="Recovery / operation category"
          value={formState.category}
          disabled={!formState.hazard_type}
          onChange={(event) => setFormState((prev) => ({ ...prev, category: event.target.value }))}
          error={formErrors.category}
          options={
            categoryOptions.length > 0
              ? [{ value: "", label: "Select category…" }, ...categoryOptions]
              : [{ value: "", label: "Choose hazard type first…" }]
          }
        />
        <Select
          label="Sitio / zone"
          value={formState.zone_code}
          onChange={(event) => setFormState((prev) => ({ ...prev, zone_code: event.target.value }))}
          error={formErrors.zone_code}
          options={zoneOptions}
        />
      </div>

      <div className={styles.fieldGroup}>
        <div className={styles.labelRow}>
          <label className={styles.fieldLabel} htmlFor={`${idPrefix}-description`}>
            Description (optional)
          </label>
          <span className={styles.charCount}>{String(formState.description || "").length} / 2000</span>
        </div>
        <textarea
          id={`${idPrefix}-description`}
          className={`${styles.textarea} ${formErrors.description ? styles.textareaInvalid : ""}`.trim()}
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
          min={minStartsAt}
          value={formState.starts_at}
          onChange={(event) => setFormState((prev) => ({ ...prev, starts_at: event.target.value }))}
          error={formErrors.starts_at}
        />
        <Input
          label="Ends at"
          type="datetime-local"
          min={formState.starts_at || minStartsAt}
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
            step={1}
            onKeyDown={(event) => {
              if (event.key === "-" || event.key === "e" || event.key === "E") {
                event.preventDefault();
              }
            }}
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

      {showLateReason && (
        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel} htmlFor={`${idPrefix}-late-reason`}>
            Late / retroactive encoding reason (required for audit log)
          </label>
          <textarea
            id={`${idPrefix}-late-reason`}
            className={`${styles.textarea} ${formErrors.late_encoding_reason ? styles.textareaInvalid : ""}`.trim()}
            rows={2}
            maxLength={500}
            placeholder="e.g., Internet outage on site during operation start; encoding offline paper logsheet."
            value={formState.late_encoding_reason || ""}
            onChange={(event) =>
              setFormState((prev) => ({ ...prev, late_encoding_reason: event.target.value }))
            }
          />
          {formErrors.late_encoding_reason && (
            <span className={styles.fieldError}>{formErrors.late_encoding_reason}</span>
          )}
        </div>
      )}

      <div className={styles.fieldGroup}>
        <label className={styles.fieldLabel} htmlFor={`${idPrefix}-safety`}>
          Safety reminder (required — volunteers must acknowledge before joining)
        </label>
        <textarea
          id={`${idPrefix}-safety`}
          className={`${styles.textarea} ${formErrors.safety_reminder ? styles.textareaInvalid : ""}`.trim()}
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
          <span>{(formState.skills || []).length} selected</span>
        </div>
        <div className={styles.skillCheckGrid}>
          {skills.map((skill) => {
            const checked = (formState.skills || []).includes(skill.id);
            return (
              <label
                key={skill.id}
                className={`${styles.skillCheckItem} ${checked ? styles.skillCheckItemChecked : ""}`.trim()}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleSkill?.(skill.id)}
                />
                <span>{skill.name}</span>
              </label>
            );
          })}
        </div>
      </div>
    </>
  );
}
