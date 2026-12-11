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

  const pins = useMemo(() => {
    const raw = Array.isArray(mapData?.pins) ? mapData.pins : [];
    if (kindFilter === "all") return raw;
    return raw.filter((p) => p.kind === kindFilter);
  }, [mapData, kindFilter]);

  const centerLat = Number(mapData?.center?.lat) || 14.6144;
  const centerLng = Number(mapData?.center?.lng) || 121.0884;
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
        const meta = PIN_STYLES[pin.kind] || PIN_STYLES.scheduled_operation;
        const marker = L.circleMarker([lat, lng], {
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
          All pins ({Array.isArray(mapData?.pins) ? mapData.pins.length : 0})
        </button>
        {Object.entries(PIN_STYLES).map(([key, meta]) => {
          const count = (mapData?.pins || []).filter((p) => p.kind === key).length;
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
