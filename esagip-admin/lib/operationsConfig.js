export const DEFAULT_SAFETY_REMINDER =
  "Wear appropriate protective gear, bring drinking water, and follow coordinator instructions at all times.";

export const HAZARD_TYPE_OPTIONS = [
  { value: "flood", label: "Flood Recovery" },
  { value: "fire", label: "Fire Recovery" },
];

export const OPERATION_CATEGORIES_BY_HAZARD = {
  flood: [
    { value: "post_flood_drainage_clearing", label: "Post-Flood Drainage & Debris Clearing" },
    { value: "flood_relief_distribution", label: "Flood Relief Packing & Distribution" },
    { value: "evacuation_center_support", label: "Evacuation Center Support & Sanitation" },
    { value: "post_flood_medical_outreach", label: "Post-Flood Medical & Wellness Support" },
    { value: "flood_damage_assessment", label: "Post-Flood Rapid Needs Assessment" },
  ],
  fire: [
    { value: "post_fire_debris_clearing", label: "Post-Fire Debris Clearing (Post-BFP Clearance)" },
    { value: "fire_relief_distribution", label: "Fire Relief Packs & Temporary Shelter Support" },
    { value: "fire_evacuation_assistance", label: "Displaced Family Care & Shelter Coordination" },
    { value: "fire_medical_psychological_aid", label: "Post-Fire First Aid & Psychological Support" },
    { value: "fire_rehab_assessment", label: "Post-Fire Recovery & Needs Assessment" },
  ],
};

/**
 * Fallback static zones (with coordinates) used when GET /api/zones is unavailable.
 * Live API records from GET /api/zones always take precedence when returned.
 */
export const DEFAULT_ZONES = [
  {
    code: "zone_1_sgt_de_leon",
    name: "Zone 1 — Sgt. de Leon / Evangelista",
    lat: 14.6148,
    lng: 121.0872,
  },
  {
    code: "zone_2_tawiran",
    name: "Zone 2 — Tawiran / Amang Rodriguez",
    lat: 14.6156,
    lng: 121.0894,
  },
  {
    code: "zone_3_f_mariano",
    name: "Zone 3 — F. Mariano / Concepcion",
    lat: 14.6134,
    lng: 121.0906,
  },
  {
    code: "zone_4_paseo_animales",
    name: "Zone 4 — Paseo de Animales / Sto. Tomas",
    lat: 14.6122,
    lng: 121.0878,
  },
  {
    code: "zone_5_m_de_leon",
    name: "Zone 5 — M. De Leon West / Rafael Compound",
    lat: 14.6164,
    lng: 121.0858,
  },
  {
    code: "santolan_hub",
    name: "Santolan Covered Court / Command Hub",
    lat: 14.6142,
    lng: 121.0885,
  },
];

export function normalizeZone(zone) {
  if (!zone || typeof zone !== "object") return null;
  const code = String(zone.code ?? zone.zone_code ?? zone.id ?? "").trim();
  const name = String(zone.name ?? zone.label ?? code).trim();
  if (!code) return null;
  const lat = Number(zone.lat ?? zone.latitude);
  const lng = Number(zone.lng ?? zone.longitude);
  return {
    code,
    name: name || code,
    lat: Number.isFinite(lat) ? lat : null,
    lng: Number.isFinite(lng) ? lng : null,
  };
}

export function getCategoryOptionsForHazard(hazardType) {
  return OPERATION_CATEGORIES_BY_HAZARD[hazardType] || [];
}

export function getHazardLabel(hazardType) {
  return HAZARD_TYPE_OPTIONS.find((item) => item.value === hazardType)?.label || hazardType || "";
}

export function getCategoryLabel(categoryValue, hazardType = "") {
  if (!categoryValue) return "";
  if (hazardType && OPERATION_CATEGORIES_BY_HAZARD[hazardType]) {
    const match = OPERATION_CATEGORIES_BY_HAZARD[hazardType].find((c) => c.value === categoryValue);
    if (match) return match.label;
  }
  for (const list of Object.values(OPERATION_CATEGORIES_BY_HAZARD)) {
    const match = list.find((c) => c.value === categoryValue);
    if (match) return match.label;
  }
  return categoryValue;
}

