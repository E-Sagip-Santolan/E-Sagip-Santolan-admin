const test = require("node:test");
const assert = require("node:assert/strict");
const health = require("../mock/health.json");
const skills = require("../mock/skills.json");
const volunteers = require("../mock/volunteers.json");
const admins = require("../mock/admins.json");
const operations = require("../mock/operations.json");
const signups = require("../mock/signups.json");

const ERD_PERMISSIONS = [
  "volunteer_approvals",
  "operation_management",
  "attendance_confirmation",
  "community_publishing",
  "reports_exports",
  "activity_logs",
];

test("mock health fixture reports an available mock server", () => {
  assert.deepEqual(health, { status: "ok", source: "mock" });
});

test("mock skills fixture matches all 15 seeded GET /api/skills records", () => {
  assert.ok(Array.isArray(skills) && skills.length === 15);
  for (const skill of skills) {
    assert.equal(typeof skill.id, "number");
    assert.equal(typeof skill.name, "string");
    assert.equal(typeof skill.category, "string");
  }
});

test("mock volunteers fixture matches GET /api/volunteers ERD contract with example.test emails", () => {
  assert.ok(Array.isArray(volunteers) && volunteers.length === 5);
  const pendingNames = volunteers.filter((v) => v.status === "pending").map((v) => v.name).sort();
  const approvedNames = volunteers.filter((v) => v.status === "approved").map((v) => v.name).sort();
  assert.deepEqual(pendingNames, ["Ana Reyes", "Carla Mendoza"]);
  assert.deepEqual(approvedNames, ["Juan Dela Cruz", "Maria Santos", "Miguel Garcia"]);

  for (const vol of volunteers) {
    assert.equal(typeof vol.id, "number");
    assert.equal(typeof vol.name, "string");
    assert.ok(vol.email.endsWith("@example.test"), `Expected @example.test email, got ${vol.email}`);
    assert.equal(typeof vol.contact_number, "string");
    assert.equal(typeof vol.address_area, "string");
    assert.equal(typeof vol.birthdate, "string");
    assert.equal(typeof vol.is_resident, "boolean");
    assert.ok(["pending", "approved", "rejected"].includes(vol.status));
    assert.ok(["available", "unavailable", "on_operation"].includes(vol.availability));
    assert.ok(Array.isArray(vol.skills));
  }
});

test("mock admins fixture uses exact snake_case ERD permission keys and example.test emails", () => {
  assert.ok(Array.isArray(admins) && admins.length >= 3);
  for (const admin of admins) {
    assert.ok(admin.email.endsWith("@example.test"), `Expected @example.test email, got ${admin.email}`);
    assert.ok(["admin", "superadmin"].includes(admin.role));
    assert.equal(typeof admin.is_active, "boolean");
    assert.ok(Array.isArray(admin.permissions));
    for (const perm of admin.permissions) {
      assert.ok(ERD_PERMISSIONS.includes(perm), `Unexpected permission key: ${perm}`);
    }
  }
});

test("mock operations and signups fixtures match Phase 3 OperationResource contract", () => {
  assert.ok(Array.isArray(operations) && operations.length === 3);
  for (const op of operations) {
    assert.equal(typeof op.id, "number");
    assert.equal(typeof op.title, "string");
    assert.equal(typeof op.location, "string");
    assert.equal(typeof op.starts_at, "string");
    assert.equal(typeof op.ends_at, "string");
    assert.equal(typeof op.volunteer_slots, "number");
    assert.equal(typeof op.safety_reminder, "string");
    assert.ok(["scheduled", "completed", "cancelled"].includes(op.status));
    assert.ok(["scheduled", "ongoing", "completed", "cancelled"].includes(op.display_status));
    assert.ok(Array.isArray(op.skills));

    const opSignups = signups[String(op.id)] || [];
    assert.ok(Array.isArray(opSignups));
    for (const row of opSignups) {
      assert.equal(typeof row.user_id, "number");
      assert.equal(typeof row.name, "string");
      assert.ok(row.email.endsWith("@example.test"));
      assert.equal(typeof row.contact_number, "string");
    }
  }
});

const attendance = require("../mock/attendance.json");

test("mock attendance fixture matches Phase 4 AdminAttendanceResource contract", () => {
  assert.ok(Array.isArray(attendance) && attendance.length >= 4);
  const statuses = new Set(attendance.map((r) => r.status));
  for (const expected of ["pending", "confirmed", "rejected", "absent"]) {
    assert.ok(statuses.has(expected), `Missing attendance status: ${expected}`);
  }
  for (const row of attendance) {
    assert.equal(typeof row.id, "number");
    assert.equal(typeof row.operation_id, "number");
    assert.equal(typeof row.operation_title, "string");
    assert.equal(typeof row.user_id, "number");
    assert.equal(typeof row.volunteer_name, "string");
    assert.ok(["app", "manual"].includes(row.source));
    assert.ok(["pending", "confirmed", "rejected", "absent"].includes(row.status));
  }
});

