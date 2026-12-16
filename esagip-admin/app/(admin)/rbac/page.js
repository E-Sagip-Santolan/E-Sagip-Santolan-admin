"use client";

import { useEffect, useState } from "react";
import Badge from "@/components/Badge";
import Button from "@/components/Button";
import Card from "@/components/Card";
import Icon from "@/components/Icon";
import Input from "@/components/Input";
import Modal from "@/components/Modal";
import PasswordStrengthMeter from "@/components/PasswordStrengthMeter";
import Select from "@/components/Select";
import Table from "@/components/Table";
import { useToast } from "@/components/ToastProvider";
import { createAdmin, getAdmins, updateAdmin } from "@/lib/api";
import {
  ALL_PERMISSION_KEYS,
  composeFullName,
  getInitials,
  isPresetLocked,
  PERMISSIONS,
  RBAC_PRESETS,
  splitFullName,
  validatePassword,
} from "@/lib/rbac";
import styles from "./page.module.css";

function detectPreset(role, permissions = []) {
  if (role === "superadmin") return "super_administrator";
  const sorted = [...permissions].sort().join(",");
  const matched = RBAC_PRESETS.find(
    (preset) => preset.permissions && preset.role === role && [...preset.permissions].sort().join(",") === sorted,
  );
  return matched ? matched.id : "custom";
}

