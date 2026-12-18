import mockActivityLogsSeed from "@/mock/activity-logs.json";
import mockAdminsSeed from "@/mock/admins.json";
import mockAttendanceSeed from "@/mock/attendance.json";
import mockCommunitySeed from "@/mock/community.json";
import mockDashboardSeed from "@/mock/dashboard.json";
import mockHealth from "@/mock/health.json";
import mockOperationsSeed from "@/mock/operations.json";
import mockReportsSeed from "@/mock/reports.json";
import mockSignupsSeed from "@/mock/signups.json";
import mockSkills from "@/mock/skills.json";
import mockVolunteersSeed from "@/mock/volunteers.json";
import {
  clearSession,
  getSession,
  getToken,
  notifyUnauthorized,
  setSession,
  updateSessionUser,
} from "@/lib/auth";
import { ALL_PERMISSION_KEYS, composeFullName, validatePassword } from "@/lib/rbac";
import {
  DEFAULT_ZONES,
  normalizeZone,
  rankVolunteersMcda,
} from "@/lib/operationsConfig";

let mockVolunteers = [
  ...mockVolunteersSeed.map((item) => ({
    ...item,
    skills: [...item.skills],
    email_verified_at:
      item.email_verified_at ??
      (item.name === "Maria Santos" || item.name === "Ana Reyes"
        ? "2026-11-28T09:15:00+08:00"
        : null),
    last_login_at: item.last_login_at || "2026-12-01T08:00:00+08:00",
    archived_at: null,
    archive_reason: null,
    deleted_at: null,
    deletion_requested_at: null,
    anonymized_at: null,
  })),
  {
    id: 901,
    name: "Roberto Bautista",
    email: "roberto.bautista@example.test",
    contact_number: "09171239901",
    address_area: "Zone 5, Santolan",
    birthdate: "1991-06-12",
    is_resident: true,
    status: "approved",
    is_active: false,
    rejection_reason: null,
    approved_by: 1,
    approved_at: "2025-02-10T09:00:00+08:00",
    availability: "unavailable",
    training: "BDRRMC Basic Rescue 2024",
    has_valid_id: false,
    last_login_at: "2025-10-01T08:00:00+08:00",
    archived_at: "2026-11-15T00:00:00+08:00",
    archive_reason: "inactive_12_months",
    deleted_at: null,
    deletion_requested_at: null,
    anonymized_at: null,
    skills: [{ id: 1, name: "Relief Goods Packing", category: "Logistics & Relief Operations" }],
    created_at: "2025-02-08T08:00:00+08:00",
  },
  {
    id: 902,
    name: "Liza Navarro",
    email: "liza.navarro@example.test",
    contact_number: "09171239902",
    address_area: "Zone 2, Santolan",
    birthdate: "1996-04-20",
    is_resident: true,
    status: "approved",
    is_active: false,
    rejection_reason: null,
    approved_by: 1,
    approved_at: "2026-01-12T10:00:00+08:00",
    availability: "unavailable",
    training: "First Aid Orientation",
    has_valid_id: false,
    last_login_at: "2026-11-20T09:00:00+08:00",
    archived_at: null,
    archive_reason: null,
    deleted_at: "2026-11-28T11:30:00+08:00",
    deletion_requested_at: "2026-11-28T11:30:00+08:00",
    anonymized_at: null,
    skills: [{ id: 10, name: "Basic First Aid / CPR", category: "Medical & First Aid" }],
    created_at: "2026-01-10T08:00:00+08:00",
  },
];
let mockAdmins = mockAdminsSeed.map((item) => ({
  ...item,
  must_change_password: Boolean(item.must_change_password),
  permissions: [...item.permissions],
}));
let mockOperations = mockOperationsSeed.map((item) => ({
  ...item,
  skills: [...(item.skills || [])],
  archived_at: item.archived_at ?? null,
  archived_by: item.archived_by ?? null,
}));
let mockAttendance = mockAttendanceSeed.map((item) => ({ ...item }));
let mockActivityLogs = mockActivityLogsSeed.map((item) => ({ ...item }));
let mockCommunityItems = (mockCommunitySeed.items || []).map((item) => ({ ...item }));
let mockEvacuationCenters = (mockCommunitySeed.evacuation_centers || []).map((item) => ({ ...item }));
let mockEmergencyContacts = (mockCommunitySeed.emergency_contacts || []).map((item) => ({ ...item }));
let mockPreparednessTips = (mockCommunitySeed.preparedness_tips || []).map((item) => ({ ...item }));
let mockAppHelpEntries = [
  {
    id: 1,
    title: "How to check in to an operation",
    body: "Open My Tasks, tap your active operation, and enter the 6-digit check-in code shared onsite by the BDRRMC coordinator.",
    keywords: "check in, checkin, code, attendance, duty",
    updated_at: "2026-12-07T09:00:00+08:00",
  },
];

let mockHazards = [
  {
    id: 501,
    title: "Clogged drainage canal along Paseo de Animales",
    description: "Silt and plastic debris blocking street drainage after overnight monsoon rain; ankle-deep pooling near residential walkway.",
    hazard_type: "flood",
    zone_code: "zone_4_paseo_animales",
    location: "Paseo de Animales corner Sto. Tomas, Brgy. Santolan",
    severity: "urgent",
    status: "reported",
    upvotes_count: 14,
    reporter_name: "Maria Santos",
    photo_url: null,
    triage_notes: null,
    converted_operation_id: null,
    created_at: "2026-12-10T07:30:00+08:00",
  },
  {
    id: 502,
    title: "Charred timber & post-fire debris near Rafael Compound",
    description: "Post-BFP clearance debris piled along narrow alley; needs organized volunteer hauling and sanitation.",
    hazard_type: "fire",
    zone_code: "zone_5_m_de_leon",
    location: "Rafael Compound, M. De Leon West, Brgy. Santolan",
    severity: "urgent",
    status: "verified",
    upvotes_count: 19,
    reporter_name: "Miguel Garcia",
    photo_url: null,
    triage_notes: "Verified by BDRRMC zone marshal; ready to convert into cleanup operation.",
    converted_operation_id: null,
    created_at: "2026-12-09T16:15:00+08:00",
  },
  {
    id: 503,
    title: "Mud buildup at Tawiran access ramp",
    description: "Slippery mud residue on pedestrian ramp beside Tawiran creek.",
    hazard_type: "flood",
    zone_code: "zone_2_tawiran",
    location: "Tawiran St., Brgy. Santolan",
    severity: "moderate",
    status: "referred",
    upvotes_count: 6,
    reporter_name: "Juan Dela Cruz",
    photo_url: null,
    triage_notes: "Referred to Pasig City Engineering dredging crew (heavy grader needed).",
    converted_operation_id: null,
    created_at: "2026-12-08T11:45:00+08:00",
  },
];

let mockNotifications = [
  {
    id: 1,
    type: "hazard_urgent",
    title: "Urgent hazard report reached 19 upvotes",
    body: "Post-fire debris near Rafael Compound (Zone 5) is verified and ready for 1-click operation conversion.",
    href: "/community?tab=hazards",
    is_read: false,
    created_at: "2026-12-11T08:15:00+08:00",
  },
  {
    id: 2,
    type: "readiness_prealert",
    title: "Pre-Alert: Monsoon drainage coverage",
    body: "Open-Meteo forecasts moderate afternoon rain; standby First Aid & Clean-Up volunteers recommended in Zone 4.",
    href: "/dashboard",
    is_read: false,
    created_at: "2026-12-11T07:00:00+08:00",
  },
  {
    id: 3,
    type: "volunteer_pending",
    title: "2 volunteer applications awaiting ID review",
    body: "Carla Mendoza and Ana Reyes submitted valid IDs for 18+ residency verification.",
    href: "/volunteers?tab=pending",
    is_read: true,
    created_at: "2026-12-10T17:30:00+08:00",
  },
];

const mockOperationMessages = {
  "1": [
    {
      id: 1,
      sender_name: "Ramon Cruz",
      sender_role: "Coordinator",
      message: "Assembly starts at 7:30 AM inside Santolan Covered Court. Bring extra drinking water and wear closed shoes.",
      is_pinned: true,
      created_at: "2026-12-04T18:00:00+08:00",
    },
    {
      id: 2,
      sender_name: "Maria Santos",
      sender_role: "Volunteer",
      message: "Confirmed! Bringing two extra first-aid pouch kits from Zone 2.",
      is_pinned: false,
      created_at: "2026-12-04T19:10:00+08:00",
    },
  ],
  "2": [
    {
      id: 3,
      sender_name: "Elena Santos",
      sender_role: "Coordinator",
      message: "Zone marshals: please check in using today's 6-digit duty code upon arrival at Santolan Elementary School.",
      is_pinned: true,
      created_at: "2026-11-29T06:30:00+08:00",
    },
  ],
  "3": [
    {
      id: 4,
      sender_name: "Ramon Cruz",
      sender_role: "Coordinator",
      message: "Thank you to all medical volunteers! Confirmed service hours are now available on your QR certificates.",
      is_pinned: true,
      created_at: "2026-11-20T15:30:00+08:00",
    },
  ],
};
const mockSignupsByOp = Object.fromEntries(
  Object.entries(mockSignupsSeed).map(([opId, rows]) => [
    opId,
    rows.map((row) => ({ ...row, skills: [...(row.skills || [])] })),
  ]),
);

export class ApiError extends Error {
  constructor(message, { status = 0, errors = null } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = errors;
  }
}

export function isMockMode() {
  return process.env.NEXT_PUBLIC_USE_MOCK === "true";
}

function getApiBaseUrl() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");
  if (!apiUrl) {
    throw new ApiError("NEXT_PUBLIC_API_URL is not configured.", { status: 0 });
  }
  return apiUrl;
}

export function getStoredToken() {
  return getToken();
}

export function setStoredToken(token, user = null) {
  if (!token) {
    clearSession();
    return;
  }
  setSession({ token, user: user || getSession()?.user || null });
}

export function clearStoredToken() {
  clearSession();
}

function redirectToSignInOnUnauthorized() {
  notifyUnauthorized();
}

function getMockCurrentUser() {
  const session = getSession();
  if (!session?.token) return null;
  const id = session.user?.id;
  if (id !== undefined && id !== null) {
    return mockAdmins.find((a) => a.id === id) || null;
  }
  return mockAdmins[0] || null;
}

export function isAbortError(error) {
  return Boolean(error && (error.name === "AbortError" || error.code === "ABORT_ERR"));
}

async function apiRequest(path, { method = "GET", body, auth = true, signal } = {}) {
  const apiUrl = getApiBaseUrl();
  const headers = { Accept: "application/json" };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (auth) {
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${apiUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal,
    });
  } catch (error) {
    if (isAbortError(error)) {
      throw error;
    }
    throw new ApiError(
      error instanceof Error ? `Unable to reach the API: ${error.message}` : "Unable to reach the API.",
      { status: 0 },
    );
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    if (response.status === 401 && auth) {
      redirectToSignInOnUnauthorized();
    }
    const message = payload?.message || `Request failed with HTTP ${response.status}.`;
    throw new ApiError(message, {
      status: response.status,
      errors: response.status === 422 ? payload?.errors || null : null,
    });
  }

  return payload;
}

function buildQuery(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      search.set(key, String(value).trim());
    }
  });
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

export async function getHealth({ signal } = {}) {
  if (isMockMode()) {
    return mockHealth;
  }
  return apiRequest("/api/health", { auth: false, signal });
}

export async function getSkills() {
  if (isMockMode()) {
    return { data: mockSkills, message: "OK" };
  }
  return apiRequest("/api/skills", { auth: false });
}

export async function adminLogin({ email, password }) {
  if (isMockMode()) {
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanPassword = String(password || "");
    const errors = {};
    if (!cleanEmail) errors.email = ["The email field is required."];
    if (!cleanPassword) errors.password = ["The password field is required."];
    if (Object.keys(errors).length) {
      throw new ApiError("The given data was invalid.", { status: 422, errors });
    }

    const account = mockAdmins.find((a) => a.email.toLowerCase() === cleanEmail);
    if (!account) {
      throw new ApiError("Invalid email or password.", { status: 401 });
    }
    if (!account.is_active) {
      throw new ApiError("This account has no access to the admin portal.", { status: 403 });
    }

    const token = `mock-token-${account.id}`;
    const user = {
      id: account.id,
      name: account.name,
      email: account.email,
      role: account.role,
      status: "approved",
      is_active: account.is_active,
      must_change_password: Boolean(account.must_change_password),
      rejection_reason: null,
      permissions: account.role === "superadmin" ? [...ALL_PERMISSION_KEYS] : [...account.permissions],
    };
    setSession({ token, user });
    return {
      data: { token, user },
      message: "Logged in.",
    };
  }

  const payload = await apiRequest("/api/admin/login", {
    method: "POST",
    body: { email, password },
    auth: false,
  });
  if (payload?.data?.token) {
    setSession({ token: payload.data.token, user: payload.data.user || null });
  }
  return payload;
}

export async function logout() {
  if (isMockMode()) {
    clearSession();
    return { data: null, message: "Logged out." };
  }
  try {
    return await apiRequest("/api/logout", { method: "POST" });
  } finally {
    clearSession();
  }
}

export async function logoutAllDevices() {
  if (isMockMode()) {
    appendMockActivityLog("logout_all_devices", "Auth", "Revoked all active sessions across devices.");
    clearSession();
    return { data: null, message: "Signed out of all devices." };
  }
  try {
    return await apiRequest("/api/logout-all", { method: "POST" });
  } finally {
    clearSession();
  }
}

export async function changePassword({ current_password, password, password_confirmation }) {
  if (isMockMode()) {
    const account = getMockCurrentUser();
    if (!account) throw new ApiError("Unauthenticated.", { status: 401 });
    const errors = {};
    if (!String(current_password || "")) {
      errors.current_password = ["Current password is required."];
    }
    const pwErr = validatePassword(password);
    if (pwErr) {
      errors.password = [pwErr];
    } else if (password === current_password) {
      errors.password = ["New password must be different from your current password."];
    }
    if (password !== password_confirmation) {
      errors.password_confirmation = ["Password confirmation does not match."];
    }
    if (Object.keys(errors).length) {
      throw new ApiError("The given data was invalid.", { status: 422, errors });
    }
    account.must_change_password = false;
    const sessionUser = getSession()?.user;
    if (sessionUser) {
      updateSessionUser({ ...sessionUser, must_change_password: false });
    }
    appendMockActivityLog("password_changed", "Auth", "Updated administrator password.");
    return { data: { must_change_password: false }, message: "Password updated successfully." };
  }

  const payload = await apiRequest("/api/me/change-password", {
    method: "POST",
    body: {
      current_password,
      password,
      password_confirmation,
    },
  });
  const sessionUser = getSession()?.user;
  if (sessionUser) {
    updateSessionUser({ ...sessionUser, must_change_password: false });
  }
  return payload;
}

export async function getMe() {
  if (isMockMode()) {
    const account = getMockCurrentUser();
    if (!account) {
      redirectToSignInOnUnauthorized();
      throw new ApiError("Unauthenticated.", { status: 401 });
    }
    const user = {
      id: account.id,
      name: account.name,
      email: account.email,
      role: account.role,
      status: "approved",
      is_active: account.is_active,
      must_change_password: Boolean(account.must_change_password),
      rejection_reason: null,
      permissions: account.role === "superadmin" ? [...ALL_PERMISSION_KEYS] : [...account.permissions],
      profile: null,
    };
    updateSessionUser(user);
    return { data: user, message: "OK" };
  }

  const payload = await apiRequest("/api/me");
  if (payload?.data) {
    updateSessionUser(payload.data);
  }
  return payload;
}

export async function updateMe(updates) {
  if (isMockMode()) {
    const account = getMockCurrentUser();
    if (!account) throw new ApiError("Unauthenticated.", { status: 401 });
    if (updates?.name) account.name = updates.name;
    const me = await getMe();
    return { ...me, message: "Profile updated." };
  }
  const payload = await apiRequest("/api/me", { method: "PUT", body: updates });
  if (payload?.data) {
    updateSessionUser(payload.data);
  }
  return payload;
}