const dashboard = require("../mock/dashboard.json");
const reports = require("../mock/reports.json");
const activityLogs = require("../mock/activity-logs.json");
const community = require("../mock/community.json");

test("mock Phase 5 fixtures match Dashboard, Reports, Activity Logs, and Community contracts", () => {
  assert.equal(typeof dashboard.active_volunteers, "number");
  assert.equal(typeof dashboard.active_operations, "number");
  assert.equal(typeof dashboard.pending_approvals, "number");
  assert.equal(typeof dashboard.confirmed_attendance, "number");
  assert.ok(Array.isArray(dashboard.operation_readiness));
  assert.ok(Array.isArray(dashboard.approval_queue));
  assert.ok(Array.isArray(dashboard.operations_status));
  assert.ok(dashboard.latest_alert && typeof dashboard.latest_alert.title === "string");

  assert.ok(Array.isArray(reports) && reports.length >= 3);
  for (const row of reports) {
    assert.equal(typeof row.id, "number");
    assert.equal(typeof row.title, "string");
    assert.equal(typeof row.signed_up, "number");
    assert.equal(typeof row.capacity, "number");
    assert.equal(typeof row.fill_rate, "number");
  }

  assert.ok(Array.isArray(activityLogs) && activityLogs.length >= 20);
  const years = new Set(activityLogs.map((log) => new Date(log.created_at).getFullYear()));
  assert.ok(years.size >= 2, `Expected logs spanning at least 2 years, got ${[...years].join(", ")}`);
  for (const log of activityLogs) {
    assert.equal(typeof log.id, "number");
    assert.equal(typeof log.user_name, "string");
    assert.equal(typeof log.action, "string");
    assert.equal(typeof log.module, "string");
    assert.equal(typeof log.ip_address, "string");
    assert.equal(typeof log.created_at, "string");
  }

  assert.ok(Array.isArray(community.items) && community.items.length >= 3);
  for (const item of community.items) {
    assert.ok(["announcement", "advisory", "emergency_alert"].includes(item.type));
    assert.ok(["draft", "published", "archived"].includes(item.status));
    assert.equal(typeof item.title, "string");
    assert.equal(typeof item.body, "string");
  }
  assert.ok(Array.isArray(community.evacuation_centers) && community.evacuation_centers.length >= 3);
  assert.ok(Array.isArray(community.emergency_contacts) && community.emergency_contacts.length >= 1);
  assert.ok(Array.isArray(community.preparedness_tips) && community.preparedness_tips.length >= 3);
  for (const tip of community.preparedness_tips) {
    assert.equal(typeof tip.keywords, "string");
    assert.ok(tip.keywords.length > 0 && tip.keywords.length <= 500);
  }
});

const fs = require("node:fs");
const path = require("node:path");

test("AuthGuard configures 30-minute inactivity timeout and required activity events", () => {
  const source = fs.readFileSync(path.join(__dirname, "..", "components", "AuthGuard.js"), "utf8");
  assert.ok(source.includes("30 * 60 * 1000"), "Expected 30-minute timeout constant");
  assert.ok(
    source.includes("You were signed out after 30 minutes of inactivity."),
    "Expected exact inactivity sign-out message",
  );
  for (const evt of ["mousemove", "keydown", "click", "scroll"]) {
    assert.ok(source.includes(`"${evt}"`), `Missing activity listener for ${evt}`);
  }
});

test("E-Sagip 1.2 attendance fixture and API helpers support offline sync and archiving", () => {
  const offlineRow = attendance.find((r) => r.recorded_offline === true);
  assert.ok(offlineRow, "Expected at least one recorded_offline attendance fixture");
  assert.equal(typeof offlineRow.client_recorded_at, "string");
  assert.equal(typeof offlineRow.synced_at, "string");

  const earlyReleaseRow = attendance.find(
    (r) => r.status === "pending" && Boolean(r.checkin_at) && !r.checkout_at,
  );
  assert.ok(earlyReleaseRow, "Expected a pending attendance row without checkout_at for early release");

  const apiSource = fs.readFileSync(path.join(__dirname, "..", "lib", "api.js"), "utf8");
  for (const fn of [
    "archiveVolunteer",
    "reactivateVolunteer",
    "restoreVolunteer",
    "archiveOperation",
    "unarchiveOperation",
  ]) {
    assert.ok(apiSource.includes(`export async function ${fn}`), `Missing ${fn} export in lib/api.js`);
  }
});