export default function RbacPage() {
  const { showToast } = useToast();
  const [admins, setAdmins] = useState([]);
  const [meta, setMeta] = useState({ page: 1, per_page: 15, total: 0, last_page: 1 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Create Admin Modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    first_name: "",
    middle_name: "",
    last_name: "",
    name_extension: "",
    email: "",
    use_manual_password: false,
    password: "",
    role: "admin",
    preset: "operations_manager",
    permissions: ["volunteer_approvals", "operation_management", "attendance_confirmation"],
    current_password: "",
  });
  const [createErrors, setCreateErrors] = useState({});
  const [createErrorMsg, setCreateErrorMsg] = useState("");
  const [createSaving, setCreateSaving] = useState(false);

  // Manage Access Modal state
  const [manageTarget, setManageTarget] = useState(null);
  const [manageForm, setManageForm] = useState({
    first_name: "",
    middle_name: "",
    last_name: "",
    name_extension: "",
    role: "admin",
    is_active: true,
    preset: "custom",
    permissions: [],
    current_password: "",
  });
  const [manageErrors, setManageErrors] = useState({});
  const [manageErrorMsg, setManageErrorMsg] = useState("");
  const [manageSaving, setManageSaving] = useState(false);

  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let active = true;
    getAdmins({ page, per_page: 15 })
      .then((res) => {
        if (!active) return;
        setAdmins(Array.isArray(res?.data) ? res.data : []);
        if (res?.meta) setMeta(res.meta);
        setError("");
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load administrator accounts.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [page, reloadTick]);

  function openCreateModal() {
    setCreateForm({
      first_name: "",
      middle_name: "",
      last_name: "",
      name_extension: "",
      email: "",
      use_manual_password: false,
      password: "",
      role: "admin",
      preset: "operations_manager",
      permissions: ["volunteer_approvals", "operation_management", "attendance_confirmation"],
      current_password: "",
    });
    setCreateErrors({});
    setCreateErrorMsg("");
    setCreateOpen(true);
  }

  function applyCreatePreset(presetId) {
    const preset = RBAC_PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    setCreateForm((prev) => ({
      ...prev,
      preset: preset.id,
      role: preset.id === "custom" ? prev.role : preset.role,
      permissions: preset.permissions ? [...preset.permissions] : prev.permissions,
    }));
  }

  function toggleCreatePermission(key) {
    setCreateForm((prev) => {
      if (isPresetLocked(prev.preset)) return prev;
      const exists = prev.permissions.includes(key);
      const nextPerms = exists ? prev.permissions.filter((p) => p !== key) : [...prev.permissions, key];
      return {
        ...prev,
        role: "admin",
        permissions: nextPerms,
      };
    });
  }

  async function handleCreateSubmit(event) {
    event.preventDefault();
    setCreateErrors({});
    setCreateErrorMsg("");

    const errors = {};
    if (!createForm.first_name.trim()) errors.first_name = "First name is required.";
    if (!createForm.last_name.trim()) errors.last_name = "Last name is required.";
    if (!createForm.email.trim()) errors.email = "Email address is required.";
    if (createForm.use_manual_password) {
      const pwErr = validatePassword(createForm.password);
      if (pwErr) errors.password = pwErr;
    }
    if (createForm.role === "admin" && createForm.permissions.length === 0) {
      setCreateErrorMsg("Select at least one permission or choose a preset.");
      return;
    }
    if (createForm.role === "superadmin" && !createForm.current_password) {
      errors.current_password = "Confirm your password to provision a Superadmin account.";
    }

    if (Object.keys(errors).length) {
      setCreateErrors(errors);
      return;
    }

    const fullName = composeFullName(createForm);
    setCreateSaving(true);
    try {
      const res = await createAdmin({
        name: fullName,
        first_name: createForm.first_name.trim(),
        middle_name: createForm.middle_name.trim(),
        last_name: createForm.last_name.trim(),
        name_extension: createForm.name_extension.trim(),
        email: createForm.email.trim(),
        password: createForm.use_manual_password ? createForm.password : "",
        role: createForm.role,
        rbac_preset: createForm.preset,
        permissions: createForm.role === "superadmin" ? ALL_PERMISSION_KEYS : createForm.permissions,
        current_password: createForm.role === "superadmin" ? createForm.current_password : undefined,
      });
      const msg = res?.message || `Administrator account created for ${fullName}; credentials sent via email.`;
      setNotice(msg);
      showToast({ message: msg, variant: "success" });
      setCreateOpen(false);
      setLoading(true);
      setReloadTick((t) => t + 1);
    } catch (err) {
      if (err?.errors) {
        const mapped = {};
        Object.entries(err.errors).forEach(([k, v]) => {
          mapped[k] = Array.isArray(v) ? v[0] : String(v);
        });
        setCreateErrors(mapped);
      }
      setCreateErrorMsg(err instanceof Error ? err.message : "Failed to create administrator.");
    } finally {
      setCreateSaving(false);
    }
  }

  function openManageModal(admin) {
    const perms = admin.role === "superadmin" ? [...ALL_PERMISSION_KEYS] : [...(admin.permissions || [])];
    const parsed = splitFullName(admin.name);
    setManageTarget(admin);
    setManageForm({
      first_name: admin.first_name || parsed.first_name,
      middle_name: admin.middle_name || parsed.middle_name,
      last_name: admin.last_name || parsed.last_name,
      name_extension: admin.name_extension || parsed.name_extension,
      role: admin.role,
      is_active: admin.is_active !== false,
      preset: admin.rbac_preset || detectPreset(admin.role, perms),
      permissions: perms,
      current_password: "",
    });
    setManageErrors({});
    setManageErrorMsg("");
  }

  function applyManagePreset(presetId) {
    const preset = RBAC_PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    setManageForm((prev) => ({
      ...prev,
      preset: preset.id,
      role: preset.id === "custom" ? prev.role : preset.role,
      permissions: preset.permissions ? [...preset.permissions] : prev.permissions,
    }));
  }

  function toggleManagePermission(key) {
    setManageForm((prev) => {
      if (isPresetLocked(prev.preset)) return prev;
      const exists = prev.permissions.includes(key);
      const nextPerms = exists ? prev.permissions.filter((p) => p !== key) : [...prev.permissions, key];
      return {
        ...prev,
        role: "admin",
        permissions: nextPerms,
      };
    });
  }

  const managePrivilegeChanged = (() => {
    if (!manageTarget) return false;
    if (manageForm.role !== manageTarget.role) return true;
    const origPerms = (
      manageTarget.role === "superadmin" ? ALL_PERMISSION_KEYS : manageTarget.permissions || []
    )
      .slice()
      .sort()
      .join(",");
    const nextPerms = (
      manageForm.role === "superadmin" ? ALL_PERMISSION_KEYS : manageForm.permissions || []
    )
      .slice()
      .sort()
      .join(",");
    return origPerms !== nextPerms;
  })();

  async function handleManageSubmit(event) {
    event.preventDefault();
    if (!manageTarget) return;
    setManageErrors({});
    setManageErrorMsg("");

    const errors = {};
    if (!manageForm.first_name.trim()) errors.first_name = "First name is required.";
    if (!manageForm.last_name.trim()) errors.last_name = "Last name is required.";
    if (managePrivilegeChanged && !manageForm.current_password) {
      errors.current_password = "Re-enter your Superadmin password to confirm role or permission changes.";
    }
    if (Object.keys(errors).length) {
      setManageErrors(errors);
      setManageErrorMsg(Object.values(errors)[0]);
      return;
    }

    const fullName = composeFullName(manageForm);
    setManageSaving(true);
    try {
      const payload = {
        name: fullName,
        first_name: manageForm.first_name.trim(),
        middle_name: manageForm.middle_name.trim(),
        last_name: manageForm.last_name.trim(),
        name_extension: manageForm.name_extension.trim(),
        role: manageForm.role,
        rbac_preset: manageForm.preset,
        is_active: manageForm.is_active,
        permissions: manageForm.role === "superadmin" ? ALL_PERMISSION_KEYS : manageForm.permissions,
      };
      if (managePrivilegeChanged && manageForm.current_password) {
        payload.current_password = manageForm.current_password;
      }
      await updateAdmin(manageTarget.id, payload);
      const msg = `Updated access for ${fullName}.`;
      setNotice(msg);
      showToast({ message: msg, variant: "success" });
      setManageTarget(null);
      setLoading(true);
      setReloadTick((t) => t + 1);
    } catch (err) {
      let firstFieldError = "";
      if (err?.errors) {
        const mapped = {};
        Object.entries(err.errors).forEach(([k, v]) => {
          mapped[k] = Array.isArray(v) ? v[0] : String(v);
        });
        setManageErrors(mapped);
        firstFieldError = Object.values(mapped)[0] || "";
      }
      setManageErrorMsg(
        firstFieldError || (err instanceof Error ? err.message : "Failed to update administrator access."),
      );
    } finally {
      setManageSaving(false);
    }
  }

  const columns = [
    {
      key: "name",
      label: "ADMINISTRATOR",
      render: (_, row) => (
        <div className={styles.adminCell}>
          <span className={styles.avatar}>{getInitials(row.name)}</span>
          <div>
            <strong>{row.name}</strong>
            <small>{row.email}</small>
          </div>
        </div>
      ),
    },
    {
      key: "role",
      label: "ROLE",
      render: (val) => (
        <Badge variant={val === "superadmin" ? "primary" : "neutral"}>
          {val === "superadmin" ? "Superadmin" : "Admin"}
        </Badge>
      ),
    },
    {
      key: "permissions",
      label: "PERMISSIONS",
      render: (perms, row) => (
        <span className={styles.mutedText}>
          {row.role === "superadmin" ? "All permissions" : `${(perms || []).length} assigned`}
        </span>
      ),
    },
    {
      key: "is_active",
      label: "STATUS",
      render: (active) => (
        <Badge variant={active !== false ? "success" : "danger"}>
          {active !== false ? "Active" : "Disabled"}
        </Badge>
      ),
    },
    {
      key: "actions",
      label: "ACTIONS",
      render: (_, row) => (
        <Button size="small" variant="secondary" onClick={() => openManageModal(row)}>
          Manage access
        </Button>
      ),
    },
  ];

  return (
    <div className={styles.page}>
      <div className={styles.headerRow}>
        <div>
          <h1>Roles &amp; permissions</h1>
          <p>Superadmin controls for administrator accounts and access privileges.</p>
        </div>
        <Button
          leadingIcon={<Icon name="plus" className={styles.btnIcon} />}
          onClick={openCreateModal}
        >
          Create admin
        </Button>
      </div>

      {notice && (
        <div className={styles.notice} role="status">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice("")} aria-label="Dismiss notice">×</button>
        </div>
      )}

      {error && (
        <div className={styles.errorBanner} role="alert">
          {error}
        </div>
      )}

      <Card title="Access matrix" subtitle="Effective platform privileges by role">
        <div className={styles.matrixWrap}>
          <table className={styles.matrix}>
            <thead>
              <tr>
                <th>PERMISSION</th>
                <th>KEY</th>
                <th>SUPERADMIN</th>
                <th>ADMIN</th>
              </tr>
            </thead>
            <tbody>
              {PERMISSIONS.map((perm) => (
                <tr key={perm.key}>
                  <td><strong>{perm.label}</strong></td>
                  <td><code className={styles.permCode}>{perm.key}</code></td>
                  <td><span className={styles.fullAccess}>✓ Full access</span></td>
                  <td><span className={styles.configurable}>✓ Configurable</span></td>
                </tr>
              ))}
              <tr>
                <td><strong>Admin &amp; RBAC management</strong></td>
                <td><code className={styles.permCode}>superadmin_only</code></td>
                <td><span className={styles.fullAccess}>✓ Full access</span></td>
                <td><span className={styles.noAccess}>No access</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Administrator accounts" subtitle={`${meta.total} users provisioned`}>
        <Table
          columns={columns}
          rows={admins}
          emptyMessage={loading ? "Loading administrators…" : "No administrator accounts found."}
        />
        {meta.last_page > 1 && (
          <div className={styles.pagination}>
            <span className={styles.mutedText}>
              Page {meta.page} of {meta.last_page} ({meta.total} total)
            </span>
            <div className={styles.pageButtons}>
              <Button size="small" variant="secondary" disabled={meta.page <= 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              <Button size="small" variant="secondary" disabled={meta.page >= meta.last_page} onClick={() => setPage((p) => p + 1)}>
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Create Admin Modal */}
      <Modal
        open={createOpen}
        onClose={() => !createSaving && setCreateOpen(false)}
        title="Create administrator account"
        subtitle="Provision a new Barangay Santolan administrator account."
        icon={<Icon name="access" />}
        size="wide"
      >
        <form className={styles.modalForm} onSubmit={handleCreateSubmit} noValidate>
          {createErrorMsg && <div className={styles.errorBanner} role="alert">{createErrorMsg}</div>}

          <div className={styles.twoCol}>
            <Input
              label="First name"
              placeholder="Pedro"
              value={createForm.first_name}
              onChange={(event) => setCreateForm((prev) => ({ ...prev, first_name: event.target.value }))}
              error={createErrors.first_name}
            />
            <Input
              label="Last name"
              placeholder="Reyes"
              value={createForm.last_name}
              onChange={(event) => setCreateForm((prev) => ({ ...prev, last_name: event.target.value }))}
              error={createErrors.last_name}
            />
          </div>

          <div className={styles.twoCol}>
            <Input
              label="Middle name (optional)"
              placeholder="Santos"
              value={createForm.middle_name}
              onChange={(event) => setCreateForm((prev) => ({ ...prev, middle_name: event.target.value }))}
              error={createErrors.middle_name}
            />
            <Input
              label="Suffix (optional)"
              placeholder="Jr., Sr., III"
              value={createForm.name_extension}
              onChange={(event) => setCreateForm((prev) => ({ ...prev, name_extension: event.target.value }))}
              error={createErrors.name_extension}
            />
          </div>

          <Input
            label="Gmail / Email address"
            type="email"
            placeholder="pedro.reyes@gmail.com"
            value={createForm.email}
            onChange={(event) => setCreateForm((prev) => ({ ...prev, email: event.target.value }))}
            error={createErrors.email}
          />

          <div className={styles.emailNoticeBox}>
            <label className={styles.toggleRow}>
              <input
                type="checkbox"
                checked={createForm.use_manual_password}
                onChange={(event) =>
                  setCreateForm((prev) => ({ ...prev, use_manual_password: event.target.checked, password: "" }))
                }
              />
              <span>Set temporary password manually instead of auto-generating via Brevo/Gmail</span>
            </label>
            {!createForm.use_manual_password ? (
              <p className={styles.helperText}>
                A random temporary password and verification instructions will be emailed directly to the administrator&apos;s Gmail (`must_change_password = true`).
              </p>
            ) : (
              <div>
                <Input
                  label="Temporary password"
                  type="password"
                  placeholder="Min. 8 characters with letters & numbers"
                  value={createForm.password}
                  onChange={(event) => setCreateForm((prev) => ({ ...prev, password: event.target.value }))}
                  error={createErrors.password}
                />
                <PasswordStrengthMeter password={createForm.password} />
              </div>
            )}
          </div>

          <div className={styles.twoCol}>
            <Select
              label="Role"
              value={createForm.role}
              options={[
                { value: "admin", label: "Administrator" },
                { value: "superadmin", label: "Superadmin" },
              ]}
              onChange={(event) => {
                const nextRole = event.target.value;
                setCreateForm((prev) => ({
                  ...prev,
                  role: nextRole,
                  preset: nextRole === "superadmin" ? "super_administrator" : "operations_manager",
                  permissions:
                    nextRole === "superadmin"
                      ? [...ALL_PERMISSION_KEYS]
                      : RBAC_PRESETS.find((p) => p.id === "operations_manager")?.permissions || [],
                }));
              }}
            />
            <Select
              label="RBAC preset"
              value={createForm.preset}
              options={RBAC_PRESETS.map((p) => ({ value: p.id, label: p.label }))}
              onChange={(event) => applyCreatePreset(event.target.value)}
            />
          </div>

          <div className={styles.permCard}>
            <div className={styles.permHeader}>
              <h4>Assigned permissions</h4>
              {isPresetLocked(createForm.preset) && (
                <span className={styles.lockedTag}>Locked to preset (select Custom to edit)</span>
              )}
            </div>
            <div className={styles.permGrid}>
              {PERMISSIONS.map((perm) => {
                const checked = createForm.role === "superadmin" || createForm.permissions.includes(perm.key);
                const locked = createForm.role === "superadmin" || isPresetLocked(createForm.preset);
                return (
                  <label
                    key={perm.key}
                    className={`${styles.permItem} ${checked ? styles.permItemChecked : ""} ${locked ? styles.permItemLocked : ""}`.trim()}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={locked}
                      onChange={() => toggleCreatePermission(perm.key)}
                    />
                    <span>
                      <strong>{perm.label}</strong>
                      <small>{perm.key}</small>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {createForm.role === "superadmin" && (
            <div className={styles.confirmPasswordBox}>
              <strong>Superadmin confirmation required</strong>
              <p>Re-enter your current password before creating a new Superadmin account.</p>
              <Input
                label="Your current password"
                type="password"
                autoComplete="current-password"
                placeholder="Enter your Superadmin password"
                value={createForm.current_password}
                onChange={(event) =>
                  setCreateForm((prev) => ({ ...prev, current_password: event.target.value }))
                }
                error={createErrors.current_password}
              />
            </div>
          )}

          <div className={styles.modalActions}>
            <Button variant="secondary" disabled={createSaving} onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createSaving}>
              {createSaving ? "Creating…" : "Create administrator"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Manage Access Modal */}
      <Modal
        open={Boolean(manageTarget)}
        onClose={() => !manageSaving && setManageTarget(null)}
        title={manageTarget ? `Manage ${manageTarget.name}` : "Manage access"}
        subtitle="Configure role, account status, and workspace permissions."
        icon={<Icon name="access" />}
        size="wide"
      >
        {manageTarget && (
          <form className={styles.modalForm} onSubmit={handleManageSubmit} noValidate>
            {manageErrorMsg && <div className={styles.errorBanner} role="alert">{manageErrorMsg}</div>}

            <div className={styles.twoCol}>
              <Input
                label="First name"
                value={manageForm.first_name}
                onChange={(event) => setManageForm((prev) => ({ ...prev, first_name: event.target.value }))}
                error={manageErrors.first_name}
              />
              <Input
                label="Last name"
                value={manageForm.last_name}
                onChange={(event) => setManageForm((prev) => ({ ...prev, last_name: event.target.value }))}
                error={manageErrors.last_name}
              />
            </div>

            <div className={styles.threeCol}>
              <Input
                label="Middle name (optional)"
                value={manageForm.middle_name}
                onChange={(event) => setManageForm((prev) => ({ ...prev, middle_name: event.target.value }))}
                error={manageErrors.middle_name}
              />
              <Input
                label="Suffix (optional)"
                value={manageForm.name_extension}
                onChange={(event) => setManageForm((prev) => ({ ...prev, name_extension: event.target.value }))}
                error={manageErrors.name_extension}
              />
              <Select
                label="Account status"
                value={manageForm.is_active ? "active" : "disabled"}
                options={[
                  { value: "active", label: "Active" },
                  { value: "disabled", label: "Disabled" },
                ]}
                onChange={(event) =>
                  setManageForm((prev) => ({ ...prev, is_active: event.target.value === "active" }))
                }
              />
            </div>

            <div className={styles.twoCol}>
              <Select
                label="Role"
                value={manageForm.role}
                options={[
                  { value: "admin", label: "Administrator" },
                  { value: "superadmin", label: "Superadmin" },
                ]}
                onChange={(event) => {
                  const nextRole = event.target.value;
                  setManageForm((prev) => ({
                    ...prev,
                    role: nextRole,
                    preset: nextRole === "superadmin" ? "super_administrator" : "custom",
                    permissions: nextRole === "superadmin" ? [...ALL_PERMISSION_KEYS] : prev.permissions,
                  }));
                }}
              />
              <Select
                label="RBAC preset"
                value={manageForm.preset}
                options={RBAC_PRESETS.map((p) => ({ value: p.id, label: p.label }))}
                onChange={(event) => applyManagePreset(event.target.value)}
              />
            </div>

            <div className={styles.permCard}>
              <div className={styles.permHeader}>
                <h4>Assigned permissions</h4>
                {isPresetLocked(manageForm.preset) && (
                  <span className={styles.lockedTag}>Locked to preset (select Custom to edit)</span>
                )}
              </div>
              <div className={styles.permGrid}>
                {PERMISSIONS.map((perm) => {
                  const checked = manageForm.role === "superadmin" || manageForm.permissions.includes(perm.key);
                  const locked = manageForm.role === "superadmin" || isPresetLocked(manageForm.preset);
                  return (
                    <label
                      key={perm.key}
                      className={`${styles.permItem} ${checked ? styles.permItemChecked : ""} ${locked ? styles.permItemLocked : ""}`.trim()}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={locked}
                        onChange={() => toggleManagePermission(perm.key)}
                      />
                      <span>
                        <strong>{perm.label}</strong>
                        <small>{perm.key}</small>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            {managePrivilegeChanged && (
              <div className={styles.confirmPasswordBox}>
                <strong>Confirm Superadmin password</strong>
                <p>
                  You are modifying this account&apos;s role or permissions. Re-enter your current password to confirm this privilege change.
                </p>
                <Input
                  label="Your current password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Enter your Superadmin password"
                  value={manageForm.current_password}
                  onChange={(event) =>
                    setManageForm((prev) => ({ ...prev, current_password: event.target.value }))
                  }
                  error={manageErrors.current_password}
                />
              </div>
            )}

            <div className={styles.modalActions}>
              <Button variant="secondary" disabled={manageSaving} onClick={() => setManageTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" loading={manageSaving}>
                {manageSaving ? "Updating…" : "Update access"}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