export async function getVolunteers(params = {}, { signal } = {}) {
  if (isMockMode()) {
    const {
      status,
      skill,
      availability,
      address_area: addressArea,
      search,
      archived,
      deleted,
      page = 1,
      per_page: perPage = 10,
    } = params;

    const showArchived = archived === true || archived === "true" || archived === 1 || archived === "1";
    const showDeleted = deleted === true || deleted === "true" || deleted === 1 || deleted === "1";

    let filtered = [...mockVolunteers];
    if (showDeleted) {
      filtered = filtered.filter((v) => Boolean(v.deleted_at) && !v.anonymized_at);
    } else if (showArchived) {
      filtered = filtered.filter((v) => !v.deleted_at && Boolean(v.archived_at));
    } else {
      filtered = filtered.filter((v) => !v.deleted_at && !v.archived_at);
    }

    if (status) filtered = filtered.filter((v) => v.status === status);
    if (skill) filtered = filtered.filter((v) => v.skills.some((s) => String(s.id) === String(skill)));
    if (availability) filtered = filtered.filter((v) => v.availability === availability);
    if (addressArea) {
      const q = addressArea.toLowerCase();
      filtered = filtered.filter((v) => (v.address_area || "").toLowerCase().includes(q));
    }
    if (search) {
      const q = search.toLowerCase();
      filtered = filtered.filter(
        (v) =>
          v.name.toLowerCase().includes(q) ||
          v.email.toLowerCase().includes(q) ||
          (v.contact_number || "").toLowerCase().includes(q),
      );
    }

    if (!showArchived && !showDeleted) {
      const rank = { pending: 1, approved: 2, rejected: 3 };
      filtered.sort((a, b) => {
        const ra = rank[a.status] || 4;
        const rb = rank[b.status] || 4;
        if (ra !== rb) return ra - rb;
        const ta = new Date(a.created_at || 0).getTime();
        const tb = new Date(b.created_at || 0).getTime();
        return a.status === "pending" ? ta - tb : tb - ta;
      });
    }

    const safePerPage = Math.min(50, Math.max(1, Number(perPage) || 10));
    const total = filtered.length;
    const lastPage = Math.max(1, Math.ceil(total / safePerPage));
    const safePage = Math.min(lastPage, Math.max(1, Number(page) || 1));
    const start = (safePage - 1) * safePerPage;

    return {
      data: filtered.slice(start, start + safePerPage),
      message: "OK",
      meta: { page: safePage, per_page: safePerPage, total, last_page: lastPage },
    };
  }

  return apiRequest(`/api/volunteers${buildQuery(params)}`, { signal });
}

export async function getVolunteersSummary() {
  if (isMockMode()) {
    const active = mockVolunteers.filter((v) => !v.deleted_at && !v.archived_at);
    return {
      data: {
        total: active.length,
        pending: active.filter((v) => v.status === "pending").length,
        approved: active.filter((v) => v.status === "approved").length,
        rejected: active.filter((v) => v.status === "rejected").length,
      },
      message: "OK",
    };
  }
  return apiRequest("/api/volunteers/summary");
}

export const getVolunteerSummary = getVolunteersSummary;

async function fetchVolunteerProtectedImageUrl(id, kind) {
  if (isMockMode()) {
    return null;
  }

  const apiUrl = getApiBaseUrl();
  const headers = { Accept: "image/*, application/json" };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const label = kind === "selfie" ? "live selfie" : "ID document";
  let response;
  try {
    response = await fetch(`${apiUrl}/api/volunteers/${id}/${kind}`, {
      method: "GET",
      headers,
      cache: "no-store",
    });
  } catch (error) {
    throw new ApiError(
      error instanceof Error ? `Unable to load ${label}: ${error.message}` : `Unable to load ${label}.`,
      { status: 0 },
    );
  }

  if (response.status === 401) {
    notifyUnauthorized();
    throw new ApiError("Unauthenticated.", { status: 401 });
  }

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    let message = `Unable to load ${label} (HTTP ${response.status}).`;
    try {
      const payload = await response.json();
      if (payload?.message) message = payload.message;
    } catch {
      // Non-JSON error body
    }
    throw new ApiError(message, { status: response.status });
  }

  const blob = await response.blob();
  return URL.createObjectURL(blob);
}

export async function getVolunteerIdDocumentUrl(id) {
  return fetchVolunteerProtectedImageUrl(id, "id-document");
}

export async function getVolunteerSelfieUrl(id) {
  return fetchVolunteerProtectedImageUrl(id, "selfie");
}

export async function approveVolunteer(id) {
  if (isMockMode()) {
    const volunteer = mockVolunteers.find((v) => String(v.id) === String(id));
    if (!volunteer) throw new ApiError("Not found.", { status: 404 });
    if (volunteer.status !== "pending") {
      throw new ApiError("Only pending volunteers can be approved.", {
        status: 422,
        errors: { status: [`Volunteer is already ${volunteer.status}.`] },
      });
    }
    const actor = getMockCurrentUser();
    volunteer.status = "approved";
    volunteer.rejection_reason = null;
    volunteer.approved_by = actor?.id || 1;
    volunteer.approved_at = new Date().toISOString();
    return { data: { ...volunteer }, message: "Volunteer approved." };
  }
  return apiRequest(`/api/volunteers/${id}/approve`, { method: "POST" });
}

export async function rejectVolunteer(id, reasonOrPayload = "") {
  const rawReason =
    reasonOrPayload && typeof reasonOrPayload === "object"
      ? reasonOrPayload.reason
      : reasonOrPayload;
  const cleanReason = String(rawReason || "").trim();

  if (isMockMode()) {
    if (cleanReason.length > 255) {
      throw new ApiError("The given data was invalid.", {
        status: 422,
        errors: { reason: ["The reason field must not be greater than 255 characters."] },
      });
    }
    const volunteer = mockVolunteers.find((v) => String(v.id) === String(id));
    if (!volunteer) throw new ApiError("Not found.", { status: 404 });
    if (volunteer.status !== "pending") {
      throw new ApiError("Only pending volunteers can be rejected.", {
        status: 422,
        errors: { status: [`Volunteer is already ${volunteer.status}.`] },
      });
    }
    volunteer.status = "rejected";
    volunteer.rejection_reason = cleanReason || null;
    volunteer.approved_by = null;
    volunteer.approved_at = null;
    return { data: { ...volunteer }, message: "Volunteer rejected." };
  }

  const body = cleanReason ? { reason: cleanReason } : {};
  return apiRequest(`/api/volunteers/${id}/reject`, { method: "POST", body });
}

export async function archiveVolunteer(id, reason = "manual_archive") {
  if (isMockMode()) {
    const volunteer = mockVolunteers.find((v) => String(v.id) === String(id));
    if (!volunteer) throw new ApiError("Not found.", { status: 404 });
    if (volunteer.deleted_at) throw new ApiError("Deactivated accounts cannot be archived.", { status: 409 });
    volunteer.archived_at = new Date().toISOString();
    volunteer.archive_reason = String(reason || "manual_archive").trim();
    volunteer.is_active = false;
    appendMockActivityLog("volunteer_archived", "Volunteers", `Archived volunteer ${volunteer.name}.`);
    return { data: { ...volunteer }, message: "Volunteer archived." };
  }
  const cleanReason = String(reason || "").trim();
  return apiRequest(`/api/volunteers/${id}/archive`, {
    method: "POST",
    body: cleanReason ? { reason: cleanReason } : {},
  });
}

export async function reactivateVolunteer(id) {
  if (isMockMode()) {
    const volunteer = mockVolunteers.find((v) => String(v.id) === String(id));
    if (!volunteer) throw new ApiError("Not found.", { status: 404 });
    if (!volunteer.archived_at) throw new ApiError("Volunteer is not archived.", { status: 409 });
    volunteer.archived_at = null;
    volunteer.archive_reason = null;
    volunteer.is_active = true;
    volunteer.last_login_at = new Date().toISOString();
    appendMockActivityLog("volunteer_reactivated", "Volunteers", `Reactivated volunteer ${volunteer.name}.`);
    return { data: { ...volunteer }, message: "Volunteer reactivated." };
  }
  return apiRequest(`/api/volunteers/${id}/reactivate`, { method: "POST" });
}

export async function restoreVolunteer(id) {
  if (isMockMode()) {
    const volunteer = mockVolunteers.find((v) => String(v.id) === String(id));
    if (!volunteer) throw new ApiError("Not found.", { status: 404 });
    if (!volunteer.deleted_at) throw new ApiError("Volunteer is not soft-deleted.", { status: 409 });
    volunteer.deleted_at = null;
    volunteer.deletion_requested_at = null;
    volunteer.is_active = true;
    appendMockActivityLog("volunteer_restored", "Volunteers", `Restored soft-deleted volunteer ${volunteer.name}.`);
    return { data: { ...volunteer }, message: "Volunteer account restored." };
  }
  return apiRequest(`/api/volunteers/${id}/restore`, { method: "POST" });
}

export async function getAdmins(params = {}) {
  if (isMockMode()) {
    const { page = 1, per_page: perPage = 15 } = params;
    const safePerPage = Math.min(50, Math.max(1, Number(perPage) || 15));
    const total = mockAdmins.length;
    const lastPage = Math.max(1, Math.ceil(total / safePerPage));
    const safePage = Math.min(lastPage, Math.max(1, Number(page) || 1));
    const start = (safePage - 1) * safePerPage;
    return {
      data: mockAdmins.slice(start, start + safePerPage),
      message: "OK",
      meta: { page: safePage, per_page: safePerPage, total, last_page: lastPage },
    };
  }
  return apiRequest(`/api/admins${buildQuery(params)}`);
}

export async function createAdmin({
  name,
  first_name = "",
  middle_name = "",
  last_name = "",
  name_extension = "",
  email,
  password = "",
  role = "admin",
  rbac_preset = "",
  permissions = [],
  current_password,
}) {
  const cleanFirst = String(first_name || "").trim();
  const cleanMiddle = String(middle_name || "").trim();
  const cleanLast = String(last_name || "").trim();
  const cleanExt = String(name_extension || "").trim();
  const composedName = String(name || "").trim() || composeFullName({
    first_name: cleanFirst,
    middle_name: cleanMiddle,
    last_name: cleanLast,
    name_extension: cleanExt,
  });

  if (isMockMode()) {
    const errors = {};
    if (!composedName && !cleanFirst && !cleanLast) {
      errors.first_name = ["First name is required."];
      errors.last_name = ["Last name is required."];
    }
    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!cleanEmail) errors.email = ["The email field is required."];
    else if (mockAdmins.some((a) => a.email.toLowerCase() === cleanEmail)) {
      errors.email = ["The email has already been taken."];
    }
    if (String(password || "").trim()) {
      const pwErr = validatePassword(password);
      if (pwErr) errors.password = [pwErr];
    }
    if (!["admin", "superadmin"].includes(role)) {
      errors.role = ["The selected role is invalid."];
    }
    if (role === "superadmin" && !String(current_password || "").trim()) {
      errors.current_password = ["Please confirm your current password to create a Superadmin."];
    }
    if (Object.keys(errors).length) {
      throw new ApiError("The given data was invalid.", { status: 422, errors });
    }

    const nextId = mockAdmins.reduce((max, item) => Math.max(max, item.id), 0) + 1;
    const created = {
      id: nextId,
      name: composedName,
      first_name: cleanFirst || composedName.split(" ")[0] || "",
      middle_name: cleanMiddle || null,
      last_name: cleanLast || composedName.split(" ").slice(-1)[0] || "",
      name_extension: cleanExt || null,
      email: cleanEmail,
      email_verified_at: null,
      role,
      rbac_preset: rbac_preset || (role === "superadmin" ? "super_administrator" : "custom"),
      is_active: true,
      must_change_password: true,
      permissions: role === "superadmin" ? [...ALL_PERMISSION_KEYS] : [...permissions],
      created_at: new Date().toISOString(),
    };
    mockAdmins = [created, ...mockAdmins];
    appendMockActivityLog(
      "admin_created",
      "Admins",
      `Provisioned administrator ${composedName} (${cleanEmail}); temporary password emailed via Brevo.`,
    );
    return {
      data: { ...created },
      message: `Administrator account created. Onboarding credentials have been emailed to ${cleanEmail}.`,
    };
  }

  const body = {
    name: composedName,
    email: String(email || "").trim(),
    role,
    permissions: role === "superadmin" ? ALL_PERMISSION_KEYS : permissions,
  };
  if (cleanFirst) body.first_name = cleanFirst;
  if (cleanMiddle) body.middle_name = cleanMiddle;
  if (cleanLast) body.last_name = cleanLast;
  if (cleanExt) body.name_extension = cleanExt;
  if (rbac_preset) body.rbac_preset = rbac_preset;
  if (String(password || "").trim()) body.password = password;
  if (current_password) body.current_password = current_password;

  return apiRequest("/api/admins", {
    method: "POST",
    body,
  });
}

export async function updateAdmin(id, updates) {
  if (isMockMode()) {
    const admin = mockAdmins.find((a) => String(a.id) === String(id));
    if (!admin) throw new ApiError("Not found.", { status: 404 });
    if (updates.first_name !== undefined) admin.first_name = String(updates.first_name || "").trim();
    if (updates.middle_name !== undefined) admin.middle_name = String(updates.middle_name || "").trim() || null;
    if (updates.last_name !== undefined) admin.last_name = String(updates.last_name || "").trim();
    if (updates.name_extension !== undefined) admin.name_extension = String(updates.name_extension || "").trim() || null;
    if (updates.name !== undefined) admin.name = String(updates.name).trim();
    else if (
      updates.first_name !== undefined ||
      updates.last_name !== undefined ||
      updates.middle_name !== undefined ||
      updates.name_extension !== undefined
    ) {
      admin.name = composeFullName(admin);
    }
    if (updates.role !== undefined) admin.role = updates.role;
    if (updates.rbac_preset !== undefined) admin.rbac_preset = updates.rbac_preset;
    if (updates.is_active !== undefined) admin.is_active = Boolean(updates.is_active);
    if (updates.permissions !== undefined) {
      admin.permissions = admin.role === "superadmin" ? [...ALL_PERMISSION_KEYS] : [...updates.permissions];
    }
    return { data: { ...admin }, message: "Admin updated." };
  }
  return apiRequest(`/api/admins/${id}`, { method: "PUT", body: updates });
}

function computeMockDisplayStatus(op) {
  if (op.status === "cancelled") return "cancelled";
  if (op.status === "completed") return "completed";
  const now = Date.now();
  const starts = new Date(op.starts_at).getTime();
  const ends = op.ends_at ? new Date(op.ends_at).getTime() : NaN;
  if (!Number.isNaN(ends) && ends <= now) return "completed";
  if (!Number.isNaN(starts) && starts <= now) return "ongoing";
  return "scheduled";
}

function hydrateMockOperation(op) {
  const signups = (mockSignupsByOp[String(op.id)] || []).filter((s) => s.status === "signed_up");
  const signedUpCount = signups.length;
  const slots = Number(op.volunteer_slots) || 1;
  const remaining = Math.max(slots - signedUpCount, 0);
  return {
    ...op,
    volunteer_slots: slots,
    signed_up_count: signedUpCount,
    remaining_slots: remaining,
    is_full: remaining === 0,
    display_status: computeMockDisplayStatus(op),
  };
}

export async function getZones() {
  if (isMockMode()) {
    return { data: DEFAULT_ZONES.map((z) => ({ ...z })), message: "OK" };
  }
  try {
    const res = await apiRequest("/api/zones");
    const rows = Array.isArray(res?.data) ? res.data.map(normalizeZone).filter(Boolean) : [];
    return {
      ...res,
      data: rows.length > 0 ? rows : DEFAULT_ZONES.map((z) => ({ ...z })),
    };
  } catch (err) {
    if (err?.status === 404 || err?.status === 501) {
      return { data: DEFAULT_ZONES.map((z) => ({ ...z })), source: "fallback", message: "OK" };
    }
    throw err;
  }
}