test("E-Sagip 1.3 UX & startup helpers support abort cancellation, tab caching, and non-401 auth resilience", () => {
  const apiSource = fs.readFileSync(path.join(__dirname, "..", "lib", "api.js"), "utf8");
  assert.ok(apiSource.includes("export function isAbortError"), "Missing isAbortError helper in lib/api.js");
  assert.ok(apiSource.includes("signal"), "Expected AbortSignal forwarding in lib/api.js");

  const authSource = fs.readFileSync(path.join(__dirname, "..", "components", "AuthProvider.js"), "utf8");
  assert.ok(authSource.includes("err?.status === 401"), "AuthProvider should only clear session on 401");
  assert.ok(authSource.includes("setUser(session.user)"), "AuthProvider should hydrate cached session immediately");

  const signinSource = fs.readFileSync(path.join(__dirname, "..", "app", "signin", "page.js"), "utf8");
  assert.ok(signinSource.includes("getHealth("), "Sign-in page should quietly warm /api/health");

  const cacheSource = fs.readFileSync(path.join(__dirname, "..", "lib", "cache.js"), "utf8");
  assert.ok(cacheSource.includes("5 * 60 * 1000"), "Tab cache should default to 5 minutes TTL");
  assert.ok(cacheSource.includes("sessionStorage"), "Tab cache should persist in sessionStorage");
  assert.ok(cacheSource.includes("export function invalidateCache"), "Missing invalidateCache export");
});

test("E-Sagip 1.4 security hardening enforces CSP headers, Review ID flow, forced password change, and logout-all", () => {
  const nextConfig = fs.readFileSync(path.join(__dirname, "..", "next.config.mjs"), "utf8");
  for (const header of [
    "Content-Security-Policy",
    "X-Frame-Options",
    "X-Content-Type-Options",
    "Referrer-Policy",
    "Strict-Transport-Security",
  ]) {
    assert.ok(nextConfig.includes(header), `Missing security header ${header} in next.config.mjs`);
  }
  assert.ok(nextConfig.includes("poweredByHeader: false"), "Expected poweredByHeader: false");

  const dashboardSource = fs.readFileSync(
    path.join(__dirname, "..", "app", "(admin)", "dashboard", "page.js"),
    "utf8",
  );
  assert.ok(!dashboardSource.includes("approveVolunteer"), "Dashboard must not allow 1-click approve without ID review");
  assert.ok(dashboardSource.includes("Review ID"), "Dashboard approval queue must link to Review ID");

  const authGuardSource = fs.readFileSync(path.join(__dirname, "..", "components", "AuthGuard.js"), "utf8");
  assert.ok(authGuardSource.includes("must_change_password"), "AuthGuard must enforce must_change_password");
  assert.ok(authGuardSource.includes("/change-password"), "AuthGuard must redirect to /change-password");

  const apiSource = fs.readFileSync(path.join(__dirname, "..", "lib", "api.js"), "utf8");
  assert.ok(apiSource.includes("export async function logoutAllDevices"), "Missing logoutAllDevices export");
  assert.ok(apiSource.includes("export async function changePassword"), "Missing changePassword export");

  const rbacSource = fs.readFileSync(
    path.join(__dirname, "..", "app", "(admin)", "rbac", "page.js"),
    "utf8",
  );
  assert.ok(rbacSource.includes("current_password"), "RBAC must support Superadmin password confirmation");
});

test("QA polish: Dashboard Quick Actions open inline modals, remove duplicate Create operation button, and fix operation card actions layout", () => {
  const dashboardSource = fs.readFileSync(
    path.join(__dirname, "..", "app", "(admin)", "dashboard", "page.js"),
    "utf8",
  );
  assert.ok(dashboardSource.includes("CreateOperationQuickModal"), "Dashboard should open Create operation popup");
  assert.ok(dashboardSource.includes("AttendanceCodeQuickModal"), "Dashboard should open Attendance code popup");
  assert.ok(dashboardSource.includes("ReviewIdsQuickModal"), "Dashboard should open Review IDs popup");
  assert.ok(dashboardSource.includes("PostAdvisoryQuickModal"), "Dashboard should open Post advisory popup");
  assert.ok(
    !dashboardSource.includes("primaryLinkBtn"),
    "Dashboard header should not render a duplicate Create operation button next to Refresh",
  );

  const opsCss = fs.readFileSync(
    path.join(__dirname, "..", "app", "(admin)", "operations", "page.module.css"),
    "utf8",
  );
  assert.ok(opsCss.includes("flex-wrap: nowrap;"), "Operation card bottom row should keep right-side buttons fixed");
  assert.ok(opsCss.includes("flex: 0 0 auto;"), "Operation card actions container should not shrink or drop left");
});

