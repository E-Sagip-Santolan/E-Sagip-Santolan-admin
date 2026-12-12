"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useMemo, useRef, useState } from "react";
import Badge from "@/components/Badge";
import styles from "./LiveCommunityMap.module.css";

const PIN_STYLES = {
  ongoing_operation: { label: "Ongoing Operation", color: "#d97706", badge: "warning" },
  scheduled_operation: { label: "Scheduled Operation", color: "#2563eb", badge: "primary" },
  urgent_hazard: { label: "Urgent Hazard Report", color: "#dc2626", badge: "danger" },
  evacuation_center: { label: "Evacuation Center", color: "#15803d", badge: "success" },
};

const SANTOLAN_BOUNDS = [
  [14.6105, 121.0845], // Southwest corner of Barangay Santolan
  [14.6195, 121.0945], // Northeast corner of Barangay Santolan
];

function normalizePinKind(pin) {
  const rawKind = String(pin?.kind || pin?.type || "").toLowerCase();
  const status = String(pin?.status || pin?.display_status || "").toLowerCase();
  if (rawKind === "ongoing_operation" || rawKind === "scheduled_operation") return rawKind;
  if (rawKind === "operation" || rawKind === "operations") {
    return status === "ongoing" ? "ongoing_operation" : "scheduled_operation";
  }
  if (rawKind.includes("hazard") || rawKind === "report") return "urgent_hazard";
  if (rawKind.includes("evacuation") || rawKind === "center") return "evacuation_center";
  return status === "ongoing" ? "ongoing_operation" : "scheduled_operation";
}

function escapeHtml(text) {
  return String(text || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export default function LiveCommunityMap({ mapData, loading = false }) {
  const containerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const layerGroupRef = useRef(null);
  const [kindFilter, setKindFilter] = useState("all");

  const normalizedPins = useMemo(() => {
    const raw = Array.isArray(mapData?.pins) ? mapData.pins : [];
    return raw.map((p, idx) => ({
      ...p,
      id: p.id || `pin-${idx}`,
      kind: normalizePinKind(p),
      lat: Number(p.lat ?? p.latitude),
      lng: Number(p.lng ?? p.longitude),
    }));
  }, [mapData]);

  const pins = useMemo(() => {
    if (kindFilter === "all") return normalizedPins;
    return normalizedPins.filter((p) => p.kind === kindFilter);
  }, [normalizedPins, kindFilter]);

  const centerLat = Number(mapData?.center?.lat) || 14.6148;
  const centerLng = Number(mapData?.center?.lng) || 121.0898;
  const zoom = Number(mapData?.center?.zoom) || 16;

  useEffect(() => {
    let active = true;
    async function initMap() {
      if (!containerRef.current) return;
      const leafletMod = await import("leaflet");
      const L = leafletMod.default || leafletMod;
      if (!active || !containerRef.current) return;

      if (!mapInstanceRef.current) {
        const map = L.map(containerRef.current, {
          center: [centerLat, centerLng],
          zoom,
          minZoom: 15,
          maxZoom: 19,
          maxBounds: SANTOLAN_BOUNDS,
          maxBoundsViscosity: 1.0,
          scrollWheelZoom: false,
        });
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: "&copy; OpenStreetMap contributors",
          maxZoom: 19,
        }).addTo(map);
        layerGroupRef.current = L.layerGroup().addTo(map);
        mapInstanceRef.current = map;
      }

      const layerGroup = layerGroupRef.current;
      if (!layerGroup) return;
      layerGroup.clearLayers();

      pins.forEach((pin) => {
        const lat = Number(pin.lat);
        const lng = Number(pin.lng);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
        const clampedLat = Math.min(SANTOLAN_BOUNDS[1][0], Math.max(SANTOLAN_BOUNDS[0][0], lat));
        const clampedLng = Math.min(SANTOLAN_BOUNDS[1][1], Math.max(SANTOLAN_BOUNDS[0][1], lng));
        const meta = PIN_STYLES[pin.kind] || PIN_STYLES.scheduled_operation;
        const marker = L.circleMarker([clampedLat, clampedLng], {
          radius: 9,
          color: "#ffffff",
          weight: 2,
          fillColor: meta.color,
          fillOpacity: 0.92,
        });
        marker.bindPopup(
          `<div style="min-width:180px"><strong>${escapeHtml(pin.title)}</strong><br/><span style="font-size:12px;color:#475569">${escapeHtml(meta.label)}</span><br/><span style="font-size:12px">${escapeHtml(pin.subtitle)}</span></div>`,
        );
        marker.addTo(layerGroup);
      });
    }

    initMap();
    return () => {
      active = false;
    };
  }, [pins, centerLat, centerLng, zoom]);

  useEffect(() => {
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        layerGroupRef.current = null;
      }
    };
  }, []);

  return (
    <div className={styles.wrap}>
      <div className={styles.legendBar}>
        <button
          type="button"
          className={`${styles.filterPill} ${kindFilter === "all" ? styles.filterPillActive : ""}`}
          onClick={() => setKindFilter("all")}
        >
          All pins ({normalizedPins.length})
        </button>
        {Object.entries(PIN_STYLES).map(([key, meta]) => {
          const count = normalizedPins.filter((p) => p.kind === key).length;
          return (
            <button
              key={key}
              type="button"
              className={`${styles.filterPill} ${kindFilter === key ? styles.filterPillActive : ""}`}
              onClick={() => setKindFilter(key)}
            >
              <i className={styles.dot} style={{ background: meta.color }} />
              {meta.label} ({count})
            </button>
          );
        })}
      </div>

      <div className={styles.mapFrame}>
        {loading && !mapData ? (
          <div className={styles.mapLoading}>Loading community map…</div>
        ) : null}
        <div ref={containerRef} className={styles.mapCanvas} aria-label="Live community operations and hazards map" />
      </div>

      {pins.length > 0 && (
        <div className={styles.pinList}>
          {pins.map((pin) => {
            const meta = PIN_STYLES[pin.kind] || PIN_STYLES.scheduled_operation;
            return (
              <div key={pin.id} className={styles.pinItem}>
                <div>
                  <strong>{pin.title}</strong>
                  <small>{pin.zone_name || pin.zone_code} · {pin.subtitle}</small>
                </div>
                <Badge variant={meta.badge}>{meta.label}</Badge>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
