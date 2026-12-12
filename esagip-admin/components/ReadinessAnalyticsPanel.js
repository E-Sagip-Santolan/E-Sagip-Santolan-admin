"use client";

import Badge from "@/components/Badge";
import Card from "@/components/Card";
import styles from "./ReadinessAnalyticsPanel.module.css";

const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function scoreTone(score) {
  if (score >= 75) return "success";
  if (score >= 55) return "warning";
  return "danger";
}

function pickFirstDefined(...values) {
  for (const val of values) {
    if (val !== undefined && val !== null && val !== "") return val;
  }
  return undefined;
}

function formatMonthLabel(raw) {
  const str = String(raw || "").trim();
  const ymMatch = str.match(/^\d{4}-(\d{2})$/);
  if (ymMatch) {
    const idx = Number(ymMatch[1]) - 1;
    if (idx >= 0 && idx < 12) return SHORT_MONTHS[idx];
  }
  return str;
}

export default function ReadinessAnalyticsPanel({ analytics, loading = false }) {
  if (loading && !analytics) {
    return (
      <Card
        title="Seasonal Pattern & Volunteer Readiness Analytics"
        subtitle="Loading readiness score, weather triggers, and monthly flood/fire trends…"
      >
        <p className={styles.loadingText}>Computing community readiness metrics…</p>
      </Card>
    );
  }

  if (!analytics) return null;

  const score = Number(
    pickFirstDefined(
      analytics.readiness_score,
      analytics.readiness_index,
      analytics.score,
      analytics.readiness?.score,
      analytics.summary?.readiness_score,
      0,
    ),
  );
  const readinessLevel = String(
    pickFirstDefined(
      analytics.readiness_level,
      analytics.level,
      analytics.readiness?.level,
      analytics.status,
      "Active",
    ),
  );
  const standbyCount = Number(
    pickFirstDefined(
      analytics.standby_volunteers,
      analytics.standby_count,
      analytics.standby?.ready,
      analytics.volunteers?.standby,
      analytics.summary?.standby_volunteers,
      0,
    ),
  );
  const approvedCount = Number(
    pickFirstDefined(
      analytics.approved_volunteers,
      analytics.total_approved,
      analytics.total_volunteers,
      analytics.standby?.total,
      analytics.volunteers?.approved,
      analytics.summary?.approved_volunteers,
      0,
    ),
  );
  const openUrgentHazards = Number(
    pickFirstDefined(
      analytics.open_urgent_hazards,
      analytics.urgent_hazards_count,
      analytics.open_hazards,
      analytics.hazards?.urgent,
      analytics.summary?.open_urgent_hazards,
      0,
    ),
  );

  const weather = analytics.weather || analytics.live_weather || analytics.forecast || {};
  const tempC = pickFirstDefined(
    weather.temp_c,
    weather.temperature_c,
    weather.temperature,
    weather.temperature_2m,
    weather.current?.temperature_2m,
  );
  const precipMm = pickFirstDefined(
    weather.precipitation_mm,
    weather.rain_mm,
    weather.rainfall_mm,
    weather.precipitation,
    weather.current?.precipitation,
  );
  const weatherCondition = String(
    pickFirstDefined(
      weather.condition,
      weather.summary,
      weather.weather_label,
      weather.description,
      "Monitoring local forecast",
    ),
  );
  const floodRisk = String(
    pickFirstDefined(
      weather.rainfall_risk,
      weather.flood_risk,
      analytics.flood_risk,
      analytics.seasonal_risk?.flood,
      "Low",
    ),
  );
  const fireRisk = String(
    pickFirstDefined(
      weather.fire_risk,
      analytics.fire_risk,
      analytics.seasonal_risk?.fire,
      "Low",
    ),
  );

  const trends = (Array.isArray(analytics.monthly_trends) ? analytics.monthly_trends : []).map((row, idx) => ({
    key: row.month || row.label || `m-${idx}`,
    rawMonth: row.month || row.label || "",
    label: formatMonthLabel(row.month || row.label || ""),
    flood: Number(pickFirstDefined(row.flood, row.flood_count, row.flood_ops, row.flood_operations, 0)),
    fire: Number(pickFirstDefined(row.fire, row.fire_count, row.fire_ops, row.fire_operations, 0)),
  }));
  const preAlerts = Array.isArray(analytics.pre_alerts) ? analytics.pre_alerts : [];
  const skillGaps = (Array.isArray(analytics.skill_gaps) ? analytics.skill_gaps : []).map((gap, idx) => {
    const skillName = String(
      pickFirstDefined(gap.skill, gap.skill_name, gap.name, gap.label, `Skill #${gap.skill_id ?? gap.id ?? idx + 1}`),
    );
    const standby = Number(
      pickFirstDefined(
        gap.standby,
        gap.standby_count,
        gap.available_count,
        gap.available,
        gap.current,
        gap.volunteer_count,
        gap.count,
        0,
      ),
    );
    const recommended = pickFirstDefined(
      gap.recommended,
      gap.recommended_count,
      gap.target,
      gap.required,
      gap.min_recommended,
      gap.needed,
      gap.threshold,
    );
    const tone =
      gap.status === "low" ||
      gap.severity === "high" ||
      gap.severity === "critical" ||
      (recommended !== undefined && standby < Number(recommended))
        ? "danger"
        : "warning";
    return {
      key: gap.skill_id ?? gap.id ?? `${skillName}-${idx}`,
      skillName,
      standby,
      recommended: recommended !== undefined ? Number(recommended) : null,
      tone,
    };
  });

  const maxTrend = Math.max(
    1,
    ...trends.map((item) => Math.max(item.flood, item.fire)),
  );

  return (
    <Card
      title="Seasonal Pattern & Volunteer Readiness Analytics"
      subtitle="Live weather risk, historical flood/fire cycles, standby coverage, and automated pre-alerts"
      action={
        <Badge variant={scoreTone(score)}>
          Readiness Index: {score}/100 · {readinessLevel}
        </Badge>
      }
    >
      <div className={styles.topStrip}>
        <div className={styles.statBox}>
          <span>Standby volunteers</span>
          <strong>
            {standbyCount} / {approvedCount}
          </strong>
          <small>Ready for dispatch</small>
        </div>
        <div className={styles.statBox}>
          <span>Weather ({weather.source || "Open-Meteo"})</span>
          <strong>
            {tempC !== undefined ? `${tempC}°C` : "—"} ·{" "}
            {precipMm !== undefined ? `${precipMm} mm` : "Clear"}
          </strong>
          <small>{weatherCondition}</small>
        </div>
        <div className={styles.statBox}>
          <span>Seasonal risk</span>
          <strong>
            Flood: {floodRisk} · Fire: {fireRisk}
          </strong>
          <small>{openUrgentHazards} open urgent hazard reports</small>
        </div>
      </div>

      <div className={styles.mainGrid}>
        <div className={styles.chartCard}>
          <div className={styles.chartHeader}>
            <strong>12-Month Flood vs. Fire Pattern</strong>
            <div className={styles.legend}>
              <span><i className={styles.floodDot} />Flood</span>
              <span><i className={styles.fireDot} />Fire</span>
            </div>
          </div>
          <div className={styles.barsWrap} role="img" aria-label="Monthly flood and fire trend bar chart">
            {trends.map((row) => {
              const floodH = Math.round((row.flood / maxTrend) * 100);
              const fireH = Math.round((row.fire / maxTrend) * 100);
              return (
                <div key={row.key} className={styles.barGroup} title={`${row.rawMonth}: Flood ${row.flood}, Fire ${row.fire}`}>
                  <div className={styles.barPair}>
                    <span className={`${styles.bar} ${styles.floodBar}`} style={{ height: `${Math.max(floodH, row.flood > 0 ? 8 : 3)}%` }} />
                    <span className={`${styles.bar} ${styles.fireBar}`} style={{ height: `${Math.max(fireH, row.fire > 0 ? 8 : 3)}%` }} />
                  </div>
                  <small>{row.label}</small>
                </div>
              );
            })}
          </div>
        </div>

        <div className={styles.alertsCol}>
          {preAlerts.length > 0 && (
            <div className={styles.subBlock}>
              <strong>Automated Pre-Alerts</strong>
              <ul className={styles.alertList}>
                {preAlerts.map((alert, idx) => (
                  <li
                    key={alert.id || alert.title || idx}
                    className={`${styles.alertItem} ${alert.severity === "warning" || alert.level === "warning" ? styles.alertWarn : styles.alertInfo}`}
                  >
                    <strong>{alert.title || alert.label || alert.type || "Readiness Pre-Alert"}</strong>
                    <p>{alert.message || alert.body || alert.description || ""}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {skillGaps.length > 0 && (
            <div className={styles.subBlock}>
              <strong>Skill-Gap Coverage</strong>
              <div className={styles.gapList}>
                {skillGaps.map((gap) => (
                  <div key={gap.key} className={styles.gapRow}>
                    <span>{gap.skillName}</span>
                    <Badge variant={gap.tone}>
                      {gap.recommended !== null
                        ? `${gap.standby}/${gap.recommended} standby`
                        : `${gap.standby} standby`}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