test("Backend contract alignment: rejectVolunteer handles string/object safely, RBAC surfaces 422 password errors, and archive reasons include admin_archived", () => {
  const quickModalsSource = fs.readFileSync(
    path.join(__dirname, "..", "components", "DashboardQuickModals.js"),
    "utf8",
  );
  assert.ok(
    quickModalsSource.includes("rejectVolunteer(selectedVolunteer.id, rejectionReason)"),
    "Dashboard Review IDs popup must pass string rejectionReason to rejectVolunteer",
  );
  assert.ok(
    quickModalsSource.includes("Requires operation_management access to view code"),
    "AttendanceCodeQuickModal should explain missing checkin_code for non-operation admins",
  );

  const apiSource = fs.readFileSync(path.join(__dirname, "..", "lib", "api.js"), "utf8");
  assert.ok(
    apiSource.includes('typeof reasonOrPayload === "object"'),
    "rejectVolunteer should safely normalize string or object payloads",
  );

  const rbacSource = fs.readFileSync(
    path.join(__dirname, "..", "app", "(admin)", "rbac", "page.js"),
    "utf8",
  );
  assert.ok(
    rbacSource.includes("manageErrors.current_password"),
    "RBAC Manage Access modal must surface backend 422 current_password errors",
  );

  const volunteersSource = fs.readFileSync(
    path.join(__dirname, "..", "app", "(admin)", "volunteers", "page.js"),
    "utf8",
  );
  assert.ok(
    volunteersSource.includes('"admin_archived"'),
    "Volunteers page should format backend default admin_archived reason cleanly",
  );
});

test("Pre-defense fixes: Dark mode, font size scaling, WCAG high-contrast text, confirm logout modal, and live sign-up count sync", () => {
  const globalsCss = fs.readFileSync(path.join(__dirname, "..", "app", "globals.css"), "utf8");
  assert.ok(globalsCss.includes('html[data-theme="dark"]'), "globals.css must define dark theme tokens");
  assert.ok(globalsCss.includes('html[data-font-scale="large"]'), "globals.css must define large font scaling");
  assert.ok(globalsCss.includes('html[data-font-scale="xlarge"]'), "globals.css must define extra-large font scaling");
  assert.ok(!globalsCss.includes("#93a2b9"), "Light grey #93a2b9 text token should be replaced with high-contrast slate");

  const headerSource = fs.readFileSync(path.join(__dirname, "..", "components", "Header.js"), "utf8");
  assert.ok(headerSource.includes("Sign out of E-Sagip?"), "Header must show confirm logout modal before signing out");
  assert.ok(headerSource.includes("toggleTheme"), "Header must provide dark mode toggle");

  const prefsSource = fs.readFileSync(path.join(__dirname, "..", "app", "(admin)", "preferences", "page.js"), "utf8");
  assert.ok(prefsSource.includes("setFontScale"), "Preferences page must provide font size switcher");

  const opsSource = fs.readFileSync(
    path.join(__dirname, "..", "app", "(admin)", "operations", "page.js"),
    "utf8",
  );
  assert.ok(
    opsSource.includes("function syncOperationSignupCount"),
    "Operations page must sync live sign-up counts back to operation cards when opening/refreshing sign-up list",
  );
  assert.ok(
    opsSource.includes("Refresh list"),
    "Sign-up list modal should include a live Refresh list button",
  );
});

test("Defense discrepancies: Community page supports /api/admin/app-help-entries CRUD and mobile directory metadata fields", () => {
  const apiSource = fs.readFileSync(path.join(__dirname, "..", "lib", "api.js"), "utf8");
  for (const symbol of [
    "export async function getAppHelpEntries",
    "export async function createAppHelpEntry",
    "export async function updateAppHelpEntry",
    "export async function deleteAppHelpEntry",
    "/api/admin/app-help-entries",
    "capacity_summary",
    "is_primary",
    "checklist",
  ]) {
    assert.ok(apiSource.includes(symbol), `Missing ${symbol} in lib/api.js`);
  }

  const communitySource = fs.readFileSync(
    path.join(__dirname, "..", "app", "(admin)", "community", "page.js"),
    "utf8",
  );
  for (const field of [
    "App help (Guide)",
    "capacity_summary",
    "phone_number",
    "is_primary",
    "checklistText",
    "hazard",
    "phase",
    "badge",
  ]) {
    assert.ok(communitySource.includes(field), `Missing ${field} in community/page.js`);
  }
});

