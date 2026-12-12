"use client";

import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import Badge from "@/components/Badge";
import Button from "@/components/Button";
import Card from "@/components/Card";
import Icon from "@/components/Icon";
import NoAccess from "@/components/NoAccess";
import Select from "@/components/Select";
import Table from "@/components/Table";
import {
  downloadOperationsCsv,
  downloadRosterCsv,
  getOperationPerformance,
  getPrintableRoster,
} from "@/lib/api";
import { can } from "@/lib/auth";
import { formatAvailability, formatDateTime } from "@/lib/rbac";
import styles from "./page.module.css";

function getStatusBadge(status) {
  switch (status) {
    case "ongoing":
      return { label: "Ongoing", variant: "primary" };
    case "completed":
      return { label: "Completed", variant: "success" };
    case "cancelled":
      return { label: "Cancelled", variant: "danger" };
    default:
      return { label: "Scheduled", variant: "warning" };
  }
}

export default function ReportsPage() {
  const { user } = useAuth();
  const hasAccess = can("reports_exports", user);

  const [operations, setOperations] = useState([]);
  const [roster, setRoster] = useState([]);
  const [loading, setLoading] = useState(true);
  const [rosterLoading, setRosterLoading] = useState(true);
  const [rosterExpanded, setRosterExpanded] = useState(true);
  const [opsExpanded, setOpsExpanded] = useState(true);
  const [rosterAvailabilityFilter, setRosterAvailabilityFilter] = useState("");
  const [rosterAreaFilter, setRosterAreaFilter] = useState("");
  const [opStatusFilter, setOpStatusFilter] = useState("");
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [exporting, setExporting] = useState("");
  const [printedAt, setPrintedAt] = useState("");

  useEffect(() => {
    if (!hasAccess) return undefined;
    let active = true;
    (async () => {
      try {
        const [opsRes, rosterRes] = await Promise.all([
          getOperationPerformance(),
          getPrintableRoster().catch(() => null),
        ]);
        if (!active) return;
        setOperations(opsRes?.data || []);
        if (rosterRes?.data) {
          setRoster(rosterRes.data);
        }
        setError("");
      } catch (err) {
        if (active) {
          setError(err?.message || "Unable to load operation performance report.");
        }
      } finally {
        if (active) {
          setLoading(false);
          setRosterLoading(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [hasAccess]);

  const rosterAreaOptions = useMemo(() => {
    const areas = Array.from(
      new Set(roster.map((v) => String(v.address_area || "").trim()).filter(Boolean)),
    ).sort();
    return [{ value: "", label: "All Santolan areas" }, ...areas.map((a) => ({ value: a, label: a }))];
  }, [roster]);

  const filteredRoster = useMemo(() => {
    return roster.filter((v) => {
      if (rosterAvailabilityFilter && String(v.availability || "").toLowerCase() !== rosterAvailabilityFilter) {
        return false;
      }
      if (rosterAreaFilter && String(v.address_area || "").trim() !== rosterAreaFilter) {
        return false;
      }
      return true;
    });
  }, [roster, rosterAvailabilityFilter, rosterAreaFilter]);

  const filteredOperations = useMemo(() => {
    return operations.filter((op) => {
      if (!opStatusFilter) return true;
      return String(op.display_status || op.status || "").toLowerCase() === opStatusFilter;
    });
  }, [operations, opStatusFilter]);

  if (!hasAccess) {
    return (
      <NoAccess
        title="Reports & exports restricted"
        description="Your account does not have the reports_exports permission required to view operational reports or export CSV files."
      />
    );
  }

  async function handleExportRoster() {
    setExporting("roster");
    setFeedback(null);
    try {
      const { filename } = await downloadRosterCsv();
      setFeedback({ type: "success", text: `Downloaded ${filename}.` });
    } catch (err) {
      setFeedback({ type: "error", text: err?.message || "Failed to export volunteer roster CSV." });
    } finally {
      setExporting("");
    }
  }

  async function handleExportOperations() {
    setExporting("operations");
    setFeedback(null);
    try {
      const { filename } = await downloadOperationsCsv();
      setFeedback({ type: "success", text: `Downloaded ${filename}.` });
    } catch (err) {
      setFeedback({ type: "error", text: err?.message || "Failed to export operations CSV." });
    } finally {
      setExporting("");
    }
  }

  async function handlePrintRoster() {
    setFeedback(null);
    setRosterLoading(true);
    try {
      const response = await getPrintableRoster();
      setRoster(response?.data || []);
      setPrintedAt(new Date().toISOString());
      window.setTimeout(() => {
        window.print();
      }, 150);
    } catch (err) {
      setFeedback({ type: "error", text: err?.message || "Unable to prepare printable volunteer roster." });
    } finally {
      setRosterLoading(false);
    }
  }

  const columns = [
    {
      key: "title",
      label: "Operation",
      render: (value) => <strong className={styles.opTitle}>{value}</strong>,
    },
    {
      key: "display_status",
      label: "Status",
      render: (value, row) => {
        const badge = getStatusBadge(value || row.status);
        return <Badge variant={badge.variant}>{badge.label}</Badge>;
      },
    },
    {
      key: "signed_up",
      label: "Signed up",
      render: (value) => <span>{value ?? 0}</span>,
    },
    {
      key: "capacity",
      label: "Capacity",
      render: (value) => <span>{value ?? 0}</span>,
    },
    {
      key: "fill_rate",
      label: "Fill rate",
      render: (value) => {
        const pct = Math.min(100, Math.max(0, Number(value) || 0));
        return (
          <div className={styles.fillCell}>
            <div className={styles.fillTrack} aria-hidden="true">
              <i style={{ width: `${pct}%` }} />
            </div>
            <span className={styles.fillPct}>{pct}%</span>
          </div>
        );
      },
    },
  ];

  const rosterColumns = [
    {
      key: "name",
      label: "Volunteer",
      render: (value, row) => (
        <div>
          <strong className={styles.opTitle}>{value}</strong>
          {row.email && <div className={styles.subText}>{row.email}</div>}
        </div>
      ),
    },
    {
      key: "contact_number",
      label: "Contact",
      render: (value) => <span>{value || "—"}</span>,
    },
    {
      key: "address_area",
      label: "Zone / Area",
      render: (value) => <span>{value || "—"}</span>,
    },
    {
      key: "availability",
      label: "Availability",
      render: (value) => {
        const norm = String(value || "").toLowerCase();
        const variant = norm === "available" ? "success" : norm === "on_operation" ? "primary" : "neutral";
        return <Badge variant={variant}>{formatAvailability(value)}</Badge>;
      },
    },
    {
      key: "skills",
      label: "Skills",
      render: (value) => <span className={styles.subText}>{value || "—"}</span>,
    },
  ];

  const availableCount = roster.filter((v) => String(v.availability || "").toLowerCase() === "available").length;
  const onOpCount = roster.filter((v) => String(v.availability || "").toLowerCase() === "on_operation").length;

  return (
    <div className={styles.page}>
      <div className={styles.screenOnly}>
        <div className={styles.headerRow}>
          <div>
            <h1>Roster and reports</h1>
            <p>Review active volunteer rosters, operation fill rates, and export official CSV reports.</p>
          </div>
          <Button
            variant="secondary"
            leadingIcon={<Icon name="printer" className={styles.btnIcon} />}
            onClick={handlePrintRoster}
            disabled={rosterLoading}
          >
            {rosterLoading ? "Preparing roster…" : "Print roster"}
          </Button>
        </div>

        {feedback && (
          <div
            className={`${styles.feedback} ${feedback.type === "error" ? styles.feedbackError : styles.feedbackSuccess}`}
            role="status"
          >
            <span>{feedback.text}</span>
            <button type="button" onClick={() => setFeedback(null)} aria-label="Dismiss message">×</button>
          </div>
        )}

        {error && (
          <div className={`${styles.feedback} ${styles.feedbackError}`} role="alert">
            <span>{error}</span>
          </div>
        )}

        <div className={styles.exportStack}>
          <Card className={styles.exportCard}>
            <div className={styles.exportRow}>
              <span className={`${styles.exportIcon} ${styles.blue}`} aria-hidden="true">
                <Icon name="users" />
              </span>
              <div className={styles.exportCopy}>
                <h2>Active volunteer roster ({filteredRoster.length})</h2>
                <p>Approved, active volunteers with contact details, Santolan zone, availability, skills, and training.</p>
              </div>
              <div className={styles.exportActions}>
                <Button
                  variant="secondary"
                  size="small"
                  aria-expanded={rosterExpanded}
                  onClick={() => setRosterExpanded((prev) => !prev)}
                >
                  {rosterExpanded ? "Hide list ▴" : "Show list ▾"}
                </Button>
                <Button
                  variant="secondary"
                  size="small"
                  leadingIcon={<Icon name="printer" className={styles.btnIcon} />}
                  onClick={handlePrintRoster}
                  disabled={rosterLoading}
                >
                  Print roster
                </Button>
                <Button
                  size="small"
                  leadingIcon={<Icon name="download" className={styles.btnIcon} />}
                  onClick={handleExportRoster}
                  disabled={exporting === "roster"}
                >
                  {exporting === "roster" ? "Exporting…" : "Export CSV"}
                </Button>
              </div>
            </div>

            {rosterExpanded && (
              <div className={styles.dropdownBody}>
                <div className={styles.dropdownFilters}>
                  <Select
                    aria-label="Filter roster by area"
                    options={rosterAreaOptions}
                    value={rosterAreaFilter}
                    onChange={(event) => setRosterAreaFilter(event.target.value)}
                  />
                  <Select
                    aria-label="Filter roster by availability"
                    options={[
                      { value: "", label: "All availability" },
                      { value: "available", label: "Available" },
                      { value: "on_operation", label: "On operation" },
                      { value: "unavailable", label: "Unavailable" },
                    ]}
                    value={rosterAvailabilityFilter}
                    onChange={(event) => setRosterAvailabilityFilter(event.target.value)}
                  />
                </div>
                {rosterLoading && roster.length === 0 ? (
                  <p className={styles.loadingState}>Loading active volunteer roster…</p>
                ) : (
                  <Table
                    columns={rosterColumns}
                    rows={filteredRoster}
                    emptyMessage="No active volunteers match the selected filters."
                  />
                )}
              </div>
            )}
          </Card>

          <Card className={styles.exportCard}>
            <div className={styles.exportRow}>
              <span className={`${styles.exportIcon} ${styles.orange}`} aria-hidden="true">
                <Icon name="reports" />
              </span>
              <div className={styles.exportCopy}>
                <h2>Operation report ({filteredOperations.length})</h2>
                <p>All operations with location, schedule, slot capacity, active sign-ups, confirmed attendance, and fill rates.</p>
              </div>
              <div className={styles.exportActions}>
                <Button
                  variant="secondary"
                  size="small"
                  aria-expanded={opsExpanded}
                  onClick={() => setOpsExpanded((prev) => !prev)}
                >
                  {opsExpanded ? "Hide list ▴" : "Show list ▾"}
                </Button>
                <Button
                  size="small"
                  leadingIcon={<Icon name="download" className={styles.btnIcon} />}
                  onClick={handleExportOperations}
                  disabled={exporting === "operations"}
                >
                  {exporting === "operations" ? "Exporting…" : "Export CSV"}
                </Button>
              </div>
            </div>

            {opsExpanded && (
              <div className={styles.dropdownBody}>
                <div className={styles.dropdownFilters}>
                  <Select
                    aria-label="Filter operation report by status"
                    options={[
                      { value: "", label: "All operation statuses" },
                      { value: "ongoing", label: "Ongoing" },
                      { value: "scheduled", label: "Scheduled" },
                      { value: "completed", label: "Completed" },
                      { value: "cancelled", label: "Cancelled" },
                    ]}
                    value={opStatusFilter}
                    onChange={(event) => setOpStatusFilter(event.target.value)}
                  />
                </div>
                {loading ? (
                  <p className={styles.loadingState}>Loading operation performance…</p>
                ) : (
                  <Table
                    columns={columns}
                    rows={filteredOperations}
                    emptyMessage="No operations match the selected status filter."
                  />
                )}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Printable Official Volunteer Roster (shown on window.print()) */}
      <section className={styles.printSheet} aria-label="Printable Active Volunteer Roster">
        <header className={styles.printHeader}>
          <div>
            <p className={styles.printEyebrow}>REPUBLIC OF THE PHILIPPINES · BARANGAY SANTOLAN BDRRMC, PASIG CITY</p>
            <h1 className={styles.printTitle}>Active Volunteer Roster</h1>
            <p className={styles.printSub}>E-Sagip Volunteer Coordination Portal — Official Approved Volunteers Directory</p>
          </div>
          <div className={styles.printMeta}>
            <div><strong>Generated:</strong> {formatDateTime(printedAt || new Date().toISOString())}</div>
            <div><strong>Prepared by:</strong> {user?.name || "BDRRMC Administrator"}</div>
            <div><strong>Total Approved:</strong> {roster.length} volunteer{roster.length === 1 ? "" : "s"}</div>
          </div>
        </header>

        <div className={styles.printSummaryGrid}>
          <div>
            <span>APPROVED VOLUNTEERS</span>
            <strong>{roster.length}</strong>
          </div>
          <div>
            <span>AVAILABLE NOW</span>
            <strong>{availableCount}</strong>
          </div>
          <div>
            <span>ON OPERATION</span>
            <strong>{onOpCount}</strong>
          </div>
          <div>
            <span>REPORT SCOPE</span>
            <strong>Barangay Santolan</strong>
          </div>
        </div>

        <table className={styles.printTable}>
          <thead>
            <tr>
              <th>#</th>
              <th>Volunteer Name</th>
              <th>Contact</th>
              <th>Address / Zone</th>
              <th>Availability</th>
              <th>Verified Skills</th>
              <th>Training</th>
            </tr>
          </thead>
          <tbody>
            {roster.length === 0 ? (
              <tr>
                <td colSpan={7} className={styles.printEmpty}>No approved volunteers found.</td>
              </tr>
            ) : (
              roster.map((row, idx) => (
                <tr key={row.id ?? idx}>
                  <td>{String(idx + 1).padStart(2, "0")}</td>
                  <td>
                    <strong>{row.name}</strong>
                    {row.email && <div className={styles.printEmail}>{row.email}</div>}
                  </td>
                  <td>{row.contact_number || "—"}</td>
                  <td>{row.address_area || "—"}</td>
                  <td>{formatAvailability(row.availability)}</td>
                  <td>{row.skills || "—"}</td>
                  <td>{row.training || "—"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        <footer className={styles.printFooter}>
          <div>
            <span>Prepared by:</span>
            <div className={styles.sigLine} />
            <strong>{user?.name || "BDRRMC Administrator"}</strong>
          </div>
          <div>
            <span>Verified by:</span>
            <div className={styles.sigLine} />
            <strong>Punong Barangay / DRRM Officer</strong>
          </div>
          <div>
            <span>Document Control:</span>
            <div className={styles.sigLine} />
            <strong>Confidential — Authorized BDRRMC Use Only</strong>
          </div>
        </footer>
      </section>
    </div>
  );
}
