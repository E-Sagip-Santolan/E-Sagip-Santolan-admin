"use client";

import Badge from "@/components/Badge";
import Card from "@/components/Card";
import styles from "./ReadinessAnalyticsPanel.module.css";

function scoreTone(score) {
  if (score >= 75) return "success";
  if (score >= 55) return "warning";
  return "danger";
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

  const score = Number(analytics.readiness_score ?? 0);
  const weather = analytics.weather || {};
  const trends = Array.isArray(analytics.monthly_trends) ? analytics.monthly_trends : [];
  const preAlerts = Array.isArray(analytics.pre_alerts) ? analytics.pre_alerts : [];
  const skillGaps = Array.isArray(analytics.skill_gaps) ? analytics.skill_gaps : [];

  const maxTrend = Math.max(
    1,
    ...trends.map((item) => Math.max(Number(item.flood || 0), Number(item.fire || 0))),
  );

  return (
    <Card
      title="Seasonal Pattern & Volunteer Readiness Analytics"
      subtitle="Live weather risk, historical flood/fire cycles, standby coverage, and automated pre-alerts"
      action={
        <Badge variant={scoreTone(score)}>
          Readiness Index: {score}/100 · {analytics.readiness_level || "Active"}
        </Badge>
      }
    >
      <div className={styles.topStrip}>
        <div className={styles.statBox}>
          <span>Standby volunteers</span>
          <strong>
            {analytics.standby_volunteers ?? 0} / {analytics.approved_volunteers ?? 0}
          </strong>
          <small>Ready for dispatch</small>
        </div>
        <div className={styles.statBox}>
          <span>Weather ({weather.source || "Open-Meteo"})</span>
          <strong>
            {weather.temp_c !== undefined ? `${weather.temp_c}°C` : "—"} ·{" "}
            {weather.precipitation_mm !== undefined ? `${weather.precipitation_mm} mm` : "Clear"}
          </strong>
          <small>{weather.condition || "Monitoring local forecast"}</small>
        </div>
        <div className={styles.statBox}>
          <span>Seasonal risk</span>
          <strong>
            Flood: {weather.rainfall_risk || "Low"} · Fire: {weather.fire_risk || "Low"}
          </strong>
          <small>{analytics.open_urgent_hazards ?? 0} open urgent hazard reports</small>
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
              const floodH = Math.round(((Number(row.flood || 0)) / maxTrend) * 100);
              const fireH = Math.round(((Number(row.fire || 0)) / maxTrend) * 100);
              return (
                <div key={row.month} className={styles.barGroup} title={`${row.month}: Flood ${row.flood}, Fire ${row.fire}`}>
                  <div className={styles.barPair}>
                    <span className={`${styles.bar} ${styles.floodBar}`} style={{ height: `${Math.max(floodH, row.flood > 0 ? 8 : 2)}%` }} />
                    <span className={`${styles.bar} ${styles.fireBar}`} style={{ height: `${Math.max(fireH, row.fire > 0 ? 8 : 2)}%` }} />
                  </div>
                  <small>{row.month}</small>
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
                {preAlerts.map((alert) => (
                  <li
                    key={alert.id || alert.title}
                    className={`${styles.alertItem} ${alert.severity === "warning" ? styles.alertWarn : styles.alertInfo}`}
                  >
                    <strong>{alert.title}</strong>
                    <p>{alert.message}</p>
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
                  <div key={gap.skill} className={styles.gapRow}>
                    <span>{gap.skill}</span>
                    <Badge variant={gap.status === "low" ? "danger" : "warning"}>
                      {gap.standby}/{gap.recommended} standby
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