test("Operations AI Scan Paper Form (Beta) matches POST /api/operations/scan-paper contract", () => {
  const apiSource = fs.readFileSync(path.join(__dirname, "..", "lib", "api.js"), "utf8");
  assert.ok(
    apiSource.includes("export async function scanOperationPaper"),
    "Missing scanOperationPaper export in lib/api.js",
  );
  assert.ok(
    apiSource.includes("/api/operations/scan-paper"),
    "scanOperationPaper must call /api/operations/scan-paper",
  );

  const panelSource = fs.readFileSync(
    path.join(__dirname, "..", "components", "ScanPaperOperationPanel.js"),
    "utf8",
  );
  for (const expected of [
    "Scan Paper Form (Beta)",
    "Only scan operation details. Do not scan pages containing personal resident or volunteer information.",
    'capture="environment"',
    "Scanning paperwork with AI...",
    "AI extracted the details below. Please review and edit before saving.",
    "Too many scan requests. Please wait a minute and try again.",
    "Could not read the form right now. Please try a clearer photo or fill out the form manually.",
    "Asia/Manila",
  ]) {
    assert.ok(panelSource.includes(expected), `Missing "${expected}" in ScanPaperOperationPanel.js`);
  }

  const opsSource = fs.readFileSync(
    path.join(__dirname, "..", "app", "(admin)", "operations", "page.js"),
    "utf8",
  );
  assert.ok(
    opsSource.includes("ScanPaperOperationPanel"),
    "Operations Create modal must render ScanPaperOperationPanel",
  );

  const quickSource = fs.readFileSync(
    path.join(__dirname, "..", "components", "DashboardQuickModals.js"),
    "utf8",
  );
  assert.ok(
    quickSource.includes("ScanPaperOperationPanel"),
    "Dashboard CreateOperationQuickModal must render ScanPaperOperationPanel",
  );
});

test("Day 1 operation controls, Leaflet dependency, and audit guardrails", async () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "package.json"), "utf8"));
  assert.ok(pkg.dependencies && pkg.dependencies.leaflet, "Expected leaflet in package.json dependencies");

  const config = await import("../lib/operationsConfig.js");
  assert.deepEqual(
    config.HAZARD_TYPE_OPTIONS.map((item) => item.value),
    ["flood", "fire"],
  );
  assert.deepEqual(
    config.getCategoryOptionsForHazard("flood").map((c) => c.value),
    ["post_flood_debris", "post_flood_drainage", "relief_distribution", "evacuation_support"],
  );
  assert.deepEqual(
    config.getCategoryOptionsForHazard("fire").map((c) => c.value),
    ["post_fire_cleanup", "relief_distribution", "evacuation_support"],
  );
  assert.ok(config.DEFAULT_ZONES.length >= 5);

  const normalized = config.normalizeZone({ zone_code: "z1", label: "Zone 1 Custom", latitude: "14.61", longitude: "121.08" });
  assert.deepEqual(normalized, { code: "z1", name: "Zone 1 Custom", lat: 14.61, lng: 121.08 });

  const nowMs = Date.parse("2026-12-11T10:00:00+08:00");
  const validForm = config.buildFreshOperationForm({ nowMs });
  validForm.title = "Drainage Clearing";
  validForm.location = "Zone 1 Creek";
  const okResult = config.validateOperationForm(validForm, { nowMs });
  assert.deepEqual(okResult.errors, {});
  assert.equal(okResult.slots, 20);

  const invalidForm = {
    ...validForm,
    hazard_type: "fire",
    category: "post_flood_drainage",
    volunteer_slots: "-25",
    starts_at: "2026-12-10T08:00",
    ends_at: "2026-12-10T07:00",
  };
  const badResult = config.validateOperationForm(invalidForm, { nowMs });
  assert.ok(badResult.errors.category, "Expected category mismatch error");
  assert.ok(badResult.errors.volunteer_slots, "Expected negative slots error");
  assert.ok(badResult.errors.starts_at, "Expected past start date error");
  assert.ok(badResult.errors.ends_at, "Expected end-before-start error");

  assert.equal(
    config.hasOperationStarted({ status: "scheduled", display_status: "scheduled", starts_at: "2026-12-12T08:00:00+08:00" }, nowMs),
    false,
  );
  assert.equal(
    config.hasOperationStarted({ status: "scheduled", display_status: "ongoing", starts_at: "2026-12-11T08:00:00+08:00" }, nowMs),
    true,
  );

  const apiSource = fs.readFileSync(path.join(__dirname, "..", "lib", "api.js"), "utf8");
  assert.ok(apiSource.includes("export async function getZones()"));
  assert.ok(apiSource.includes("/api/zones"));
  assert.ok(apiSource.includes("cancellation_reason"));

  const opsSource = fs.readFileSync(path.join(__dirname, "..", "app", "(admin)", "operations", "page.js"), "utf8");
  assert.ok(opsSource.includes("OperationFormFields"));
  assert.ok(opsSource.includes("Reason for cancellation (required)"));
  assert.ok(opsSource.includes("disabled={!operationHasStarted}"));

  const quickSource = fs.readFileSync(path.join(__dirname, "..", "components", "DashboardQuickModals.js"), "utf8");
  assert.ok(quickSource.includes("OperationFormFields"));
});