export async function getOperations(params = {}, { signal } = {}) {
  if (isMockMode()) {
    const { status, skill, hazard_type: hazardType, zone_code: zoneCode, search, archived, page = 1, per_page: perPage = 10 } = params;
    const showArchived = archived === true || archived === "true" || archived === 1 || archived === "1";
    let list = mockOperations
      .filter((op) => (showArchived ? Boolean(op.archived_at) : !op.archived_at))
      .map(hydrateMockOperation);

    if (status) {
      list = list.filter((op) => op.display_status === status);
    }
    if (hazardType) {
      list = list.filter((op) => op.hazard_type === hazardType);
    }
    if (zoneCode) {
      list = list.filter((op) => op.zone_code === zoneCode);
    }
    if (skill) {
      list = list.filter((op) => (op.skills || []).some((s) => String(s.id) === String(skill)));
    }
    if (search) {
      const q = search.toLowerCase();
      list = list.filter(
        (op) =>
          op.title.toLowerCase().includes(q) ||
          (op.description || "").toLowerCase().includes(q) ||
          op.location.toLowerCase().includes(q),
      );
    }

    const rank = { ongoing: 1, scheduled: 2, completed: 3, cancelled: 4 };
    list.sort((a, b) => {
      const ra = rank[a.display_status] || 5;
      const rb = rank[b.display_status] || 5;
      if (ra !== rb) return ra - rb;
      if (a.display_status === "ongoing") {
        return new Date(a.ends_at || 0).getTime() - new Date(b.ends_at || 0).getTime();
      }
      if (a.display_status === "scheduled") {
        return new Date(a.starts_at || 0).getTime() - new Date(b.starts_at || 0).getTime();
      }
      return new Date(b.starts_at || 0).getTime() - new Date(a.starts_at || 0).getTime();
    });

    const safePerPage = Math.min(50, Math.max(1, Number(perPage) || 10));
    const total = list.length;
    const lastPage = Math.max(1, Math.ceil(total / safePerPage));
    const safePage = Math.min(lastPage, Math.max(1, Number(page) || 1));
    const start = (safePage - 1) * safePerPage;

    return {
      data: list.slice(start, start + safePerPage),
      message: "OK",
      meta: { page: safePage, per_page: safePerPage, total, last_page: lastPage },
    };
  }

  return apiRequest(`/api/operations${buildQuery(params)}`, { signal });
}

export async function getOperation(id) {
  if (isMockMode()) {
    const op = mockOperations.find((item) => String(item.id) === String(id));
    if (!op) throw new ApiError("Not found.", { status: 404 });
    return { data: hydrateMockOperation(op), message: "OK" };
  }
  return apiRequest(`/api/operations/${id}`);
}

export async function createOperation({
  title,
  hazard_type = "",
  category = "",
  zone_code = "",
  description = "",
  location,
  starts_at,
  ends_at,
  volunteer_slots,
  safety_reminder,
  skills = [],
}) {
  if (isMockMode()) {
    const errors = {};
    if (!String(title || "").trim()) errors.title = ["The title field is required."];
    if (!String(location || "").trim()) errors.location = ["The location field is required."];
    if (!starts_at) errors.starts_at = ["The start date and time is required."];
    if (!ends_at) errors.ends_at = ["The end date and time is required."];
    else if (starts_at && new Date(ends_at).getTime() <= new Date(starts_at).getTime()) {
      errors.ends_at = ["The end time must be after the start time."];
    }
    const slots = Number(volunteer_slots);
    if (!Number.isInteger(slots) || slots < 1 || slots > 500) {
      errors.volunteer_slots = ["Volunteer slots must be an integer between 1 and 500."];
    }
    if (!String(safety_reminder || "").trim()) {
      errors.safety_reminder = ["The safety reminder field is required."];
    }
    if (Object.keys(errors).length) {
      throw new ApiError("The given data was invalid.", { status: 422, errors });
    }

    const nextId = mockOperations.reduce((max, item) => Math.max(max, item.id), 0) + 1;
    const skillObjs = (skills || [])
      .map((sid) => mockSkills.find((s) => String(s.id) === String(sid)))
      .filter(Boolean);

    const created = {
      id: nextId,
      title: String(title).trim(),
      hazard_type: String(hazard_type || "").trim() || null,
      category: String(category || "").trim() || null,
      zone_code: String(zone_code || "").trim() || null,
      description: String(description || "").trim() || null,
      location: String(location).trim(),
      starts_at: new Date(starts_at).toISOString(),
      ends_at: new Date(ends_at).toISOString(),
      volunteer_slots: slots,
      status: "scheduled",
      checkin_code: String(Math.floor(100000 + Math.random() * 900000)),
      safety_reminder: String(safety_reminder).trim(),
      safety_reminder_version: "1.0",
      skills: skillObjs,
      is_signed_up: false,
      created_at: new Date().toISOString(),
    };
    mockOperations = [created, ...mockOperations];
    mockSignupsByOp[String(nextId)] = [];
    return { data: hydrateMockOperation(created), message: "Operation created." };
  }

  const body = {
    title: String(title).trim(),
    description: String(description || "").trim() || null,
    location: String(location).trim(),
    starts_at,
    ends_at,
    volunteer_slots: Number(volunteer_slots),
    safety_reminder: String(safety_reminder).trim(),
    skills: (skills || []).map(Number),
  };
  if (String(hazard_type || "").trim()) body.hazard_type = String(hazard_type).trim();
  if (String(category || "").trim()) body.category = String(category).trim();
  if (String(zone_code || "").trim()) body.zone_code = String(zone_code).trim();

  return apiRequest("/api/operations", {
    method: "POST",
    body,
  });
}

const SCAN_ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const SCAN_MAX_BYTES = 5 * 1024 * 1024;

export async function scanOperationPaper(file) {
  if (!file) {
    throw new ApiError("Please select or capture an image of the operation form.", { status: 422 });
  }
  const mime = String(file.type || "").toLowerCase();
  if (mime && !SCAN_ALLOWED_TYPES.includes(mime)) {
    throw new ApiError("Unsupported image format. Please upload a JPG, PNG, or WEBP image.", {
      status: 422,
      errors: { image: ["Only JPG, PNG, or WEBP images are supported."] },
    });
  }
  if (typeof file.size === "number" && file.size > SCAN_MAX_BYTES) {
    throw new ApiError("Image exceeds the 5 MB file size limit.", {
      status: 422,
      errors: { image: ["Image must be 5 MB or smaller."] },
    });
  }

  if (isMockMode()) {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const yyyy = tomorrow.getFullYear();
    const mm = String(tomorrow.getMonth() + 1).padStart(2, "0");
    const dd = String(tomorrow.getDate()).padStart(2, "0");
    return {
      data: {
        title: "Flood Relief Distribution",
        description: "Distribute relief packs to affected families in Zone 3.",
        location: "Santolan Multi-Purpose Hall",
        starts_at: `${yyyy}-${mm}-${dd}T08:00:00+08:00`,
        ends_at: `${yyyy}-${mm}-${dd}T12:00:00+08:00`,
        volunteer_slots: 15,
        skills: [1, 3],
        safety_reminder: "Wear boots and bring drinking water.",
        warnings: ["End time was not clearly written; please verify."],
      },
      message: "Paper form scanned.",
    };
  }

  const apiUrl = getApiBaseUrl();
  const headers = { Accept: "application/json" };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const formData = new FormData();
  formData.append("image", file);

  let response;
  try {
    response = await fetch(`${apiUrl}/api/operations/scan-paper`, {
      method: "POST",
      headers,
      body: formData,
      cache: "no-store",
    });
  } catch (error) {
    throw new ApiError(
      error instanceof Error ? `Unable to reach the API: ${error.message}` : "Unable to reach the API.",
      { status: 0 },
    );
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    if (response.status === 401) {
      redirectToSignInOnUnauthorized();
    }
    const message = payload?.message || `Scan failed with HTTP ${response.status}.`;
    throw new ApiError(message, {
      status: response.status,
      errors: response.status === 422 ? payload?.errors || null : null,
    });
  }

  return payload;
}

export async function updateOperation(id, updates) {
  if (isMockMode()) {
    const op = mockOperations.find((item) => String(item.id) === String(id));
    if (!op) throw new ApiError("Not found.", { status: 404 });

    const hydrated = hydrateMockOperation(op);
    const errors = {};
    const nextStarts = updates.starts_at ?? op.starts_at;
    const nextEnds = updates.ends_at ?? op.ends_at;
    if (nextStarts && nextEnds && new Date(nextEnds).getTime() <= new Date(nextStarts).getTime()) {
      errors.ends_at = ["The end time must be after the start time."];
    }
    if (updates.volunteer_slots !== undefined) {
      const slots = Number(updates.volunteer_slots);
      if (!Number.isInteger(slots) || slots < 1 || slots > 500) {
        errors.volunteer_slots = ["Volunteer slots must be an integer between 1 and 500."];
      } else if (slots < hydrated.signed_up_count) {
        errors.volunteer_slots = ["The slot limit cannot be lower than the current sign-up count."];
      }
    }
    if (Object.keys(errors).length) {
      throw new ApiError("The given data was invalid.", { status: 422, errors });
    }

    if (updates.title !== undefined) op.title = String(updates.title).trim();
    if (updates.hazard_type !== undefined) op.hazard_type = String(updates.hazard_type || "").trim() || null;
    if (updates.category !== undefined) op.category = String(updates.category || "").trim() || null;
    if (updates.zone_code !== undefined) op.zone_code = String(updates.zone_code || "").trim() || null;
    if (updates.late_encoding_reason !== undefined) {
      op.late_encoding_reason = String(updates.late_encoding_reason || "").trim() || null;
    }
    if (updates.description !== undefined) op.description = String(updates.description || "").trim() || null;
    if (updates.location !== undefined) op.location = String(updates.location).trim();
    if (updates.starts_at !== undefined) op.starts_at = new Date(updates.starts_at).toISOString();
    if (updates.ends_at !== undefined) op.ends_at = new Date(updates.ends_at).toISOString();
    if (updates.volunteer_slots !== undefined) op.volunteer_slots = Number(updates.volunteer_slots);
    if (updates.safety_reminder !== undefined) op.safety_reminder = String(updates.safety_reminder).trim();
    if (updates.skills !== undefined) {
      op.skills = (updates.skills || [])
        .map((sid) => mockSkills.find((s) => String(s.id) === String(sid)))
        .filter(Boolean);
    }

    return { data: hydrateMockOperation(op), message: "Operation updated." };
  }

  const body = { ...updates };
  if (body.volunteer_slots !== undefined) body.volunteer_slots = Number(body.volunteer_slots);
  if (Array.isArray(body.skills)) body.skills = body.skills.map(Number);
  return apiRequest(`/api/operations/${id}`, { method: "PUT", body });
}

export async function completeOperation(id) {
  if (isMockMode()) {
    const op = mockOperations.find((item) => String(item.id) === String(id));
    if (!op) throw new ApiError("Not found.", { status: 404 });
    if (op.status !== "scheduled") {
      throw new ApiError("Only scheduled or ongoing operations can be completed.", { status: 409 });
    }
    op.status = "completed";
    const activeSignups = (mockSignupsByOp[String(op.id)] || []).filter((s) => s.status === "signed_up");
    for (const s of activeSignups) {
      const hasRow = mockAttendance.some(
        (row) => String(row.operation_id) === String(op.id) && String(row.user_id) === String(s.user_id),
      );
      if (!hasRow) {
        const nextId = mockAttendance.reduce((max, item) => Math.max(max, item.id), 0) + 1;
        mockAttendance = [
          {
            id: nextId,
            signup_id: nextId + 1000,
            operation_id: op.id,
            operation_title: op.title,
            user_id: s.user_id,
            volunteer_name: s.name,
            checkin_at: null,
            checkout_at: null,
            status: "absent",
            source: "app",
            hours: null,
            confirmed_by: null,
            confirmed_at: null,
          },
          ...mockAttendance,
        ];
      }
    }
    const hydrated = hydrateMockOperation(op);
    return {
      data: { id: hydrated.id, status: hydrated.status, display_status: hydrated.display_status },
      message: "Operation marked as completed.",
    };
  }
  return apiRequest(`/api/operations/${id}/complete`, { method: "POST" });
}

export async function cancelOperation(id, payload = {}) {
  const cleanReason =
    typeof payload === "string"
      ? payload.trim()
      : String(payload?.reason ?? payload?.cancellation_reason ?? "").trim();

  if (isMockMode()) {
    const op = mockOperations.find((item) => String(item.id) === String(id));
    if (!op) throw new ApiError("Not found.", { status: 404 });
    if (op.status !== "scheduled") {
      throw new ApiError("Only scheduled operations can be cancelled.", { status: 409 });
    }
    op.status = "cancelled";
    if (cleanReason) op.cancellation_reason = cleanReason;
    const hydrated = hydrateMockOperation(op);
    return {
      data: { id: hydrated.id, status: hydrated.status, display_status: hydrated.display_status },
      message: "Operation cancelled.",
    };
  }
  return apiRequest(`/api/operations/${id}/cancel`, {
    method: "POST",
    ...(cleanReason ? { body: { reason: cleanReason, cancellation_reason: cleanReason } } : {}),
  });
}

export async function archiveOperation(id) {
  if (isMockMode()) {
    const op = mockOperations.find((item) => String(item.id) === String(id));
    if (!op) throw new ApiError("Not found.", { status: 404 });
    const hydrated = hydrateMockOperation(op);
    if (!["completed", "cancelled"].includes(hydrated.display_status)) {
      throw new ApiError("Only completed or cancelled operations can be archived.", { status: 409 });
    }
    const actor = getMockCurrentUser();
    op.archived_at = new Date().toISOString();
    op.archived_by = actor?.id || 1;
    appendMockActivityLog("operation_archived", "Operations", `Archived operation: ${op.title}.`);
    return { data: hydrateMockOperation(op), message: "Operation archived." };
  }
  return apiRequest(`/api/operations/${id}/archive`, { method: "POST" });
}

export async function unarchiveOperation(id) {
  if (isMockMode()) {
    const op = mockOperations.find((item) => String(item.id) === String(id));
    if (!op) throw new ApiError("Not found.", { status: 404 });
    if (!op.archived_at) throw new ApiError("Operation is not archived.", { status: 409 });
    op.archived_at = null;
    op.archived_by = null;
    appendMockActivityLog("operation_unarchived", "Operations", `Restored operation from archive: ${op.title}.`);
    return { data: hydrateMockOperation(op), message: "Operation restored from archive." };
  }
  return apiRequest(`/api/operations/${id}/unarchive`, { method: "POST" });
}

export async function getRecommendedVolunteers(operationId) {
  const buildFallback = () => {
    const op = mockOperations.find((item) => String(item.id) === String(operationId)) || mockOperations[0];
    const ranked = rankVolunteersMcda(op, mockVolunteers, mockAttendance);
    return {
      data: ranked.volunteers,
      meta: { skill_gaps: ranked.skill_gaps, weights: { skill: 40, proximity: 25, reliability: 20, workload: 15 } },
      message: "OK",
    };
  };

  if (isMockMode()) {
    return buildFallback();
  }
  try {
    return await apiRequest(`/api/operations/${operationId}/recommended-volunteers`);
  } catch (err) {
    if (err?.status === 404 || err?.status === 501) {
      return { ...buildFallback(), source: "fallback" };
    }
    throw err;
  }
}

export async function getOperationMessages(operationId) {
  if (isMockMode()) {
    const op = mockOperations.find((item) => String(item.id) === String(operationId));
    const display = op ? computeMockDisplayStatus(op) : "scheduled";
    return {
      data: [...(mockOperationMessages[String(operationId)] || [])],
      meta: { is_locked: display === "completed" || display === "cancelled", display_status: display },
      message: "OK",
    };
  }
  try {
    return await apiRequest(`/api/operations/${operationId}/messages`);
  } catch (err) {
    if (err?.status === 404 || err?.status === 501) {
      return {
        data: [...(mockOperationMessages[String(operationId)] || [])],
        meta: { is_locked: false },
        source: "fallback",
        message: "OK",
      };
    }
    throw err;
  }
}