export function getZoneLabel(zoneCode, zones = DEFAULT_ZONES) {
  if (!zoneCode) return "";
  const list = Array.isArray(zones) && zones.length ? zones : DEFAULT_ZONES;
  const normalized = list.map(normalizeZone).filter(Boolean);
  return normalized.find((z) => z.code === zoneCode)?.name || zoneCode;
}

export function toDatetimeLocal(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function defaultStartEnd(nowMs = Date.now()) {
  const start = new Date(nowMs + 24 * 60 * 60 * 1000);
  start.setMinutes(0, 0, 0);
  const end = new Date(start.getTime() + 4 * 60 * 60 * 1000);
  return {
    starts_at: toDatetimeLocal(start.toISOString()),
    ends_at: toDatetimeLocal(end.toISOString()),
  };
}

export function buildFreshOperationForm({ defaultSlots = "20", nowMs = Date.now() } = {}) {
  const { starts_at, ends_at } = defaultStartEnd(nowMs);
  return {
    title: "",
    hazard_type: "flood",
    category: OPERATION_CATEGORIES_BY_HAZARD.flood[0].value,
    zone_code: DEFAULT_ZONES[0].code,
    description: "",
    location: "",
    starts_at,
    ends_at,
    volunteer_slots: String(defaultSlots),
    safety_reminder: DEFAULT_SAFETY_REMINDER,
    late_encoding_reason: "",
    skills: [],
  };
}

export function buildEditOperationForm(op) {
  const hazardType = op?.hazard_type || "";
  const validCategories = getCategoryOptionsForHazard(hazardType);
  const category =
    op?.category && (!hazardType || validCategories.some((c) => c.value === op.category))
      ? op.category
      : validCategories[0]?.value || op?.category || "";
  return {
    title: op?.title || "",
    hazard_type: hazardType,
    category,
    zone_code: op?.zone_code || "",
    description: op?.description || "",
    location: op?.location || "",
    starts_at: toDatetimeLocal(op?.starts_at),
    ends_at: toDatetimeLocal(op?.ends_at),
    volunteer_slots: String(op?.volunteer_slots ?? 20),
    safety_reminder: op?.safety_reminder || DEFAULT_SAFETY_REMINDER,
    late_encoding_reason: op?.late_encoding_reason || "",
    skills: (op?.skills || []).map((s) => s.id),
  };
}

export function isRetroactiveScheduleEdit(formState, { editingOp, initialStartsAt, nowMs = Date.now() } = {}) {
  if (!editingOp || !formState?.starts_at) return false;
  const startMs = new Date(formState.starts_at).getTime();
  if (Number.isNaN(startMs)) return false;
  return startMs < nowMs && formState.starts_at !== initialStartsAt;
}

export function validateOperationForm(formState, { editingOp = null, initialStartsAt = "", nowMs = Date.now() } = {}) {
  const errors = {};
  if (!String(formState.title || "").trim()) errors.title = "Operation title is required.";
  if (!String(formState.location || "").trim()) errors.location = "Location is required.";
  if (!String(formState.hazard_type || "").trim()) errors.hazard_type = "Please select a hazard type.";

  const allowedCats = getCategoryOptionsForHazard(formState.hazard_type);
  if (!String(formState.category || "").trim()) {
    errors.category = "Please select an operation category.";
  } else if (allowedCats.length > 0 && !allowedCats.some((c) => c.value === formState.category)) {
    errors.category = "Selected category does not match the chosen hazard type.";
  }

  if (!String(formState.zone_code || "").trim()) errors.zone_code = "Please select a sitio or zone.";

  if (!formState.starts_at) {
    errors.starts_at = "Start date and time is required.";
  } else if (!editingOp) {
    const startMs = new Date(formState.starts_at).getTime();
    if (Number.isNaN(startMs)) {
      errors.starts_at = "Enter a valid start date and time.";
    } else if (startMs < nowMs - 60_000) {
      errors.starts_at = "Start date and time cannot be in the past.";
    }
  }

  if (!formState.ends_at) {
    errors.ends_at = "End date and time is required.";
  } else if (formState.starts_at && new Date(formState.ends_at).getTime() <= new Date(formState.starts_at).getTime()) {
    errors.ends_at = "End time must be after start time.";
  }

  if (isRetroactiveScheduleEdit(formState, { editingOp, initialStartsAt, nowMs })) {
    if (!String(formState.late_encoding_reason || "").trim()) {
      errors.late_encoding_reason = "Provide a reason for retroactive/late schedule encoding.";
    }
  }

  const rawSlots = String(formState.volunteer_slots ?? "").trim();
  const slots = Number(rawSlots);
  if (!rawSlots || !Number.isInteger(slots) || slots < 1 || slots > 500) {
    errors.volunteer_slots = "Enter a whole number between 1 and 500 (negative numbers are not allowed).";
  } else if (editingOp && slots < (editingOp.signed_up_count || 0)) {
    errors.volunteer_slots = `Cannot be lower than current sign-ups (${editingOp.signed_up_count}).`;
  }

  if (!String(formState.safety_reminder || "").trim()) {
    errors.safety_reminder = "Safety reminder is required for volunteer sign-ups.";
  }

  return { errors, slots };
}

export function buildOperationPayload(formState, slots, { includeLateReason = false } = {}) {
  const payload = {
    title: String(formState.title || "").trim(),
    hazard_type: String(formState.hazard_type || "").trim(),
    category: String(formState.category || "").trim(),
    zone_code: String(formState.zone_code || "").trim(),
    description: String(formState.description || "").trim() || null,
    location: String(formState.location || "").trim(),
    starts_at: new Date(formState.starts_at).toISOString(),
    ends_at: new Date(formState.ends_at).toISOString(),
    volunteer_slots: slots,
    safety_reminder: String(formState.safety_reminder || "").trim(),
    skills: Array.isArray(formState.skills) ? formState.skills.map(Number) : [],
  };
  if (includeLateReason && String(formState.late_encoding_reason || "").trim()) {
    payload.late_encoding_reason = String(formState.late_encoding_reason).trim();
  }
  return payload;
}

export function applyExtractedOperationToForm(prev, extracted, toManilaFn) {
  const nextHazard = extracted?.hazard_type && OPERATION_CATEGORIES_BY_HAZARD[extracted.hazard_type]
    ? extracted.hazard_type
    : prev.hazard_type;
  const allowedCats = getCategoryOptionsForHazard(nextHazard);
  const nextCategory =
    extracted?.category && allowedCats.some((c) => c.value === extracted.category)
      ? extracted.category
      : allowedCats.some((c) => c.value === prev.category)
        ? prev.category
        : allowedCats[0]?.value || "";

  const next = {
    ...prev,
    title: extracted?.title ?? prev.title,
    hazard_type: nextHazard,
    category: nextCategory,
    zone_code: extracted?.zone_code ?? prev.zone_code,
    description: extracted?.description ?? prev.description,
    location: extracted?.location ?? prev.location,
    starts_at: extracted?.starts_at
      ? (toManilaFn ? toManilaFn(extracted.starts_at) : toDatetimeLocal(extracted.starts_at)) || prev.starts_at
      : prev.starts_at,
    ends_at: extracted?.ends_at
      ? (toManilaFn ? toManilaFn(extracted.ends_at) : toDatetimeLocal(extracted.ends_at)) || prev.ends_at
      : prev.ends_at,
    volunteer_slots:
      extracted?.volunteer_slots !== null && extracted?.volunteer_slots !== undefined
        ? String(extracted.volunteer_slots)
        : prev.volunteer_slots,
    safety_reminder: extracted?.safety_reminder ?? prev.safety_reminder,
    skills: Array.isArray(extracted?.skills)
      ? extracted.skills.map(Number).filter((id) => Number.isInteger(id))
      : prev.skills,
  };

  const missing = {};
  if (!String(next.title || "").trim()) missing.title = "Please enter the operation title.";
  if (!String(next.location || "").trim()) missing.location = "Please enter the location.";
  if (!String(next.hazard_type || "").trim()) missing.hazard_type = "Please select a hazard type.";
  if (!String(next.category || "").trim()) missing.category = "Please select an operation category.";
  if (!String(next.zone_code || "").trim()) missing.zone_code = "Please select a sitio or zone.";
  if (!next.starts_at) missing.starts_at = "Please verify the start date and time.";
  if (!next.ends_at) missing.ends_at = "Please verify the end date and time.";
  if (!next.volunteer_slots) missing.volunteer_slots = "Please verify volunteer slots.";
  if (!String(next.safety_reminder || "").trim()) {
    missing.safety_reminder = "Please verify the safety reminder.";
  }

  return { next, missing };
}

/**
 * True only when the operation has actually begun (or display_status is "ongoing"),
 * preventing coordinators from marking future scheduled operations as Completed prematurely.
 */
export function hasOperationStarted(op, nowMs = Date.now()) {
  if (!op) return false;
  const display = op.display_status || op.status;
  if (display === "ongoing") return true;
  if (!op.starts_at) return false;
  const startsMs = new Date(op.starts_at).getTime();
  return !Number.isNaN(startsMs) && startsMs <= nowMs;
}

/**
 * Multi-Criteria Decision Analysis (MCDA) volunteer ranking:
 * Skill Match (40%) + Sitio Proximity (25%) + Reliability (20%) + Workload Balance (15%).
 */
export function rankVolunteersMcda(operation, volunteers = [], attendance = []) {
  const requiredIds = new Set((operation?.skills || []).map((s) => Number(s.id)));
  const opZone = String(operation?.zone_code || "").toLowerCase();
  const approved = (volunteers || []).filter(
    (v) => v.status === "approved" && v.is_active !== false && !v.archived_at && !v.deleted_at,
  );

  const ranked = approved.map((v) => {
    const volSkillIds = new Set((v.skills || []).map((s) => Number(s.id)));
    let skillMatch = 100;
    if (requiredIds.size > 0) {
      let matched = 0;
      requiredIds.forEach((id) => {
        if (volSkillIds.has(id)) matched += 1;
      });
      skillMatch = Math.round((matched / requiredIds.size) * 100);
    }

    const area = String(v.address_area || "").toLowerCase();
    const zoneToken = opZone.replace(/^zone_\d+_/, "").replace(/_/g, " ").trim();
    const zoneNumberMatch = opZone.match(/zone_(\d+)/)?.[1];
    let proximity = 55;
    if (opZone && area) {
      if ((zoneToken && area.includes(zoneToken)) || (zoneNumberMatch && area.includes(`zone ${zoneNumberMatch}`))) {
        proximity = 100;
      } else if (area.includes("santolan")) {
        proximity = 75;
      }
    }

    const records = (attendance || []).filter((a) => String(a.user_id) === String(v.id));
    const confirmedCount = records.filter((a) => a.status === "confirmed").length;
    const absentCount = records.filter((a) => a.status === "absent" || a.status === "rejected").length;
    const reliability =
      confirmedCount + absentCount > 0
        ? Math.round((confirmedCount / (confirmedCount + absentCount)) * 100)
        : 85;

    let workload = 100;
    if (v.availability === "on_operation") workload = 35;
    else if (v.availability === "unavailable") workload = 20;
    else if (confirmedCount >= 3) workload = 70;

    const totalScore = Math.round(
      skillMatch * 0.4 + proximity * 0.25 + reliability * 0.2 + workload * 0.15,
    );

    return {
      user_id: v.id,
      name: v.name,
      email: v.email,
      contact_number: v.contact_number,
      address_area: v.address_area,
      availability: v.availability,
      readiness_tier: v.readiness_tier || (confirmedCount >= 2 ? "Field-Ready" : "Basic Volunteer"),
      skills: v.skills || [],
      match_score: totalScore,
      breakdown: {
        skill_match: skillMatch,
        proximity,
        reliability,
        workload_balance: workload,
      },
    };
  });

  ranked.sort((a, b) => b.match_score - a.match_score);

  const coveredSkills = new Set();
  ranked
    .filter((item) => item.availability !== "unavailable")
    .forEach((item) => {
      (item.skills || []).forEach((s) => coveredSkills.add(Number(s.id)));
    });
  const missingSkills = (operation?.skills || [])
    .filter((s) => !coveredSkills.has(Number(s.id)))
    .map((s) => s.name);

  return {
    volunteers: ranked,
    skill_gaps: missingSkills,
  };
}