test("Day 2-4 upgrades: MCDA ranking, QR verify, readiness analytics, hazard triage, map, notifications, and team chat wiring", async () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const config = await import("../lib/operationsConfig.js");

  // 1. MCDA TOPSIS weighted ranking & skill-gap detection
  const mcdaOp = {
    id: 99,
    zone_code: "zone_2_tawiran",
    skills: [
      { id: 1, name: "Basic First Aid / CPR" },
      { id: 99, name: "Underwater Search" },
    ],
  };
  const { volunteers: ranked, skill_gaps: skillGaps } = config.rankVolunteersMcda(mcdaOp, volunteers, []);
  assert.equal(ranked.length, 3, "Only approved active volunteers should be ranked");
  assert.ok(ranked[0].match_score >= ranked[1].match_score);
  assert.equal(typeof ranked[0].breakdown.skill_match, "number");
  assert.equal(typeof ranked[0].breakdown.proximity, "number");
  assert.ok(skillGaps.includes("Underwater Search"), "Uncovered required skill must appear in skill_gaps");

  // 2. Day 2-4 API helpers + fallback contract verification
  const apiSource = fs.readFileSync(path.join(__dirname, "..", "lib", "api.js"), "utf8");
  for (const fnName of [
    "getRecommendedVolunteers",
    "getOperationMessages",
    "postOperationMessage",
    "getAdminReadinessAnalytics",
    "verifyVolunteerCertificate",
    "getHazardReports",
    "triageHazardReport",
    "getCommunityMap",
    "getNotifications",
    "markNotificationRead",
    "markAllNotificationsRead",
  ]) {
    assert.ok(apiSource.includes(`export async function ${fnName}(`), `Missing helper ${fnName} in lib/api.js`);
  }
  assert.ok(apiSource.includes("/api/verify/certificates/"));
  assert.ok(apiSource.includes("/api/admin/analytics/readiness"));
  assert.ok(apiSource.includes("/api/admin/field-reports"));
  assert.ok(apiSource.includes("/api/community/map"));
  assert.ok(apiSource.includes("/api/notifications"));
  assert.ok(apiSource.includes("ESAGIP-CERT-2026-0001"));
  assert.ok(apiSource.includes("status: 409") && apiSource.includes("is_locked"), "Expected read-only lock 409 handling for completed ops");

  // 3. UI & route wiring assertions
  const verifyPageSource = fs.readFileSync(path.join(__dirname, "..", "app", "verify", "[code]", "page.js"), "utf8");
  assert.ok(verifyPageSource.includes("verifyVolunteerCertificate"));

  const dashSource = fs.readFileSync(path.join(__dirname, "..", "app", "(admin)", "dashboard", "page.js"), "utf8");
  assert.ok(dashSource.includes("ReadinessAnalyticsPanel"));

  const opsSource = fs.readFileSync(path.join(__dirname, "..", "app", "(admin)", "operations", "page.js"), "utf8");
  assert.ok(opsSource.includes("RecommendedVolunteersModal"));
  assert.ok(opsSource.includes("OperationTeamChatModal"));

  const communitySource = fs.readFileSync(path.join(__dirname, "..", "app", "(admin)", "community", "page.js"), "utf8");
  assert.ok(communitySource.includes("LiveCommunityMap"));
  assert.ok(communitySource.includes("ssr: false"));
  assert.ok(communitySource.includes("hazard triage queue") || communitySource.includes("Hazard triage queue"));
  assert.ok(communitySource.includes("triageHazardReport"));

  const headerSource = fs.readFileSync(path.join(__dirname, "..", "components", "Header.js"), "utf8");
  assert.ok(headerSource.includes("getNotifications"));
  assert.ok(headerSource.includes("markAllNotificationsRead"));

  const volunteersSource = fs.readFileSync(path.join(__dirname, "..", "app", "(admin)", "volunteers", "page.js"), "utf8");
  assert.ok(volunteersSource.includes("/verify/"));
});