export async function postOperationMessage(operationId, { message, is_pinned = false }) {
  const cleanMsg = String(message || "").trim();
  if (!cleanMsg) {
    throw new ApiError("Message cannot be empty.", {
      status: 422,
      errors: { message: ["Please enter a message before sending."] },
    });
  }
  if (isMockMode()) {
    const op = mockOperations.find((item) => String(item.id) === String(operationId));
    const display = op ? computeMockDisplayStatus(op) : "scheduled";
    if (display === "completed" || display === "cancelled") {
      throw new ApiError("This operation has ended. Team chat is locked (read-only).", { status: 409 });
    }
    const actor = getMockCurrentUser();
    const list = mockOperationMessages[String(operationId)] || [];
    const created = {
      id: Date.now(),
      sender_name: actor?.name || "Coordinator",
      sender_role: "Coordinator",
      message: cleanMsg,
      is_pinned: Boolean(is_pinned),
      created_at: new Date().toISOString(),
    };
    mockOperationMessages[String(operationId)] = [...list, created];
    return { data: created, message: is_pinned ? "Pinned announcement posted." : "Message sent." };
  }
  return apiRequest(`/api/operations/${operationId}/messages`, {
    method: "POST",
    body: { message: cleanMsg, is_pinned: Boolean(is_pinned) },
  });
}

export async function getAdminReadinessAnalytics() {
  const buildFallback = () => {
    const approvedCount = mockVolunteers.filter((v) => v.status === "approved" && v.is_active !== false).length;
    const standbyCount = mockVolunteers.filter(
      (v) => v.status === "approved" && v.is_active !== false && v.availability === "available",
    ).length;
    const activeOps = mockOperations.filter((op) => !op.archived_at && op.status === "scheduled").length;
    const urgentHazards = mockHazards.filter((h) => h.status === "reported" || h.status === "verified").length;
    const readinessScore = Math.max(35, Math.min(98, 62 + standbyCount * 6 + activeOps * 4 - urgentHazards * 4));

    return {
      data: {
        readiness_score: readinessScore,
        readiness_level: readinessScore >= 75 ? "High Readiness" : readinessScore >= 55 ? "Moderate Readiness" : "Elevated Alert",
        standby_volunteers: standbyCount,
        approved_volunteers: approvedCount,
        open_urgent_hazards: urgentHazards,
        weather: {
          condition: "Scattered Monsoon Showers",
          temp_c: 29,
          precipitation_mm: 6.4,
          rainfall_risk: "Moderate",
          fire_risk: "Low",
          source: "Open-Meteo",
        },
        monthly_trends: [
          { month: "Jan", flood: 1, fire: 2 },
          { month: "Feb", flood: 1, fire: 3 },
          { month: "Mar", flood: 0, fire: 5 },
          { month: "Apr", flood: 0, fire: 6 },
          { month: "May", flood: 1, fire: 4 },
          { month: "Jun", flood: 4, fire: 2 },
          { month: "Jul", flood: 7, fire: 1 },
          { month: "Aug", flood: 8, fire: 1 },
          { month: "Sep", flood: 6, fire: 1 },
          { month: "Oct", flood: 5, fire: 2 },
          { month: "Nov", flood: 4, fire: 2 },
          { month: "Dec", flood: 3, fire: 2 },
        ],
        pre_alerts: [
          {
            id: "pre-1",
            severity: "warning",
            title: "Pre-Rainy Drainage Priority (Zone 4 & Zone 2)",
            message: "Historical flood incidents rise between July–November. Recommend scheduling preventive clearing in Paseo de Animales & Tawiran.",
          },
          {
            id: "pre-2",
            severity: "info",
            title: "Dry-Season Fire Readiness Window (Mar–May)",
            message: "Historical structural fire calls peak in March–May around dense M. De Leon West compounds.",
          },
        ],
        skill_gaps: [
          { skill: "Basic First Aid / CPR", standby: 1, recommended: 3, status: "low" },
          { skill: "Relief Goods Packing", standby: 2, recommended: 3, status: "moderate" },
          { skill: "Debris Clearing & Heavy Lifting", standby: 1, recommended: 2, status: "low" },
        ],
      },
      message: "OK",
    };
  };

  if (isMockMode()) {
    return buildFallback();
  }
  try {
    return await apiRequest("/api/admin/analytics/readiness");
  } catch (err) {
    if (err?.status === 404 || err?.status === 501) {
      return { ...buildFallback(), source: "fallback" };
    }
    throw err;
  }
}

