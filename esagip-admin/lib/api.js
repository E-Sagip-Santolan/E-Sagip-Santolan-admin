import mockAdminsSeed from "@/mock/admins.json";
import mockAttendanceSeed from "@/mock/attendance.json";
import mockHealth from "@/mock/health.json";
import mockOperationsSeed from "@/mock/operations.json";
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
import { ALL_PERMISSION_KEYS, validatePassword } from "@/lib/rbac";

let mockVolunteers = mockVolunteersSeed.map((item) => ({ ...item, skills: [...item.skills] }));
let mockAdmins = mockAdminsSeed.map((item) => ({ ...item, permissions: [...item.permissions] }));
let mockOperations = mockOperationsSeed.map((item) => ({ ...item, skills: [...(item.skills || [])] }));
let mockAttendance = mockAttendanceSeed.map((item) => ({ ...item }));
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

async function apiRequest(path, { method = "GET", body, auth = true } = {}) {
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

export async function getHealth() {
  if (isMockMode()) {
    return mockHealth;
  }
  return apiRequest("/api/health", { auth: false });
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

export async function getVolunteers(params = {}) {
  if (isMockMode()) {
    const {
      status,
      skill,
      availability,
      address_area: addressArea,
      search,
      page = 1,
      per_page: perPage = 10,
    } = params;

    let filtered = [...mockVolunteers];
    if (status) filtered = filtered.filter((v) => v.status === status);
    if (skill) filtered = filtered.filter((v) => v.skills.some((s) => String(s.id) === String(skill)));
    if (availability) filtered = filtered.filter((v) => v.availability === availability);
    if (addressArea) {
      const q = addressArea.toLowerCase();
      filtered = filtered.filter((v) => v.address_area.toLowerCase().includes(q));
    }
    if (search) {
      const q = search.toLowerCase();
      filtered = filtered.filter(
        (v) =>
          v.name.toLowerCase().includes(q) ||
          v.email.toLowerCase().includes(q) ||
          v.contact_number.toLowerCase().includes(q),
      );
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

  return apiRequest(`/api/volunteers${buildQuery(params)}`);
}

export async function getVolunteersSummary() {
  if (isMockMode()) {
    return {
      data: {
        total: mockVolunteers.length,
        pending: mockVolunteers.filter((v) => v.status === "pending").length,
        approved: mockVolunteers.filter((v) => v.status === "approved").length,
        rejected: mockVolunteers.filter((v) => v.status === "rejected").length,
      },
      message: "OK",
    };
  }
  return apiRequest("/api/volunteers/summary");
}

export const getVolunteerSummary = getVolunteersSummary;

export async function getVolunteerIdDocumentUrl(id) {
  if (isMockMode()) {
    return null;
  }

  const apiUrl = getApiBaseUrl();
  const headers = { Accept: "image/*, application/json" };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${apiUrl}/api/volunteers/${id}/id-document`, {
      method: "GET",
      headers,
      cache: "no-store",
    });
  } catch (error) {
    throw new ApiError(
      error instanceof Error ? `Unable to load ID document: ${error.message}` : "Unable to load ID document.",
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
    let message = `Unable to load ID document (HTTP ${response.status}).`;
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

export async function rejectVolunteer(id, reason = "") {
  if (isMockMode()) {
    const cleanReason = String(reason || "").trim();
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

  const cleanReason = String(reason || "").trim();
  const body = cleanReason ? { reason: cleanReason } : {};
  return apiRequest(`/api/volunteers/${id}/reject`, { method: "POST", body });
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

export async function createAdmin({ name, email, password, role = "admin", permissions = [] }) {
  if (isMockMode()) {
    const errors = {};
    if (!String(name || "").trim()) errors.name = ["The name field is required."];
    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!cleanEmail) errors.email = ["The email field is required."];
    else if (mockAdmins.some((a) => a.email.toLowerCase() === cleanEmail)) {
      errors.email = ["The email has already been taken."];
    }
    const pwErr = validatePassword(password);
    if (pwErr) errors.password = [pwErr];
    if (!["admin", "superadmin"].includes(role)) {
      errors.role = ["The selected role is invalid."];
    }
    if (Object.keys(errors).length) {
      throw new ApiError("The given data was invalid.", { status: 422, errors });
    }

    const nextId = mockAdmins.reduce((max, item) => Math.max(max, item.id), 0) + 1;
    const created = {
      id: nextId,
      name: String(name).trim(),
      email: cleanEmail,
      role,
      is_active: true,
      permissions: role === "superadmin" ? [...ALL_PERMISSION_KEYS] : [...permissions],
      created_at: new Date().toISOString(),
    };
    mockAdmins = [created, ...mockAdmins];
    return { data: { ...created }, message: "Admin created." };
  }

  return apiRequest("/api/admins", {
    method: "POST",
    body: {
      name,
      email,
      password,
      role,
      permissions: role === "superadmin" ? ALL_PERMISSION_KEYS : permissions,
    },
  });
}

export async function updateAdmin(id, updates) {
  if (isMockMode()) {
    const admin = mockAdmins.find((a) => String(a.id) === String(id));
    if (!admin) throw new ApiError("Not found.", { status: 404 });
    if (updates.name !== undefined) admin.name = String(updates.name).trim();
    if (updates.role !== undefined) admin.role = updates.role;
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

export async function getOperations(params = {}) {
  if (isMockMode()) {
    const { status, skill, search, page = 1, per_page: perPage = 10 } = params;
    let list = mockOperations.map(hydrateMockOperation);

    if (status) {
      list = list.filter((op) => op.display_status === status);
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

  return apiRequest(`/api/operations${buildQuery(params)}`);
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

  return apiRequest("/api/operations", {
    method: "POST",
    body: {
      title: String(title).trim(),
      description: String(description || "").trim() || null,
      location: String(location).trim(),
      starts_at,
      ends_at,
      volunteer_slots: Number(volunteer_slots),
      safety_reminder: String(safety_reminder).trim(),
      skills: (skills || []).map(Number),
    },
  });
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

export async function cancelOperation(id) {
  if (isMockMode()) {
    const op = mockOperations.find((item) => String(item.id) === String(id));
    if (!op) throw new ApiError("Not found.", { status: 404 });
    if (op.status !== "scheduled") {
      throw new ApiError("Only scheduled operations can be cancelled.", { status: 409 });
    }
    op.status = "cancelled";
    const hydrated = hydrateMockOperation(op);
    return {
      data: { id: hydrated.id, status: hydrated.status, display_status: hydrated.display_status },
      message: "Operation cancelled.",
    };
  }
  return apiRequest(`/api/operations/${id}/cancel`, { method: "POST" });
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

export async function getAttendance(params = {}) {
  if (isMockMode()) {
    const { operation_id: operationId, status, page = 1 } = params;
    let scoped = mockAttendance.map((row) => ({ ...row, hours: computeMockHours(row) }));

    if (operationId) {
      scoped = scoped.filter((row) => String(row.operation_id) === String(operationId));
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

  return apiRequest(`/api/admin/attendance${buildQuery(params)}`);
}

export async function confirmAttendance(id) {
  if (isMockMode()) {
    const record = mockAttendance.find((row) => String(row.id) === String(id));
    if (!record) throw new ApiError("Not found.", { status: 404 });
    if (record.status !== "pending") {
      throw new ApiError("Only pending attendance records can be confirmed.", { status: 409 });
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