test("Web fixes: Santolan map bounds, dark drawer, table wrapping, collapsible sidebar, reports dropdowns, critical audit tab, OTP, RBAC locks, and admin chat", async () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const rbac = await import("../lib/rbac.js");

  assert.equal(rbac.isPresetLocked("operations_manager"), true);
  assert.equal(rbac.isPresetLocked("content_officer"), true);
  assert.equal(rbac.isPresetLocked("custom"), false);
  assert.equal(
    rbac.composeFullName({ first_name: "Pedro", middle_name: "Santos", last_name: "Reyes", name_extension: "Jr." }),
    "Pedro Santos Reyes Jr.",
  );
  assert.deepEqual(rbac.splitFullName("Pedro Santos Reyes Jr."), {
    first_name: "Pedro",
    middle_name: "Santos",
    last_name: "Reyes",
    name_extension: "Jr.",
  });

  const mapSource = fs.readFileSync(path.join(__dirname, "..", "components", "LiveCommunityMap.js"), "utf8");
  assert.ok(mapSource.includes("14.6105"));
  assert.ok(mapSource.includes("121.0945"));
  assert.ok(mapSource.includes("minZoom: 15"));
  assert.ok(mapSource.includes("maxBoundsViscosity: 1.0"));

  const apiSource = fs.readFileSync(path.join(__dirname, "..", "lib", "api.js"), "utf8");
  assert.ok(apiSource.includes("normalizeCommunityMapPayload"));
  assert.ok(apiSource.includes("export async function requestPasswordReset("));
  assert.ok(apiSource.includes("export async function resetPasswordWithOtp("));
  assert.ok(apiSource.includes("export async function sendAdminEmailVerificationOtp("));
  assert.ok(apiSource.includes("export async function verifyAdminEmailOtp("));
  assert.ok(apiSource.includes("export async function getAdminChats("));
  assert.ok(apiSource.includes("export async function postAdminChat("));

  const tableCss = fs.readFileSync(path.join(__dirname, "..", "components", "Table.module.css"), "utf8");
  assert.ok(tableCss.includes("overflow-wrap: break-word"));

  const volCss = fs.readFileSync(path.join(__dirname, "..", "app", "(admin)", "volunteers", "page.module.css"), "utf8");
  assert.ok(!volCss.includes("background: #fff;"), "Volunteer details drawerList must not hardcode white background");

  const sidebarSource = fs.readFileSync(path.join(__dirname, "..", "components", "Sidebar.js"), "utf8");
  assert.ok(sidebarSource.includes("esagip_sidebar_collapsed"));
  assert.ok(sidebarSource.includes("esagip_sidebar_width"));

  const reportsSource = fs.readFileSync(path.join(__dirname, "..", "app", "(admin)", "reports", "page.js"), "utf8");
  assert.ok(reportsSource.includes("rosterExpanded"));
  assert.ok(reportsSource.includes("opsExpanded"));
  assert.ok(reportsSource.includes("rosterAreaOptions"));

  const communitySource = fs.readFileSync(path.join(__dirname, "..", "app", "(admin)", "community", "page.js"), "utf8");
  assert.ok(communitySource.includes("critical_logs"));
  assert.ok(communitySource.includes("classifyCriticalLog"));

  const signinSource = fs.readFileSync(path.join(__dirname, "..", "app", "signin", "page.js"), "utf8");
  assert.ok(signinSource.includes("requestPasswordReset"));
  assert.ok(signinSource.includes("resetPasswordWithOtp"));

  const headerSource = fs.readFileSync(path.join(__dirname, "..", "components", "Header.js"), "utf8");
  assert.ok(headerSource.includes("verifyAdminEmailOtp"));
  assert.ok(!headerSource.includes("openAdminChatModal"));

  const adminChatSource = fs.readFileSync(path.join(__dirname, "..", "app", "(admin)", "admin-chat", "page.js"), "utf8");
  assert.ok(adminChatSource.includes("getAdminChats"));
  assert.ok(adminChatSource.includes("getAdminChatPeers"));
  assert.ok(adminChatSource.includes("postAdminChat"));
  assert.ok(adminChatSource.includes("announcement"));

  const rbacSource = fs.readFileSync(path.join(__dirname, "..", "app", "(admin)", "rbac", "page.js"), "utf8");
  assert.ok(rbacSource.includes("isPresetLocked"));
  assert.ok(rbacSource.includes("first_name"));
  assert.ok(rbacSource.includes("last_name"));

  const readinessSource = fs.readFileSync(path.join(__dirname, "..", "components", "ReadinessAnalyticsPanel.js"), "utf8");
  assert.ok(readinessSource.includes("skill_name"));
  assert.ok(readinessSource.includes("standby_count"));
  assert.ok(readinessSource.includes("recommended_count"));
  assert.ok(readinessSource.includes("formatMonthLabel"));
});