export async function verifyVolunteerCertificate(code) {
  const cleanCode = String(code || "").trim().toUpperCase();
  if (!cleanCode) {
    throw new ApiError("Certificate verification code is required.", { status: 422 });
  }

  const mockCerts = {
    "ESAGIP-CERT-2026-0001": {
      valid: true,
      certificate_code: "ESAGIP-CERT-2026-0001",
      volunteer_code: "ESAGIP-VOL-0105",
      volunteer_name: "Maria Santos",
      zone_name: "Zone 2 — Tawiran / Amang Rodriguez",
      readiness_tier: "Rapid Responder",
      confirmed_hours: 18.5,
      operations_completed: 4,
      skills: ["Basic First Aid / CPR", "Relief Goods Packing"],
      issued_at: "2026-12-08T16:30:00+08:00",
      signature_hash: "hmac-sha256:9f84c2e1...b73a10d4",
      verified_by: "Barangay Santolan BDRRMC",
    },
    "ESAGIP-CERT-2026-0104": {
      valid: true,
      certificate_code: "ESAGIP-CERT-2026-0104",
      volunteer_code: "ESAGIP-VOL-0104",
      volunteer_name: "Juan Dela Cruz",
      zone_name: "Zone 3 — F. Mariano / Concepcion",
      readiness_tier: "Field-Ready",
      confirmed_hours: 12.0,
      operations_completed: 3,
      skills: ["Boat / Bangka Operator", "Donation Sorting"],
      issued_at: "2026-12-06T14:00:00+08:00",
      signature_hash: "hmac-sha256:3a11d8c7...40e91b22",
      verified_by: "Barangay Santolan BDRRMC",
    },
  };

  if (isMockMode()) {
    const match = mockCerts[cleanCode];
    if (!match) {
      return {
        data: { valid: false, certificate_code: cleanCode },
        message: "Certificate code was not found or failed HMAC signature verification.",
      };
    }
    return { data: match, message: "Verified digital volunteer credential." };
  }

  const apiUrl = getApiBaseUrl();
  let response;
  try {
    response = await fetch(`${apiUrl}/api/verify/certificates/${encodeURIComponent(cleanCode)}`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
  } catch (err) {
    throw new ApiError(err instanceof Error ? err.message : "Unable to verify certificate.", { status: 0 });
  }
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  if (response.status === 404) {
    if (mockCerts[cleanCode]) {
      return { data: mockCerts[cleanCode], source: "fallback", message: "Verified demo credential." };
    }
    return {
      data: { valid: false, certificate_code: cleanCode },
      message: payload?.message || "Certificate not found or invalid.",
    };
  }
  if (!response.ok) {
    throw new ApiError(payload?.message || `Verification failed (HTTP ${response.status}).`, {
      status: response.status,
    });
  }
  return {
    data: { valid: true, ...(payload?.data || payload) },
    message: payload?.message || "Verified.",
  };
}

const FIELD_REPORT_STATUS_QUERY_MAP = {
  pending: "pending_review",
  reported: "pending_review",
  converted: "converted_to_operation",
  referred: "referred_lgu",
};

export async function getHazardReports(params = {}) {
  const filterMock = () => {
    let list = mockHazards.map((h) => ({ ...h }));
    if (params.status) list = list.filter((h) => h.status === params.status);
    if (params.hazard_type) list = list.filter((h) => h.hazard_type === params.hazard_type);
    list.sort((a, b) => (b.upvotes_count || 0) - (a.upvotes_count || 0));
    return { data: list, message: "OK" };
  };

  if (isMockMode()) return filterMock();
  const mappedParams = { ...params };
  if (mappedParams.status && FIELD_REPORT_STATUS_QUERY_MAP[mappedParams.status]) {
    mappedParams.status = FIELD_REPORT_STATUS_QUERY_MAP[mappedParams.status];
  }
  try {
    return await apiRequest(`/api/admin/field-reports${buildQuery(mappedParams)}`);
  } catch (err) {
    if (err?.status === 404 || err?.status === 501) {
      return { ...filterMock(), source: "fallback" };
    }
    throw err;
  }
}

export async function triageHazardReport(id, { action, notes = "", operation_id = null } = {}) {
  const updateLocal = () => {
    const item = mockHazards.find((h) => String(h.id) === String(id));
    if (!item) throw new ApiError("Hazard report not found.", { status: 404 });
    const statusMap = {
      verify: "verified",
      convert: "converted",
      refer: "referred",
      out_of_scope: "out_of_scope",
      fix: "fixed",
    };
    const nextStatus = statusMap[action] || action;
    item.status = nextStatus;
    if (String(notes || "").trim()) item.triage_notes = String(notes).trim();
    if (operation_id) item.converted_operation_id = operation_id;
    return { data: { ...item }, message: `Hazard marked as ${nextStatus}.` };
  };

  if (isMockMode()) return updateLocal();
  const backendStatusMap = {
    refer: "referred_lgu",
    referred: "referred_lgu",
    referred_lgu: "referred_lgu",
    out_of_scope: "out_of_scope",
  };
  const backendStatus = backendStatusMap[action] || action;
  try {
    return await apiRequest(`/api/admin/field-reports/${id}/triage`, {
      method: "POST",
      body: {
        status: backendStatus,
        admin_note: String(notes || "").trim() || null,
      },
    });
  } catch (err) {
    if (err?.status === 404 || err?.status === 501) {
      return { ...updateLocal(), source: "fallback" };
    }
    throw err;
  }
}

export async function convertHazardReport(id, operationPayload = {}) {
  if (isMockMode()) {
    const created = await createOperation(operationPayload);
    const createdId = created?.data?.id || null;
    await triageHazardReport(id, {
      action: "convert",
      operation_id: createdId,
      notes: `Converted into scheduled operation${createdId ? ` #${createdId}` : ""}.`,
    });
    return created;
  }
  return apiRequest(`/api/admin/field-reports/${id}/convert`, {
    method: "POST",
    body: operationPayload,
  });
}

function normalizeCommunityMapPayload(rawData, fallbackZones = DEFAULT_ZONES) {
  const zones = Array.isArray(rawData?.zones) && rawData.zones.length
    ? rawData.zones.map(normalizeZone).filter(Boolean)
    : fallbackZones;
  const zoneCoords = new Map(zones.map((z) => [z.code, z]));
  const rawPins = Array.isArray(rawData?.pins) ? [...rawData.pins] : [];

  if (rawPins.length === 0) {
    const rawZoneList = Array.isArray(rawData?.zones) ? rawData.zones : [];
    const zoneOps = rawZoneList.flatMap((z) =>
      (Array.isArray(z?.operations) ? z.operations : []).map((op) => ({
        ...op,
        zone_code: op.zone_code || z.zone_code || z.code,
        zone_name: op.zone_name || z.zone_name || z.name,
        lat: op.lat ?? op.latitude ?? z.latitude ?? z.lat,
        lng: op.lng ?? op.longitude ?? z.longitude ?? z.lng,
      })),
    );
    const zoneHazards = rawZoneList.flatMap((z) =>
      (Array.isArray(z?.urgent_reports) ? z.urgent_reports : []).map((h) => ({
        ...h,
        zone_code: h.zone_code || z.zone_code || z.code,
        zone_name: h.zone_name || z.zone_name || z.name,
        lat: h.lat ?? h.latitude ?? z.latitude ?? z.lat,
        lng: h.lng ?? h.longitude ?? z.longitude ?? z.lng,
      })),
    );

    const opsSource = Array.isArray(rawData?.operations) && rawData.operations.length
      ? rawData.operations
      : zoneOps;
    const hazardsSource = Array.isArray(rawData?.hazards) && rawData.hazards.length
      ? rawData.hazards
      : zoneHazards;

    opsSource.forEach((op, idx) => {
      const displayStatus = op.display_status || op.status || "scheduled";
      if (displayStatus !== "ongoing" && displayStatus !== "scheduled") return;
      const z = zoneCoords.get(op.zone_code) || fallbackZones[idx % fallbackZones.length];
      rawPins.push({
        id: `op-${op.id}`,
        kind: displayStatus === "ongoing" ? "ongoing_operation" : "scheduled_operation",
        title: op.title,
        subtitle: op.location || op.zone_name || z.name,
        status: displayStatus,
        hazard_type: op.hazard_type || "flood",
        zone_code: z.code,
        zone_name: z.name,
        lat: Number(op.lat ?? op.latitude) || z.lat + idx * 0.00025,
        lng: Number(op.lng ?? op.longitude) || z.lng + idx * 0.00025,
      });
    });

    hazardsSource.forEach((h, idx) => {
      if (h.status === "fixed" || h.status === "out_of_scope" || h.status === "converted_to_operation") return;
      const z = zoneCoords.get(h.zone_code) || fallbackZones[idx % fallbackZones.length];
      rawPins.push({
        id: `hazard-${h.id}`,
        kind: "urgent_hazard",
        title: h.title,
        subtitle: `${h.location || h.zone_name || z.name} · +${h.upvotes_count || 0} upvotes (${h.status || "pending_review"})`,
        status: h.status || "pending_review",
        hazard_type: h.hazard_type || "flood",
        zone_code: z.code,
        zone_name: z.name,
        lat: Number(h.lat ?? h.latitude) || z.lat - 0.0003 * (idx + 1),
        lng: Number(h.lng ?? h.longitude) || z.lng + 0.0002 * (idx + 1),
      });
    });

    (rawData?.evacuation_centers || []).forEach((center, idx) => {
      const z = zoneCoords.get(center.zone_code) || fallbackZones[(idx + 5) % fallbackZones.length];
      rawPins.push({
        id: `center-${center.id}`,
        kind: "evacuation_center",
        title: center.name,
        subtitle: center.address || z.name,
        status: center.status || "open",
        zone_code: z.code,
        zone_name: z.name,
        lat: Number(center.lat ?? center.latitude) || z.lat + 0.00035 * (idx + 1),
        lng: Number(center.lng ?? center.longitude) || z.lng - 0.00025 * (idx + 1),
      });
    });
  }

  const hydratedPins = rawPins.map((pin, idx) => {
    const fallbackZone = zoneCoords.get(pin.zone_code) || fallbackZones[idx % fallbackZones.length];
    const lat = Number(pin.lat ?? pin.latitude);
    const lng = Number(pin.lng ?? pin.longitude);
    return {
      ...pin,
      zone_code: pin.zone_code || fallbackZone.code,
      zone_name: pin.zone_name || fallbackZone.name,
      lat: Number.isFinite(lat) ? lat : fallbackZone.lat + idx * 0.00018,
      lng: Number.isFinite(lng) ? lng : fallbackZone.lng - idx * 0.00018,
    };
  });

  return {
    center: {
      lat: Number(rawData?.center?.lat) || 14.6148,
      lng: Number(rawData?.center?.lng) || 121.0898,
      zoom: Number(rawData?.center?.zoom) || 16,
    },
    zones,
    pins: hydratedPins,
  };
}

export async function getCommunityMap() {
  const buildFallback = () => {
    const zoneCoords = new Map(DEFAULT_ZONES.map((z) => [z.code, z]));
    const activeOps = mockOperations
      .filter((op) => !op.archived_at && op.status === "scheduled")
      .map(hydrateMockOperation)
      .filter((op) => op.display_status === "ongoing" || op.display_status === "scheduled");

    const pins = [];
    activeOps.forEach((op, idx) => {
      const z = zoneCoords.get(op.zone_code) || DEFAULT_ZONES[idx % DEFAULT_ZONES.length];
      pins.push({
        id: `op-${op.id}`,
        kind: op.display_status === "ongoing" ? "ongoing_operation" : "scheduled_operation",
        title: op.title,
        subtitle: `${op.location} · ${op.signed_up_count}/${op.volunteer_slots} slots`,
        status: op.display_status,
        hazard_type: op.hazard_type || "flood",
        zone_code: z.code,
        zone_name: z.name,
        lat: z.lat + idx * 0.00025,
        lng: z.lng + idx * 0.00025,
      });
    });

    mockHazards
      .filter((h) => ["pending", "reported", "verified", "converted"].includes(h.status))
      .forEach((h, idx) => {
        const z = zoneCoords.get(h.zone_code) || DEFAULT_ZONES[0];
        pins.push({
          id: `hazard-${h.id}`,
          kind: "urgent_hazard",
          title: h.title,
          subtitle: `${h.location} · +${h.upvotes_count || 0} upvotes (${h.status})`,
          status: h.status,
          hazard_type: h.hazard_type || "flood",
          zone_code: z.code,
          zone_name: z.name,
          lat: z.lat - 0.0003 * (idx + 1),
          lng: z.lng + 0.0002 * (idx + 1),
        });
      });

    (mockCommunityItems ? mockEvacuationCenters : []).forEach((center, idx) => {
      const z = DEFAULT_ZONES[(idx + 5) % DEFAULT_ZONES.length];
      pins.push({
        id: `center-${center.id}`,
        kind: "evacuation_center",
        title: center.name,
        subtitle: center.address,
        status: center.status || "open",
        zone_code: z.code,
        zone_name: z.name,
        lat: z.lat + 0.00035 * (idx + 1),
        lng: z.lng - 0.00025 * (idx + 1),
      });
    });

    return {
      data: {
        center: { lat: 14.6148, lng: 121.0898, zoom: 16 },
        zones: DEFAULT_ZONES,
        pins,
      },
      message: "OK",
    };
  };

  if (isMockMode()) return buildFallback();
  try {
    const res = await apiRequest("/api/community/map");
    const normalized = normalizeCommunityMapPayload(res?.data || res, DEFAULT_ZONES);
    const hasOpPins = normalized.pins.some(
      (p) => p.kind === "ongoing_operation" || p.kind === "scheduled_operation",
    );
    const hasHazardPins = normalized.pins.some((p) => p.kind === "urgent_hazard");
    const hasCenterPins = normalized.pins.some((p) => p.kind === "evacuation_center");
    if (hasOpPins && hasHazardPins && hasCenterPins) {
      return { ...res, data: normalized };
    }
    // Enrich missing operation/hazard/center pins directly from live API endpoints
    // (e.g. when /api/community/map omits operations without zone_code or returns only centers).
    const [opsRes, hazardsRes, centersRes] = await Promise.all([
      hasOpPins ? Promise.resolve(null) : apiRequest("/api/operations?per_page=20").catch(() => null),
      hasHazardPins ? Promise.resolve(null) : apiRequest("/api/admin/field-reports").catch(() => null),
      hasCenterPins ? Promise.resolve(null) : apiRequest("/api/admin/evacuation-centers").catch(() => null),
    ]);
    const merged = normalizeCommunityMapPayload(
      {
        ...(res?.data || {}),
        ...(opsRes?.data ? { operations: opsRes.data } : {}),
        ...(hazardsRes?.data ? { hazards: hazardsRes.data } : {}),
        ...(res?.data?.evacuation_centers?.length
          ? {}
          : { evacuation_centers: centersRes?.data || mockEvacuationCenters }),
      },
      DEFAULT_ZONES,
    );
    return { ...res, data: merged };
  } catch (err) {
    if (err?.status === 404 || err?.status === 501) {
      return { ...buildFallback(), source: "fallback" };
    }
    throw err;
  }
}

export async function getNotifications() {
  if (isMockMode()) {
    const list = mockNotifications.map((n) => ({ ...n }));
    return {
      data: list,
      meta: { unread_count: list.filter((n) => !n.is_read).length },
      message: "OK",
    };
  }
  try {
    return await apiRequest("/api/notifications");
  } catch (err) {
    if (err?.status === 404 || err?.status === 501) {
      const list = mockNotifications.map((n) => ({ ...n }));
      return {
        data: list,
        meta: { unread_count: list.filter((n) => !n.is_read).length },
        source: "fallback",
        message: "OK",
      };
    }
    throw err;
  }
}

export async function markNotificationRead(id) {
  const localMark = () => {
    mockNotifications = mockNotifications.map((n) =>
      String(n.id) === String(id) ? { ...n, is_read: true } : n,
    );
    return { data: { id, is_read: true }, message: "OK" };
  };
  if (isMockMode()) return localMark();
  try {
    return await apiRequest(`/api/notifications/${id}/read`, { method: "POST" });
  } catch (err) {
    if (err?.status === 404 || err?.status === 501) return localMark();
    throw err;
  }
}

export async function markAllNotificationsRead() {
  const localMarkAll = () => {
    mockNotifications = mockNotifications.map((n) => ({ ...n, is_read: true }));
    return { message: "All notifications marked as read." };
  };
  if (isMockMode()) return localMarkAll();
  try {
    return await apiRequest("/api/notifications/read-all", { method: "POST" });
  } catch (err) {
    if (err?.status === 404 || err?.status === 501) return localMarkAll();
    throw err;
  }
}

export async function getSignups(operationId, params = {}) {
  if (isMockMode()) {
    const op = mockOperations.find((item) => String(item.id) === String(operationId));
    if (!op) throw new ApiError("Not found.", { status: 404 });
    const rows = (mockSignupsByOp[String(operationId)] || []).filter((s) => s.status === "signed_up");
    const { page = 1, per_page: perPage = 50 } = params;
    const safePerPage = Math.min(50, Math.max(1, Number(perPage) || 50));
    const total = rows.length;
    const lastPage = Math.max(1, Math.ceil(total / safePerPage));
    const safePage = Math.min(lastPage, Math.max(1, Number(page) || 1));
    const start = (safePage - 1) * safePerPage;
    return {
      data: rows.slice(start, start + safePerPage),
      message: "OK",
      meta: { page: safePage, per_page: safePerPage, total, last_page: lastPage },
    };
  }
  return apiRequest(`/api/operations/${operationId}/signups${buildQuery(params)}`);
}

export async function removeSignup(operationId, userId) {
  if (isMockMode()) {
    const rows = mockSignupsByOp[String(operationId)] || [];
    const target = rows.find((r) => String(r.user_id) === String(userId));
    if (!target) throw new ApiError("Not found.", { status: 404 });
    target.status = "cancelled";
    return { data: null, message: "Volunteer removed from operation." };
  }
  return apiRequest(`/api/operations/${operationId}/signups/${userId}`, { method: "DELETE" });
}

function computeMockHours(record) {
  if (record.status !== "confirmed" || !record.checkin_at || !record.checkout_at) {
    return null;
  }
  const diffMs = new Date(record.checkout_at).getTime() - new Date(record.checkin_at).getTime();
  if (Number.isNaN(diffMs) || diffMs <= 0) return null;
  return Math.round((diffMs / 3600000) * 100) / 100;
}

export async function getAttendance(params = {}, { signal } = {}) {
  if (isMockMode()) {
    const { operation_id: operationId, status, mine, page = 1 } = params;
    let scoped = mockAttendance.map((row) => ({ ...row, hours: computeMockHours(row) }));

    if (operationId) {
      scoped = scoped.filter((row) => String(row.operation_id) === String(operationId));
    }

    if (mine) {
      const actor = getMockCurrentUser();
      scoped = scoped.filter((row) => String(row.user_id) === String(actor?.id));
    }

    const counts = {
      confirmed: scoped.filter((row) => row.status === "confirmed").length,
      pending: scoped.filter((row) => row.status === "pending").length,
      total: scoped.length,
    };

    let filtered = scoped;
    if (status) {
      filtered = scoped.filter((row) => row.status === status);
    }

    const perPage = 10;
    const total = filtered.length;
    const lastPage = Math.max(1, Math.ceil(total / perPage));
    const safePage = Math.min(lastPage, Math.max(1, Number(page) || 1));
    const start = (safePage - 1) * perPage;

    return {
      data: filtered.slice(start, start + perPage),
      counts,
      meta: { page: safePage, per_page: perPage, total, last_page: lastPage },
      message: "OK",
    };
  }

  return apiRequest(`/api/admin/attendance${buildQuery(params)}`, { signal });
}

const mockPersonalAttendance = [];

export async function getMyAdminAttendance(params = {}, { signal } = {}) {
  if (isMockMode()) {
    const actor = getMockCurrentUser();
    const mine = mockPersonalAttendance.filter((row) => String(row.user_id) === String(actor?.id));
    const activeShift = mine.find((row) => row.status === "active") || null;
    const totalHours = mine
      .filter((row) => row.status === "completed")
      .reduce((sum, row) => sum + (Number(row.hours_rendered) || 0), 0);
    const page = Math.max(1, Number(params.page) || 1);
    const perPage = 10;
    const total = mine.length;
    const lastPage = Math.max(1, Math.ceil(total / perPage));
    const start = (page - 1) * perPage;
    return {
      data: mine.slice(start, start + perPage),
      active_shift: activeShift,
      summary: {
        total_shifts: total,
        total_hours_rendered: Math.round(totalHours * 100) / 100,
      },
      meta: { page, per_page: perPage, total, last_page: lastPage },
      message: "OK",
    };
  }

  return apiRequest(`/api/admin/me/attendance${buildQuery(params)}`, { signal });
}

export async function adminPersonalCheckin(payload = {}) {
  if (isMockMode()) {
    const actor = getMockCurrentUser();
    const active = mockPersonalAttendance.find(
      (row) => String(row.user_id) === String(actor?.id) && row.status === "active",
    );
    if (active) {
      throw new ApiError("You are already checked in for an active shift.", { status: 422 });
    }
    const created = {
      id: Date.now(),
      user_id: actor?.id ?? 1,
      admin_name: actor?.name || "Admin",
      checked_in_at: new Date().toISOString(),
      checked_out_at: null,
      hours_rendered: null,
      status: "active",
      notes: payload?.notes ? String(payload.notes).trim() : null,
    };
    mockPersonalAttendance.unshift(created);
    return { data: created, message: "Checked in successfully." };
  }

  return apiRequest("/api/admin/me/attendance/checkin", {
    method: "POST",
    body: payload,
  });
}

export async function adminPersonalCheckout(payload = {}) {
  if (isMockMode()) {
    const actor = getMockCurrentUser();
    const active = mockPersonalAttendance.find(
      (row) => String(row.user_id) === String(actor?.id) && row.status === "active",
    );
    if (!active) {
      throw new ApiError("No active shift found to check out from.", { status: 422 });
    }
    const now = new Date();
    const diffHours = Math.max(0, (now.getTime() - new Date(active.checked_in_at).getTime()) / 3600000);
    active.checked_out_at = now.toISOString();
    active.hours_rendered = Math.round(diffHours * 100) / 100;
    active.status = "completed";
    if (payload?.notes && String(payload.notes).trim()) {
      active.notes = String(payload.notes).trim();
    }
    return { data: active, message: "Checked out successfully." };
  }

  return apiRequest("/api/admin/me/attendance/checkout", {
    method: "POST",
    body: payload,
  });
}

export async function confirmAttendance(id) {
  if (isMockMode()) {
    const record = mockAttendance.find((row) => String(row.id) === String(id));
    if (!record) throw new ApiError("Not found.", { status: 404 });
    if (record.status !== "pending") {
      throw new ApiError("Only pending attendance records can be confirmed.", { status: 409 });
    }
    if (!record.checkout_at) {
      throw new ApiError(
        "Cannot confirm attendance before the volunteer checks out. Use Release & Confirm Early instead.",
        { status: 409 },
      );
    }
    const actor = getMockCurrentUser();
    record.status = "confirmed";
    record.confirmed_by = actor?.id || 1;
    record.confirmed_at = new Date().toISOString();
    record.hours = computeMockHours(record);
    return { data: { ...record }, message: "Attendance confirmed." };
  }
  return apiRequest(`/api/attendance/${id}/confirm`, { method: "POST" });
}

export async function rejectAttendance(id) {
  if (isMockMode()) {
    const record = mockAttendance.find((row) => String(row.id) === String(id));
    if (!record) throw new ApiError("Not found.", { status: 404 });
    if (record.status !== "pending") {
      throw new ApiError("Only pending attendance records can be rejected.", { status: 409 });
    }
    record.status = "rejected";
    record.confirmed_by = null;
    record.confirmed_at = null;
    record.hours = null;
    return { data: { ...record }, message: "Attendance rejected." };
  }
  return apiRequest(`/api/attendance/${id}/reject`, { method: "POST" });
}

export async function addManualAttendance(operationId, { user_id, checkin_at, checkout_at }) {
  if (isMockMode()) {
    const op = mockOperations.find((item) => String(item.id) === String(operationId));
    if (!op) throw new ApiError("Not found.", { status: 404 });
    if (op.status === "cancelled") {
      throw new ApiError("Manual attendance cannot be recorded for a cancelled operation.", { status: 409 });
    }
    const errors = {};
    if (!user_id) errors.user_id = ["Please select a signed-up volunteer."];
    if (!checkin_at) errors.checkin_at = ["Check-in time is required."];
    if (!checkout_at) errors.checkout_at = ["Check-out time is required."];
    else if (checkin_at && new Date(checkout_at).getTime() <= new Date(checkin_at).getTime()) {
      errors.checkout_at = ["Check-out time must be after check-in time."];
    }
    if (Object.keys(errors).length) {
      throw new ApiError("The given data was invalid.", { status: 422, errors });
    }

    const signup = (mockSignupsByOp[String(op.id)] || []).find(
      (s) => s.status === "signed_up" && String(s.user_id) === String(user_id),
    );
    if (!signup) {
      throw new ApiError("Volunteer is not signed up for this operation.", { status: 409 });
    }

    const actor = getMockCurrentUser();
    const existing = mockAttendance.find(
      (row) => String(row.operation_id) === String(op.id) && String(row.user_id) === String(user_id),
    );

    if (existing) {
      existing.checkin_at = new Date(checkin_at).toISOString();
      existing.checkout_at = new Date(checkout_at).toISOString();
      existing.source = "manual";
      existing.status = "confirmed";
      existing.confirmed_by = actor?.id || 1;
      existing.confirmed_at = new Date().toISOString();
      existing.hours = computeMockHours(existing);
      return { data: { ...existing }, message: "Manual attendance recorded." };
    }

    const nextId = mockAttendance.reduce((max, item) => Math.max(max, item.id), 0) + 1;
    const created = {
      id: nextId,
      signup_id: nextId + 1000,
      operation_id: op.id,
      operation_title: op.title,
      user_id: signup.user_id,
      volunteer_name: signup.name,
      checkin_at: new Date(checkin_at).toISOString(),
      checkout_at: new Date(checkout_at).toISOString(),
      status: "confirmed",
      source: "manual",
      confirmed_by: actor?.id || 1,
      confirmed_at: new Date().toISOString(),
    };
    created.hours = computeMockHours(created);
    mockAttendance = [created, ...mockAttendance];
    return { data: { ...created }, message: "Manual attendance recorded." };
  }

  return apiRequest(`/api/operations/${operationId}/attendance/manual`, {
    method: "POST",
    body: {
      user_id: Number(user_id),
      checkin_at,
      checkout_at,
    },
  });
}

export async function regenerateCheckinCode(operationId) {
  if (isMockMode()) {
    const op = mockOperations.find((item) => String(item.id) === String(operationId));
    if (!op) throw new ApiError("Not found.", { status: 404 });
    if (op.status !== "scheduled") {
      throw new ApiError("Check-in code can only be regenerated for scheduled operations.", { status: 409 });
    }
    let nextCode = String(Math.floor(100000 + Math.random() * 900000));
    if (nextCode === op.checkin_code) {
      nextCode = String(((Number(nextCode) + 137) % 900000) + 100000);
    }
    op.checkin_code = nextCode;
    return {
      data: { operation_id: op.id, checkin_code: op.checkin_code },
      message: "Check-in code regenerated.",
    };
  }
  return apiRequest(`/api/operations/${operationId}/checkin-code/regenerate`, { method: "POST" });
}

// =========================================================================
// Phase 5A — Dashboard, Reports, CSV Exports & Activity Logs
// =========================================================================

function escapeCsvCell(value) {
  const str = value === null || value === undefined ? "" : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildCsvText(headers, rows) {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  return `\uFEFF${lines.join("\r\n")}`;
}

function triggerBlobDownload(blob, filename) {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

function extractFilenameFromDisposition(disposition, fallback) {
  if (!disposition) return fallback;
  const utf8Match = /filename\*=UTF-8''([^;\n]+)/i.exec(disposition);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].replace(/["']/g, ""));
    } catch {
      return fallback;
    }
  }
  const simpleMatch = /filename="?([^";\n]+)"?/i.exec(disposition);
  return simpleMatch?.[1] || fallback;
}