test("Superadmin CMS: API helpers, /cms page superadmin guard, and Sidebar link", () => {
  const apiSource = fs.readFileSync(path.join(__dirname, "..", "lib", "api.js"), "utf8");
  assert.ok(apiSource.includes("export async function getPublicAppConfig("));
  assert.ok(apiSource.includes("export async function getCmsSettings("));
  assert.ok(apiSource.includes("export async function updateCmsSettings("));
  assert.ok(apiSource.includes("/api/app-config"));
  assert.ok(apiSource.includes("/api/admin/cms"));

  const sidebarSource = fs.readFileSync(path.join(__dirname, "..", "components", "Sidebar.js"), "utf8");
  assert.ok(sidebarSource.includes('href: "/cms"') && sidebarSource.includes('permission: "superadmin_only"'));

  const cmsSource = fs.readFileSync(path.join(__dirname, "..", "app", "(admin)", "cms", "page.js"), "utf8");
  assert.ok(cmsSource.includes('can("superadmin_only"'));
  assert.ok(cmsSource.includes("updateCmsSettings"));
  assert.ok(cmsSource.includes("Live Page Embed"));
  assert.ok(cmsSource.includes("esagip:cms-preview"));
  assert.ok(cmsSource.includes("esagip:cms-select"));

  const signinSource = fs.readFileSync(path.join(__dirname, "..", "app", "signin", "page.js"), "utf8");
  assert.ok(signinSource.includes("cms_preview"));
  assert.ok(signinSource.includes("signin_welcome_title"));

  const portalCmsSource = fs.readFileSync(path.join(__dirname, "..", "components", "PortalCmsLayer.js"), "utf8");
  assert.ok(portalCmsSource.includes("ui_text_overrides"));
  assert.ok(portalCmsSource.includes("esagip:cms-select-text"));
});

test("Personal Attendance: Sidebar dropdown, API helpers, and Attendance view switcher", () => {
  const apiSource = fs.readFileSync(path.join(__dirname, "..", "lib", "api.js"), "utf8");
  assert.ok(apiSource.includes("export async function getMyAdminAttendance("));
  assert.ok(apiSource.includes("export async function adminPersonalCheckin("));
  assert.ok(apiSource.includes("export async function adminPersonalCheckout("));
  assert.ok(apiSource.includes("/api/admin/me/attendance"));

  const sidebarSource = fs.readFileSync(path.join(__dirname, "..", "components", "Sidebar.js"), "utf8");
  assert.ok(sidebarSource.includes("Volunteer Attendance"));
  assert.ok(sidebarSource.includes("Personal Attendance"));
  assert.ok(sidebarSource.includes("/attendance?view=personal"));

  const attendanceSource = fs.readFileSync(path.join(__dirname, "..", "app", "(admin)", "attendance", "page.js"), "utf8");
  assert.ok(attendanceSource.includes("Select attendance view"));
  assert.ok(attendanceSource.includes("getMyAdminAttendance"));
  assert.ok(attendanceSource.includes("adminPersonalCheckin"));
  assert.ok(attendanceSource.includes("adminPersonalCheckout"));
});

test("Seasonal themes: ThemeProvider, globals.css palettes, and Header selector", () => {
  const providerSource = fs.readFileSync(path.join(__dirname, "..", "components", "ThemeProvider.js"), "utf8");
  assert.ok(providerSource.includes("SEASON_THEMES"));
  assert.ok(providerSource.includes("winter"));
  assert.ok(providerSource.includes("summer"));

  const cssSource = fs.readFileSync(path.join(__dirname, "..", "app", "globals.css"), "utf8");
  assert.ok(cssSource.includes('html[data-season="winter"]'));
  assert.ok(cssSource.includes('html[data-theme="dark"][data-season="winter"]'));
  assert.ok(cssSource.includes('html[data-season="summer"]'));

  const ambientSource = fs.readFileSync(path.join(__dirname, "..", "components", "SeasonalAmbient.js"), "utf8");
  assert.ok(ambientSource.includes("drawSnowflake"));

  const prefsSource = fs.readFileSync(path.join(__dirname, "..", "app", "(admin)", "preferences", "page.js"), "utf8");
  assert.ok(prefsSource.includes("Select seasonal theme"));

  const sidebarSource = fs.readFileSync(path.join(__dirname, "..", "components", "Sidebar.js"), "utf8");
  assert.ok(sidebarSource.includes('href: "/preferences"'));

  const aboutSource = fs.readFileSync(path.join(__dirname, "..", "app", "about", "page.js"), "utf8");
  assert.ok(aboutSource.includes("Faster disaster coordination for Barangay Santolan."));
  assert.ok(aboutSource.includes("For BDRRMC Admins"));

  for (const slug of ["about", "privacy", "terms", "contact", "whats-new", "help"]) {
    const pageSource = fs.readFileSync(path.join(__dirname, "..", "app", slug, "page.js"), "utf8");
    assert.ok(pageSource.includes("PublicShell"), `Expected ${slug} page to use PublicShell`);
  }
});