async function fetchCsvTextFromApi(path, fallbackFilename) {
  const apiUrl = getApiBaseUrl();
  const headers = { Accept: "text/csv, application/json" };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${apiUrl}${path}`, {
      method: "GET",
      headers,
      cache: "no-store",
    });
  } catch (error) {
    throw new ApiError(
      error instanceof Error ? `Unable to reach the API: ${error.message}` : "Unable to reach the API.",
      { status: 0 },
    );
  }

  if (!response.ok) {
    if (response.status === 401) {
      redirectToSignInOnUnauthorized();
    }
    let message = `Export failed with HTTP ${response.status}.`;
    try {
      const payload = await response.json();
      if (payload?.message) message = payload.message;
    } catch {
      // Non-JSON error body
    }
    throw new ApiError(message, { status: response.status });
  }

  const filename = extractFilenameFromDisposition(
    response.headers.get("content-disposition"),
    fallbackFilename,
  );
  const blob = await response.blob();
  return { blob, filename };
}

function parseCsvRows(csvText) {
  const clean = String(csvText || "").replace(/^\uFEFF/, "");
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\r") {
      if (clean[i + 1] === "\n") i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (ch === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  if (rows.length < 2) return [];
  const headerKeys = rows[0].map((h) => h.trim());
  return rows
    .slice(1)
    .filter((r) => r.some((val) => String(val || "").trim() !== ""))
    .map((values, idx) => {
      const record = { id: idx + 1 };
      headerKeys.forEach((key, colIdx) => {
        record[key] = values[colIdx] ?? "";
      });
      return record;
    });
}

function appendMockActivityLog(action, module, details) {
  const actor = getMockCurrentUser();
  const nextId = mockActivityLogs.reduce((max, item) => Math.max(max, item.id), 0) + 1;
  mockActivityLogs = [
    {
      id: nextId,
      user_id: actor?.id || 1,
      user_name: actor?.name || "Ramon Cruz",
      action,
      module,
      details,
      ip_address: "192.0.2.10",
      created_at: new Date().toISOString(),
    },
    ...mockActivityLogs,
  ];
}

export async function getDashboard() {
  if (isMockMode()) {
    const hydratedOps = mockOperations.map(hydrateMockOperation);
    const activeOps = hydratedOps.filter(
      (op) => op.display_status === "scheduled" || op.display_status === "ongoing",
    );
    const pendingVolunteers = mockVolunteers.filter((v) => v.status === "pending");
    const approvedVolunteers = mockVolunteers.filter((v) => v.status === "approved");
    const confirmedAttendance = mockAttendance.filter((row) => row.status === "confirmed").length;

    const latestPublishedAlert = [...mockCommunityItems]
      .filter((item) => item.type === "emergency_alert" && item.status === "published")
      .sort((a, b) => new Date(b.published_at || b.updated_at).getTime() - new Date(a.published_at || a.updated_at).getTime())[0] || null;

    return {
      data: {
        ...mockDashboardSeed,
        active_volunteers: approvedVolunteers.length,
        active_operations: activeOps.length,
        pending_approvals: pendingVolunteers.length,
        confirmed_attendance: confirmedAttendance,
        operation_readiness: activeOps.slice(0, 5).map((op) => ({
          id: op.id,
          title: op.title,
          signed_up_count: op.signed_up_count,
          volunteer_slots: op.volunteer_slots,
        })),
        approval_queue: pendingVolunteers.slice(0, 5).map((v) => ({
          id: v.id,
          name: v.name,
          created_at: v.created_at,
          skills: v.skills || [],
        })),
        operations_status: activeOps.slice(0, 5).map((op) => ({
          id: op.id,
          title: op.title,
          starts_at: op.starts_at,
          status: op.status,
          display_status: op.display_status,
        })),
        latest_alert: latestPublishedAlert
          ? {
              id: latestPublishedAlert.id,
              title: latestPublishedAlert.title,
              body: latestPublishedAlert.body,
              published_at: latestPublishedAlert.published_at || latestPublishedAlert.updated_at,
            }
          : null,
      },
      message: "OK",
    };
  }
  return apiRequest("/api/admin/dashboard");
}

export async function getOperationPerformance() {
  if (isMockMode()) {
    const hydratedOps = mockOperations.map(hydrateMockOperation);
    if (!hydratedOps.length) {
      return { data: mockReportsSeed.map((row) => ({ ...row })), message: "OK" };
    }
    const rows = hydratedOps.map((op) => {
      const signedUp = op.signed_up_count;
      const capacity = op.volunteer_slots;
      const fillRate = capacity > 0 ? Math.round((signedUp / capacity) * 1000) / 10 : 0;
      return {
        id: op.id,
        title: op.title,
        status: op.status,
        display_status: op.display_status,
        signed_up: signedUp,
        capacity,
        fill_rate: fillRate,
      };
    });
    return { data: rows, message: "OK" };
  }
  return apiRequest("/api/admin/reports/operations");
}

export async function getPrintableRoster() {
  if (isMockMode()) {
    const approved = mockVolunteers.filter((v) => v.status === "approved");
    return {
      data: approved.map((v) => ({
        id: v.id,
        name: v.name,
        email: v.email,
        contact_number: v.contact_number,
        address_area: v.address_area,
        availability: v.availability,
        skills: (v.skills || []).map((s) => s.name).join("; "),
        training: v.training || "",
      })),
      message: "OK",
    };
  }

  const { blob } = await fetchCsvTextFromApi("/api/admin/reports/roster.csv", "volunteer-roster.csv");
  const csvText = await blob.text();
  return {
    data: parseCsvRows(csvText),
    message: "OK",
  };
}

export async function downloadRosterCsv() {
  if (isMockMode()) {
    const approved = mockVolunteers.filter((v) => v.status === "approved");
    const csv = buildCsvText(
      ["name", "email", "contact_number", "address_area", "availability", "skills", "training"],
      approved.map((v) => [
        v.name,
        v.email,
        v.contact_number,
        v.address_area,
        v.availability,
        (v.skills || []).map((s) => s.name).join("; "),
        v.training || "",
      ]),
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    triggerBlobDownload(blob, "volunteer-roster.csv");
    appendMockActivityLog("report_exported", "Reports", "Exported volunteer roster CSV.");
    return { filename: "volunteer-roster.csv" };
  }

  const { blob, filename } = await fetchCsvTextFromApi("/api/admin/reports/roster.csv", "volunteer-roster.csv");
  triggerBlobDownload(blob, filename);
  return { filename };
}

export async function downloadOperationsCsv() {
  if (isMockMode()) {
    const hydratedOps = mockOperations.map(hydrateMockOperation);
    const csv = buildCsvText(
      ["title", "location", "starts_at", "status", "slots", "signed_up", "confirmed_attendance", "fill_rate"],
      hydratedOps.map((op) => {
        const confirmed = mockAttendance.filter(
          (row) => String(row.operation_id) === String(op.id) && row.status === "confirmed",
        ).length;
        const rate = op.volunteer_slots > 0 ? Math.round((op.signed_up_count / op.volunteer_slots) * 1000) / 10 : 0;
        return [
          op.title,
          op.location,
          op.starts_at,
          op.display_status,
          op.volunteer_slots,
          op.signed_up_count,
          confirmed,
          `${rate}%`,
        ];
      }),
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    triggerBlobDownload(blob, "operations-report.csv");
    appendMockActivityLog("report_exported", "Reports", "Exported operations report CSV.");
    return { filename: "operations-report.csv" };
  }

  const { blob, filename } = await fetchCsvTextFromApi("/api/admin/reports/operations.csv", "operations-report.csv");
  triggerBlobDownload(blob, filename);
  return { filename };
}

function filterMockActivityLogs(params = {}) {
  const { module, search, date_from: dateFrom, date_to: dateTo, year } = params;
  let rows = [...mockActivityLogs];

  if (module && String(module).trim() !== "") {
    const target = String(module).trim().toLowerCase();
    rows = rows.filter((row) => String(row.module || "").toLowerCase() === target);
  }
  if (search && String(search).trim() !== "") {
    const q = String(search).trim().toLowerCase();
    rows = rows.filter(
      (row) =>
        String(row.action || "").toLowerCase().includes(q) ||
        String(row.details || "").toLowerCase().includes(q) ||
        String(row.user_name || "").toLowerCase().includes(q),
    );
  }
  if (dateFrom) {
    const startMs = new Date(`${dateFrom}T00:00:00+08:00`).getTime();
    if (!Number.isNaN(startMs)) {
      rows = rows.filter((row) => new Date(row.created_at).getTime() >= startMs);
    }
  }
  if (dateTo) {
    const endMs = new Date(`${dateTo}T23:59:59.999+08:00`).getTime();
    if (!Number.isNaN(endMs)) {
      rows = rows.filter((row) => new Date(row.created_at).getTime() <= endMs);
    }
  }
  if (year) {
    const targetYear = Number(year);
    if (!Number.isNaN(targetYear)) {
      rows = rows.filter((row) => new Date(row.created_at).getFullYear() === targetYear);
    }
  }

  rows.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime() || b.id - a.id);
  return rows;
}

export async function getActivityLogs(params = {}, { signal } = {}) {
  if (isMockMode()) {
    if (params.date_from && params.date_to && params.date_to < params.date_from) {
      throw new ApiError("The end date must be on or after the start date.", {
        status: 422,
        errors: { date_to: ["The date to must be a date after or equal to date from."] },
      });
    }
    const filtered = filterMockActivityLogs(params);
    const perPage = 20;
    const total = filtered.length;
    const lastPage = Math.max(1, Math.ceil(total / perPage));
    const safePage = Math.min(lastPage, Math.max(1, Number(params.page) || 1));
    const start = (safePage - 1) * perPage;
    return {
      data: filtered.slice(start, start + perPage),
      meta: { page: safePage, per_page: perPage, total, last_page: lastPage },
      message: "OK",
    };
  }
  return apiRequest(`/api/admin/activity-logs${buildQuery(params)}`, { signal });
}

export async function downloadActivityLogsCsv(params = {}) {
  const filterParams = {
    module: params.module,
    search: params.search,
    date_from: params.date_from,
    date_to: params.date_to,
    year: params.year,
  };
  if (isMockMode()) {
    const filtered = filterMockActivityLogs(filterParams);
    const csv = buildCsvText(
      ["created_at", "user_name", "action", "module", "details", "ip_address"],
      filtered.map((row) => [
        row.created_at,
        row.user_name,
        row.action,
        row.module,
        row.details || "",
        row.ip_address || "",
      ]),
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    triggerBlobDownload(blob, "activity-logs.csv");
    appendMockActivityLog("report_exported", "Reports", "Exported activity logs CSV.");
    return { filename: "activity-logs.csv" };
  }

  const { blob, filename } = await fetchCsvTextFromApi(
    `/api/admin/activity-logs.csv${buildQuery(filterParams)}`,
    "activity-logs.csv",
  );
  triggerBlobDownload(blob, filename);
  return { filename };
}

// =========================================================================
// Phase 5B — Community Items, Evacuation Centers, Emergency Contacts & Tips
// =========================================================================

export async function getCommunityItems(params = {}) {
  if (isMockMode()) {
    const { type, status, page = 1 } = params;
    let list = [...mockCommunityItems];
    if (type) list = list.filter((item) => item.type === type);
    if (status) list = list.filter((item) => item.status === status);
    list.sort((a, b) => new Date(b.updated_at || b.created_at).getTime() - new Date(a.updated_at || a.created_at).getTime());

    const perPage = 10;
    const total = list.length;
    const lastPage = Math.max(1, Math.ceil(total / perPage));
    const safePage = Math.min(lastPage, Math.max(1, Number(page) || 1));
    const start = (safePage - 1) * perPage;

    return {
      data: list.slice(start, start + perPage),
      meta: { page: safePage, per_page: perPage, total, last_page: lastPage },
      message: "OK",
    };
  }
  return apiRequest(`/api/admin/community-items${buildQuery(params)}`);
}

export async function createCommunityItem({ type, title, body }) {
  if (isMockMode()) {
    const errors = {};
    if (!["announcement", "advisory", "emergency_alert"].includes(type)) {
      errors.type = ["Select a valid community item type."];
    }
    const cleanTitle = String(title || "").trim();
    const cleanBody = String(body || "").trim();
    if (!cleanTitle) errors.title = ["The title field is required."];
    else if (cleanTitle.length > 150) errors.title = ["The title must not exceed 150 characters."];
    if (!cleanBody) errors.body = ["The message body is required."];
    if (Object.keys(errors).length) {
      throw new ApiError("The given data was invalid.", { status: 422, errors });
    }

    const actor = getMockCurrentUser();
    const now = new Date().toISOString();
    const nextId = mockCommunityItems.reduce((max, item) => Math.max(max, item.id), 0) + 1;
    const created = {
      id: nextId,
      type,
      title: cleanTitle,
      body: cleanBody,
      status: "draft",
      published_by: null,
      published_by_name: actor?.name || "Ramon Cruz",
      published_at: null,
      created_at: now,
      updated_at: now,
    };
    mockCommunityItems = [created, ...mockCommunityItems];
    appendMockActivityLog("community_created", "Community", `Created draft ${type}: ${cleanTitle}.`);
    return { data: { ...created }, message: "Community item saved as draft." };
  }
  return apiRequest("/api/admin/community-items", {
    method: "POST",
    body: {
      type,
      title: String(title || "").trim(),
      body: String(body || "").trim(),
    },
  });
}

export async function updateCommunityItem(id, { type, title, body }) {
  if (isMockMode()) {
    const item = mockCommunityItems.find((row) => String(row.id) === String(id));
    if (!item) throw new ApiError("Not found.", { status: 404 });
    if (item.status === "archived") {
      throw new ApiError("Archived community items cannot be edited.", { status: 409 });
    }
    const errors = {};
    if (type !== undefined && !["announcement", "advisory", "emergency_alert"].includes(type)) {
      errors.type = ["Select a valid community item type."];
    }
    if (title !== undefined) {
      const cleanTitle = String(title || "").trim();
      if (!cleanTitle) errors.title = ["The title field is required."];
      else if (cleanTitle.length > 150) errors.title = ["The title must not exceed 150 characters."];
    }
    if (body !== undefined && !String(body || "").trim()) {
      errors.body = ["The message body is required."];
    }
    if (Object.keys(errors).length) {
      throw new ApiError("The given data was invalid.", { status: 422, errors });
    }
    if (type !== undefined) item.type = type;
    if (title !== undefined) item.title = String(title).trim();
    if (body !== undefined) item.body = String(body).trim();
    item.updated_at = new Date().toISOString();
    appendMockActivityLog("content_updated", "Community", `Updated community item: ${item.title}.`);
    return { data: { ...item }, message: "Community item updated." };
  }
  return apiRequest(`/api/admin/community-items/${id}`, {
    method: "PUT",
    body: {
      ...(type !== undefined ? { type } : {}),
      ...(title !== undefined ? { title: String(title).trim() } : {}),
      ...(body !== undefined ? { body: String(body).trim() } : {}),
    },
  });
}

export async function publishCommunityItem(id) {
  if (isMockMode()) {
    const item = mockCommunityItems.find((row) => String(row.id) === String(id));
    if (!item) throw new ApiError("Not found.", { status: 404 });
    const actor = getMockCurrentUser();
    const now = new Date().toISOString();
    item.status = "published";
    item.published_by = actor?.id || 1;
    item.published_by_name = actor?.name || "Ramon Cruz";
    item.published_at = now;
    item.updated_at = now;
    appendMockActivityLog("community_published", "Community", `Published ${item.type}: ${item.title}.`);
    return { data: { ...item }, message: "Community item published." };
  }
  return apiRequest(`/api/admin/community-items/${id}/publish`, { method: "POST" });
}

export async function archiveCommunityItem(id) {
  if (isMockMode()) {
    const item = mockCommunityItems.find((row) => String(row.id) === String(id));
    if (!item) throw new ApiError("Not found.", { status: 404 });
    item.status = "archived";
    item.updated_at = new Date().toISOString();
    appendMockActivityLog("community_archived", "Community", `Archived community item: ${item.title}.`);
    return { data: { ...item }, message: "Community item archived." };
  }
  return apiRequest(`/api/admin/community-items/${id}/archive`, { method: "POST" });
}

// Evacuation Centers CRUD
export async function getEvacuationCenters() {
  if (isMockMode()) {
    return { data: mockEvacuationCenters.map((row) => ({ ...row })), message: "OK" };
  }
  return apiRequest("/api/admin/evacuation-centers");
}

export async function createEvacuationCenter({
  name,
  address,
  status = "open",
  capacity_summary = "",
  phone_number = "",
  notes = "",
}) {
  const cleanName = String(name || "").trim();
  const cleanAddress = String(address || "").trim();
  const cleanStatus = ["open", "standby", "full", "closed"].includes(status) ? status : "open";
  const cleanCapacity = String(capacity_summary || "").trim() || null;
  const cleanPhone = String(phone_number || "").trim() || null;
  const cleanNotes = String(notes || "").trim() || null;

  if (isMockMode()) {
    const errors = {};
    if (!cleanName) errors.name = ["Center name is required."];
    if (!cleanAddress) errors.address = ["Address is required."];
    if (Object.keys(errors).length) {
      throw new ApiError("The given data was invalid.", { status: 422, errors });
    }
    const nextId = mockEvacuationCenters.reduce((max, item) => Math.max(max, item.id), 0) + 1;
    const created = {
      id: nextId,
      name: cleanName,
      address: cleanAddress,
      status: cleanStatus,
      capacity_summary: cleanCapacity,
      phone_number: cleanPhone,
      notes: cleanNotes,
      updated_at: new Date().toISOString(),
    };
    mockEvacuationCenters = [created, ...mockEvacuationCenters];
    appendMockActivityLog("community_created", "Community", `Added evacuation center: ${cleanName}.`);
    return { data: { ...created }, message: "Evacuation center added." };
  }
  return apiRequest("/api/admin/evacuation-centers", {
    method: "POST",
    body: {
      name: cleanName,
      address: cleanAddress,
      status: cleanStatus,
      capacity_summary: cleanCapacity,
      phone_number: cleanPhone,
      notes: cleanNotes,
    },
  });
}

export async function updateEvacuationCenter(
  id,
  { name, address, status = "open", capacity_summary = "", phone_number = "", notes = "" },
) {
  const cleanName = String(name || "").trim();
  const cleanAddress = String(address || "").trim();
  const cleanStatus = ["open", "standby", "full", "closed"].includes(status) ? status : "open";
  const cleanCapacity = String(capacity_summary || "").trim() || null;
  const cleanPhone = String(phone_number || "").trim() || null;
  const cleanNotes = String(notes || "").trim() || null;

  if (isMockMode()) {
    const item = mockEvacuationCenters.find((row) => String(row.id) === String(id));
    if (!item) throw new ApiError("Not found.", { status: 404 });
    const errors = {};
    if (!cleanName) errors.name = ["Center name is required."];
    if (!cleanAddress) errors.address = ["Address is required."];
    if (Object.keys(errors).length) {
      throw new ApiError("The given data was invalid.", { status: 422, errors });
    }
    item.name = cleanName;
    item.address = cleanAddress;
    item.status = cleanStatus;
    item.capacity_summary = cleanCapacity;
    item.phone_number = cleanPhone;
    item.notes = cleanNotes;
    item.updated_at = new Date().toISOString();
    appendMockActivityLog("content_updated", "Community", `Updated evacuation center: ${cleanName}.`);
    return { data: { ...item }, message: "Evacuation center updated." };
  }
  return apiRequest(`/api/admin/evacuation-centers/${id}`, {
    method: "PUT",
    body: {
      name: cleanName,
      address: cleanAddress,
      status: cleanStatus,
      capacity_summary: cleanCapacity,
      phone_number: cleanPhone,
      notes: cleanNotes,
    },
  });
}

export async function deleteEvacuationCenter(id) {
  if (isMockMode()) {
    const idx = mockEvacuationCenters.findIndex((row) => String(row.id) === String(id));
    if (idx === -1) throw new ApiError("Not found.", { status: 404 });
    const [removed] = mockEvacuationCenters.splice(idx, 1);
    appendMockActivityLog("content_deleted", "Community", `Deleted evacuation center: ${removed.name}.`);
    return { data: { id: removed.id }, message: "Evacuation center deleted." };
  }
  return apiRequest(`/api/admin/evacuation-centers/${id}`, { method: "DELETE" });
}

// Emergency Contacts CRUD
export async function getEmergencyContacts() {
  if (isMockMode()) {
    return { data: mockEmergencyContacts.map((row) => ({ ...row })), message: "OK" };
  }
  return apiRequest("/api/admin/emergency-contacts");
}

export async function createEmergencyContact({
  name,
  phone_number,
  category = "",
  hours = "",
  is_primary = false,
}) {
  const cleanName = String(name || "").trim();
  const cleanPhone = String(phone_number || "").trim();
  const cleanCategory = String(category || "").trim() || null;
  const cleanHours = String(hours || "").trim() || null;
  const primaryFlag = Boolean(is_primary);

  if (isMockMode()) {
    const errors = {};
    if (!cleanName) errors.name = ["Contact name is required."];
    if (!cleanPhone) errors.phone_number = ["Phone number is required."];
    if (Object.keys(errors).length) {
      throw new ApiError("The given data was invalid.", { status: 422, errors });
    }
    const nextId = mockEmergencyContacts.reduce((max, item) => Math.max(max, item.id), 0) + 1;
    const created = {
      id: nextId,
      name: cleanName,
      phone_number: cleanPhone,
      category: cleanCategory,
      hours: cleanHours,
      is_primary: primaryFlag,
      updated_at: new Date().toISOString(),
    };
    mockEmergencyContacts = [created, ...mockEmergencyContacts];
    appendMockActivityLog("community_created", "Community", `Added emergency contact: ${cleanName}.`);
    return { data: { ...created }, message: "Emergency contact added." };
  }
  return apiRequest("/api/admin/emergency-contacts", {
    method: "POST",
    body: {
      name: cleanName,
      phone_number: cleanPhone,
      category: cleanCategory,
      hours: cleanHours,
      is_primary: primaryFlag,
    },
  });
}

export async function updateEmergencyContact(
  id,
  { name, phone_number, category = "", hours = "", is_primary = false },
) {
  const cleanName = String(name || "").trim();
  const cleanPhone = String(phone_number || "").trim();
  const cleanCategory = String(category || "").trim() || null;
  const cleanHours = String(hours || "").trim() || null;
  const primaryFlag = Boolean(is_primary);

  if (isMockMode()) {
    const item = mockEmergencyContacts.find((row) => String(row.id) === String(id));
    if (!item) throw new ApiError("Not found.", { status: 404 });
    const errors = {};
    if (!cleanName) errors.name = ["Contact name is required."];
    if (!cleanPhone) errors.phone_number = ["Phone number is required."];
    if (Object.keys(errors).length) {
      throw new ApiError("The given data was invalid.", { status: 422, errors });
    }
    item.name = cleanName;
    item.phone_number = cleanPhone;
    item.category = cleanCategory;
    item.hours = cleanHours;
    item.is_primary = primaryFlag;
    item.updated_at = new Date().toISOString();
    appendMockActivityLog("content_updated", "Community", `Updated emergency contact: ${cleanName}.`);
    return { data: { ...item }, message: "Emergency contact updated." };
  }
  return apiRequest(`/api/admin/emergency-contacts/${id}`, {
    method: "PUT",
    body: {
      name: cleanName,
      phone_number: cleanPhone,
      category: cleanCategory,
      hours: cleanHours,
      is_primary: primaryFlag,
    },
  });
}

export async function deleteEmergencyContact(id) {
  if (isMockMode()) {
    const idx = mockEmergencyContacts.findIndex((row) => String(row.id) === String(id));
    if (idx === -1) throw new ApiError("Not found.", { status: 404 });
    const [removed] = mockEmergencyContacts.splice(idx, 1);
    appendMockActivityLog("content_deleted", "Community", `Deleted emergency contact: ${removed.name}.`);
    return { data: { id: removed.id }, message: "Emergency contact deleted." };
  }
  return apiRequest(`/api/admin/emergency-contacts/${id}`, { method: "DELETE" });
}

// Preparedness Tips CRUD
export async function getPreparednessTips() {
  if (isMockMode()) {
    return { data: mockPreparednessTips.map((row) => ({ ...row })), message: "OK" };
  }
  return apiRequest("/api/admin/preparedness-tips");
}

function normalizeChecklist(checklist) {
  const rawList = Array.isArray(checklist)
    ? checklist
    : String(checklist || "")
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);
  const cleaned = rawList.map((line) => String(line || "").trim()).filter(Boolean).slice(0, 20);
  return cleaned.length > 0 ? cleaned : null;
}

export async function createPreparednessTip({
  title,
  body,
  keywords = "",
  badge = "",
  phase = "",
  hazard = "",
  checklist = [],
  source = "",
}) {
  const cleanTitle = String(title || "").trim();
  const cleanBody = String(body || "").trim();
  const cleanKeywords = String(keywords || "").trim();
  const cleanBadge = String(badge || "").trim() || null;
  const cleanPhase = ["before", "during", "after"].includes(phase) ? phase : null;
  const cleanHazard = String(hazard || "").trim() || null;
  const cleanChecklist = normalizeChecklist(checklist);
  const cleanSource = String(source || "").trim();

  if (isMockMode()) {
    const errors = {};
    if (!cleanTitle) errors.title = ["Tip title is required."];
    if (!cleanBody) errors.body = ["Tip body is required."];
    if (cleanKeywords.length > 500) errors.keywords = ["Keywords must not exceed 500 characters."];
    if (Object.keys(errors).length) {
      throw new ApiError("The given data was invalid.", { status: 422, errors });
    }
    const nextId = mockPreparednessTips.reduce((max, item) => Math.max(max, item.id), 0) + 1;
    const created = {
      id: nextId,
      title: cleanTitle,
      body: cleanBody,
      keywords: cleanKeywords || null,
      badge: cleanBadge,
      phase: cleanPhase,
      hazard: cleanHazard,
      checklist: cleanChecklist || [],
      source: cleanSource || null,
      updated_at: new Date().toISOString(),
    };
    mockPreparednessTips = [created, ...mockPreparednessTips];
    appendMockActivityLog("community_created", "Community", `Added preparedness tip: ${cleanTitle}.`);
    return { data: { ...created }, message: "Preparedness tip added." };
  }
  return apiRequest("/api/admin/preparedness-tips", {
    method: "POST",
    body: {
      title: cleanTitle,
      body: cleanBody,
      keywords: cleanKeywords || null,
      badge: cleanBadge,
      phase: cleanPhase,
      hazard: cleanHazard,
      checklist: cleanChecklist,
      source: cleanSource || null,
    },
  });
}

export async function updatePreparednessTip(
  id,
  { title, body, keywords = "", badge = "", phase = "", hazard = "", checklist = [], source = "" },
) {
  const cleanTitle = String(title || "").trim();
  const cleanBody = String(body || "").trim();
  const cleanKeywords = String(keywords || "").trim();
  const cleanBadge = String(badge || "").trim() || null;
  const cleanPhase = ["before", "during", "after"].includes(phase) ? phase : null;
  const cleanHazard = String(hazard || "").trim() || null;
  const cleanChecklist = normalizeChecklist(checklist);
  const cleanSource = String(source || "").trim();

  if (isMockMode()) {
    const item = mockPreparednessTips.find((row) => String(row.id) === String(id));
    if (!item) throw new ApiError("Not found.", { status: 404 });
    const errors = {};
    if (!cleanTitle) errors.title = ["Tip title is required."];
    if (!cleanBody) errors.body = ["Tip body is required."];
    if (cleanKeywords.length > 500) errors.keywords = ["Keywords must not exceed 500 characters."];
    if (Object.keys(errors).length) {
      throw new ApiError("The given data was invalid.", { status: 422, errors });
    }
    item.title = cleanTitle;
    item.body = cleanBody;
    item.keywords = cleanKeywords || null;
    item.badge = cleanBadge;
    item.phase = cleanPhase;
    item.hazard = cleanHazard;
    item.checklist = cleanChecklist || [];
    item.source = cleanSource || null;
    item.updated_at = new Date().toISOString();
    appendMockActivityLog("content_updated", "Community", `Updated preparedness tip: ${cleanTitle}.`);
    return { data: { ...item }, message: "Preparedness tip updated." };
  }
  return apiRequest(`/api/admin/preparedness-tips/${id}`, {
    method: "PUT",
    body: {
      title: cleanTitle,
      body: cleanBody,
      keywords: cleanKeywords || null,
      badge: cleanBadge,
      phase: cleanPhase,
      hazard: cleanHazard,
      checklist: cleanChecklist,
      source: cleanSource || null,
    },
  });
}

export async function deletePreparednessTip(id) {
  if (isMockMode()) {
    const idx = mockPreparednessTips.findIndex((row) => String(row.id) === String(id));
    if (idx === -1) throw new ApiError("Not found.", { status: 404 });
    const [removed] = mockPreparednessTips.splice(idx, 1);
    appendMockActivityLog("content_deleted", "Community", `Deleted preparedness tip: ${removed.title}.`);
    return { data: { id: removed.id }, message: "Preparedness tip deleted." };
  }
  return apiRequest(`/api/admin/preparedness-tips/${id}`, { method: "DELETE" });
}

// App Help Entries CRUD (E-Sagip Guide Knowledge Base)
export async function getAppHelpEntries() {
  if (isMockMode()) {
    return { data: mockAppHelpEntries.map((row) => ({ ...row })), message: "OK" };
  }
  return apiRequest("/api/admin/app-help-entries");
}

export async function createAppHelpEntry({ title, body, keywords = "" }) {
  const cleanTitle = String(title || "").trim();
  const cleanBody = String(body || "").trim();
  const cleanKeywords = String(keywords || "").trim();

  if (isMockMode()) {
    const errors = {};
    if (!cleanTitle) errors.title = ["Title is required."];
    if (!cleanBody) errors.body = ["Help instructions are required."];
    if (cleanKeywords.length > 500) errors.keywords = ["Keywords must not exceed 500 characters."];
    if (Object.keys(errors).length) {
      throw new ApiError("The given data was invalid.", { status: 422, errors });
    }
    const nextId = mockAppHelpEntries.reduce((max, item) => Math.max(max, item.id), 0) + 1;
    const created = {
      id: nextId,
      title: cleanTitle,
      body: cleanBody,
      keywords: cleanKeywords || null,
      updated_at: new Date().toISOString(),
    };
    mockAppHelpEntries = [created, ...mockAppHelpEntries];
    appendMockActivityLog("community_created", "Community", `Added app help entry: ${cleanTitle}.`);
    return { data: { ...created }, message: "App help entry added." };
  }
  return apiRequest("/api/admin/app-help-entries", {
    method: "POST",
    body: {
      title: cleanTitle,
      body: cleanBody,
      keywords: cleanKeywords || null,
    },
  });
}

export async function updateAppHelpEntry(id, { title, body, keywords = "" }) {
  const cleanTitle = String(title || "").trim();
  const cleanBody = String(body || "").trim();
  const cleanKeywords = String(keywords || "").trim();

  if (isMockMode()) {
    const item = mockAppHelpEntries.find((row) => String(row.id) === String(id));
    if (!item) throw new ApiError("Not found.", { status: 404 });
    const errors = {};
    if (!cleanTitle) errors.title = ["Title is required."];
    if (!cleanBody) errors.body = ["Help instructions are required."];
    if (cleanKeywords.length > 500) errors.keywords = ["Keywords must not exceed 500 characters."];
    if (Object.keys(errors).length) {
      throw new ApiError("The given data was invalid.", { status: 422, errors });
    }
    item.title = cleanTitle;
    item.body = cleanBody;
    item.keywords = cleanKeywords || null;
    item.updated_at = new Date().toISOString();
    appendMockActivityLog("content_updated", "Community", `Updated app help entry: ${cleanTitle}.`);
    return { data: { ...item }, message: "App help entry updated." };
  }
  return apiRequest(`/api/admin/app-help-entries/${id}`, {
    method: "PUT",
    body: {
      title: cleanTitle,
      body: cleanBody,
      keywords: cleanKeywords || null,
    },
  });
}

export async function deleteAppHelpEntry(id) {
  if (isMockMode()) {
    const idx = mockAppHelpEntries.findIndex((row) => String(row.id) === String(id));
    if (idx === -1) throw new ApiError("Not found.", { status: 404 });
    const [removed] = mockAppHelpEntries.splice(idx, 1);
    appendMockActivityLog("content_deleted", "Community", `Deleted app help entry: ${removed.title}.`);
    return { data: { id: removed.id }, message: "App help entry deleted." };
  }
  return apiRequest(`/api/admin/app-help-entries/${id}`, { method: "DELETE" });
}

// Admin Forgot Password (6-digit OTP) & Email Verification OTP
export async function requestPasswordReset({ email }) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!cleanEmail) {
    throw new ApiError("Email address is required.", {
      status: 422,
      errors: { email: ["Email address is required."] },
    });
  }
  if (isMockMode()) {
    return {
      data: { email: cleanEmail },
      message: `A 6-digit password reset OTP has been sent to ${cleanEmail}. (Mock code: 123456)`,
    };
  }
  return apiRequest("/api/forgot-password", {
    method: "POST",
    body: { email: cleanEmail },
    auth: false,
  });
}

export async function resetPasswordWithOtp({ email, otp, password, password_confirmation }) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanOtp = String(otp || "").trim();
  if (isMockMode()) {
    const errors = {};
    if (!cleanEmail) errors.email = ["Email address is required."];
    if (!/^\d{6}$/.test(cleanOtp)) errors.otp = ["Enter a valid 6-digit OTP code."];
    const pwErr = validatePassword(password);
    if (pwErr) errors.password = [pwErr];
    if (password !== password_confirmation) {
      errors.password_confirmation = ["Password confirmation does not match."];
    }
    if (Object.keys(errors).length) {
      throw new ApiError("The given data was invalid.", { status: 422, errors });
    }
    return { data: null, message: "Password reset successfully. You can now sign in." };
  }
  return apiRequest("/api/reset-password", {
    method: "POST",
    body: {
      email: cleanEmail,
      otp: cleanOtp,
      code: cleanOtp,
      password,
      password_confirmation,
    },
    auth: false,
  });
}

export async function sendAdminEmailVerificationOtp() {
  if (isMockMode()) {
    const user = getSession()?.user;
    return {
      data: null,
      message: `Verification 6-digit OTP sent to ${user?.email || "your Gmail"}. (Mock code: 654321)`,
    };
  }
  return apiRequest("/api/me/email-verification/send", { method: "POST" });
}

export async function verifyAdminEmailOtp({ otp }) {
  const cleanOtp = String(otp || "").trim();
  if (isMockMode()) {
    if (!/^\d{6}$/.test(cleanOtp)) {
      throw new ApiError("Enter a valid 6-digit OTP code.", {
        status: 422,
        errors: { otp: ["Enter a valid 6-digit OTP code."] },
      });
    }
    const session = getSession();
    const verifiedAt = new Date().toISOString();
    if (session?.user) {
      updateSessionUser({ ...session.user, email_verified_at: verifiedAt });
    }
    appendMockActivityLog("email_verified", "Auth", "Administrator email verified via 6-digit OTP.");
    return { data: { email_verified_at: verifiedAt }, message: "Administrator email verified." };
  }
  const payload = await apiRequest("/api/me/email-verification/verify", {
    method: "POST",
    body: { otp: cleanOtp, code: cleanOtp },
  });
  const session = getSession();
  if (session?.user) {
    updateSessionUser({
      ...session.user,
      email_verified_at: payload?.data?.email_verified_at || new Date().toISOString(),
    });
  }
  return payload;
}

export async function linkAdminGoogleAccount({ id_token }) {
  const cleanToken = String(id_token || "").trim();
  if (!cleanToken) {
    throw new ApiError("Google ID token is required.", { status: 422 });
  }
  if (isMockMode()) {
    const session = getSession();
    const verifiedAt = new Date().toISOString();
    if (session?.user) {
      updateSessionUser({
        ...session.user,
        google_linked: true,
        email_verified_at: session.user.email_verified_at || verifiedAt,
      });
    }
    appendMockActivityLog("google_linked", "Auth", "Administrator email verified via Google account.");
    return {
      data: { google_linked: true, email_verified_at: verifiedAt },
      message: "Google account linked and email verified.",
    };
  }
  const payload = await apiRequest("/api/me/google/link", {
    method: "POST",
    body: { id_token: cleanToken },
  });
  const session = getSession();
  if (session?.user) {
    updateSessionUser({
      ...session.user,
      google_linked: true,
      email_verified_at: payload?.data?.email_verified_at || session.user.email_verified_at || new Date().toISOString(),
    });
  }
  return payload;
}

// Internal Admin / Coordinator Chat
let mockAdminChats = [
  {
    id: 1,
    channel: "general",
    sender_id: 1,
    sender_name: "Pedro Bangkal",
    sender_role: "Superadmin",
    recipient_id: null,
    recipient_name: null,
    message: "Team reminder: verify volunteer valid IDs before Saturday's Tawiran drainage clearing.",
    created_at: "2026-12-12T08:30:00+08:00",
  },
  {
    id: 2,
    channel: "general",
    sender_id: 2,
    sender_name: "Elena Santos",
    sender_role: "Admin",
    recipient_id: null,
    recipient_name: null,
    message: "Copy! Already posted evacuation center updates for Santolan Elementary School.",
    created_at: "2026-12-12T09:15:00+08:00",
  },
  {
    id: 3,
    channel: "announcement",
    sender_id: 1,
    sender_name: "Pedro Bangkal",
    sender_role: "Superadmin",
    recipient_id: null,
    recipient_name: null,
    message: "Mandatory BDRRMC coordinator briefing this Saturday at 8:00 AM.",
    created_at: "2026-12-16T08:00:00+08:00",
  },
];

export async function getAdminChatPeers() {
  if (isMockMode()) {
    const me = getSession()?.user;
    const peers = mockAdmins
      .filter((a) => a.is_active !== false && String(a.id) !== String(me?.id))
      .map((a) => ({
        id: a.id,
        name: a.name,
        email: a.email,
        role: a.role === "superadmin" ? "Superadmin" : "Admin",
      }));
    return { data: peers, message: "OK" };
  }
  return apiRequest("/api/admin/chats/peers");
}

export async function getAdminChats({ channel = "general", recipient_id = null, signal } = {}) {
  const filterLocal = () => {
    const meId = getSession()?.user?.id;
    const list = mockAdminChats.filter((item) => {
      if ((item.channel || "general") !== channel) return false;
      if (channel === "dm") {
        return (
          (String(item.sender_id) === String(meId) && String(item.recipient_id) === String(recipient_id)) ||
          (String(item.sender_id) === String(recipient_id) && String(item.recipient_id) === String(meId))
        );
      }
      return true;
    });
    return { data: list, message: "OK" };
  };

  if (isMockMode()) {
    return filterLocal();
  }
  try {
    const params = { channel };
    if (channel === "dm" && recipient_id) {
      params.recipient_id = recipient_id;
    }
    return await apiRequest(`/api/admin/chats${buildQuery(params)}`, { signal });
  } catch (err) {
    if (err?.status === 404 || err?.status === 501) {
      return { ...filterLocal(), source: "fallback" };
    }
    throw err;
  }
}

export async function postAdminChat({ message, channel = "general", recipient_id = null }) {
  const cleanMsg = String(message || "").trim();
  if (!cleanMsg) {
    throw new ApiError("Message cannot be empty.", {
      status: 422,
      errors: { message: ["Please enter a message before sending."] },
    });
  }
  if (channel === "dm" && !recipient_id) {
    throw new ApiError("Select an administrator to send a direct message.", {
      status: 422,
      errors: { recipient_id: ["Select an administrator to message."] },
    });
  }
  const createLocal = () => {
    const user = getSession()?.user;
    const peer = recipient_id ? mockAdmins.find((a) => String(a.id) === String(recipient_id)) : null;
    const item = {
      id: Date.now(),
      channel,
      sender_id: user?.id || 1,
      sender_name: user?.name || "Coordinator",
      sender_role: user?.role === "superadmin" ? "Superadmin" : "Admin",
      recipient_id: channel === "dm" ? Number(recipient_id) : null,
      recipient_name: channel === "dm" ? peer?.name || "Admin" : null,
      message: cleanMsg,
      created_at: new Date().toISOString(),
    };
    mockAdminChats = [...mockAdminChats, item];
    return { data: item, message: "Message sent to admin chat." };
  };

  if (isMockMode()) return createLocal();
  try {
    const body = { message: cleanMsg, channel };
    if (channel === "dm" && recipient_id) {
      body.recipient_id = Number(recipient_id);
    }
    return await apiRequest("/api/admin/chats", {
      method: "POST",
      body,
    });
  } catch (err) {
    if (err?.status === 404 || err?.status === 501) {
      return { ...createLocal(), source: "fallback" };
    }
    throw err;
  }
}

// Superadmin CMS Settings
let mockCmsSettings = [
  { key: "org_name", group: "branding", label: "Organization Name", value: "Barangay Santolan BDRRMC", value_type: "text", updated_at: "2026-12-16T08:00:00+08:00" },
  { key: "app_tagline", group: "branding", label: "Application Tagline", value: "Where Help Meets Hope", value_type: "text", updated_at: "2026-12-16T08:00:00+08:00" },
  { key: "org_address", group: "branding", label: "Office Address", value: "Barangay Santolan Hall, Pasig City", value_type: "text", updated_at: "2026-12-16T08:00:00+08:00" },
  { key: "org_hotline", group: "branding", label: "Primary Command Center Hotline", value: "(02) 8551 5409", value_type: "text", updated_at: "2026-12-16T08:00:00+08:00" },
  { key: "primary_color", group: "branding", label: "Primary Brand Color", value: "#246BFD", value_type: "color", updated_at: "2026-12-16T08:00:00+08:00" },
  { key: "admin_welcome_subject", group: "letters", label: "Admin Account Welcome Email Subject", value: "Your E-Sagip Administrator Account", value_type: "text", updated_at: "2026-12-16T08:00:00+08:00" },
  { key: "admin_welcome_body", group: "letters", label: "Admin Account Welcome Email Body", value: "Welcome to E-Sagip. Sign in to the Admin Portal using your assigned email and temporary password, then change your password on first login.", value_type: "textarea", updated_at: "2026-12-16T08:00:00+08:00" },
  { key: "volunteer_approved_message", group: "letters", label: "Volunteer Approval Message", value: "Your volunteer registration has been approved by Barangay Santolan BDRRMC. You may now join operations and access readiness training.", value_type: "textarea", updated_at: "2026-12-16T08:00:00+08:00" },
  { key: "volunteer_rejected_default", group: "letters", label: "Default Volunteer Rejection Note", value: "Please upload a clearer photo of your valid government/school ID and live selfie, then resubmit your application.", value_type: "textarea", updated_at: "2026-12-16T08:00:00+08:00" },
  { key: "certificate_title", group: "letters", label: "Service-Hour E-Certificate Title", value: "Service-Hour E-Certificate", value_type: "text", updated_at: "2026-12-16T08:00:00+08:00" },
  { key: "certificate_body_template", group: "letters", label: "Service-Hour E-Certificate Body Template", value: "This certifies that {name} ({code}) has rendered {hours} confirmed volunteer hours across {operations} operations.", value_type: "textarea", updated_at: "2026-12-16T08:00:00+08:00" },
  { key: "certificate_signatory_name", group: "letters", label: "Certificate Signatory Name", value: "Barangay Santolan BDRRMC Coordinator", value_type: "text", updated_at: "2026-12-16T08:00:00+08:00" },
  { key: "certificate_signatory_title", group: "letters", label: "Certificate Signatory Title", value: "Disaster Risk Reduction & Management Office", value_type: "text", updated_at: "2026-12-16T08:00:00+08:00" },
  { key: "privacy_notice_en", group: "legal", label: "RA 10173 Data Privacy Notice (English)", value: "Barangay Santolan BDRRMC collects your name, email, contact number, Santolan address, birthdate, skills, and valid ID solely to verify 18+ residency and coordinate disaster response under RA 10173.", value_type: "textarea", updated_at: "2026-12-16T08:00:00+08:00" },
  { key: "privacy_notice_fil", group: "legal", label: "RA 10173 Data Privacy Notice (Filipino)", value: "Kinokolekta ng Barangay Santolan BDRRMC ang iyong pangalan, email, numero, tirahan sa Santolan, kaarawan, kasanayan, at valid ID para lamang sa pagberipika ng 18+ na residente at koordinasyon ng pagtugon sa sakuna sa ilalim ng RA 10173.", value_type: "textarea", updated_at: "2026-12-16T08:00:00+08:00" },
  { key: "safety_reminder_default", group: "legal", label: "Default Operation Safety Reminder", value: "Wear closed shoes and protective gloves, stay with your assigned team lead, and prioritize personal safety at all times.", value_type: "textarea", updated_at: "2026-12-16T08:00:00+08:00" },
  { key: "guide_welcome_message", group: "legal", label: "E-Sagip Guide Welcome Message", value: "Ask me about Barangay Santolan preparedness tips, evacuation centers, emergency hotlines, or how to use E-Sagip. For active emergencies, call 911.", value_type: "textarea", updated_at: "2026-12-16T08:00:00+08:00" },
  { key: "min_volunteer_age", group: "rules", label: "Minimum Volunteer Age", value: "18", value_type: "integer", updated_at: "2026-12-16T08:00:00+08:00" },
  { key: "id_retention_days", group: "rules", label: "Valid ID Retention Days (RA 10173)", value: "30", value_type: "integer", updated_at: "2026-12-16T08:00:00+08:00" },
];

export async function getPublicAppConfig() {
  if (isMockMode()) {
    const grouped = { branding: {}, letters: {}, legal: {}, rules: {} };
    mockCmsSettings.forEach((item) => {
      grouped[item.group][item.key] = item.value_type === "integer" ? Number(item.value) : item.value;
    });
    return { data: grouped, message: "OK" };
  }
  return apiRequest("/api/app-config", { auth: false });
}

export async function getCmsSettings() {
  if (isMockMode()) {
    return { data: mockCmsSettings.map((item) => ({ ...item })), message: "OK" };
  }
  return apiRequest("/api/admin/cms");
}

export async function updateCmsSettings(settings) {
  const list = Array.isArray(settings) ? settings : [];
  if (!list.length) {
    throw new ApiError("Select at least one setting to update.", {
      status: 422,
      errors: { settings: ["At least one setting is required."] },
    });
  }
  if (isMockMode()) {
    const nowIso = new Date().toISOString();
    const map = new Map(list.map((s) => [s.key, s.value]));
    mockCmsSettings = mockCmsSettings.map((item) =>
      map.has(item.key)
        ? { ...item, value: map.get(item.key) === null ? null : String(map.get(item.key)).trim(), updated_at: nowIso }
        : item,
    );
    appendMockActivityLog("cms_updated", "System", `Updated CMS settings: ${list.map((s) => s.key).join(", ")}`);
    return { data: mockCmsSettings.map((item) => ({ ...item })), message: "CMS settings updated." };
  }
  return apiRequest("/api/admin/cms", {
    method: "PUT",
    body: { settings: list },
  });
}
