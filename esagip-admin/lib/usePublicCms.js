"use client";

import { useEffect, useState } from "react";
import { getPublicAppConfig } from "@/lib/api";

function flattenConfig(raw) {
  if (!raw || typeof raw !== "object") return {};
  const flat = {};
  Object.entries(raw).forEach(([key, val]) => {
    if (val && typeof val === "object" && !Array.isArray(val)) {
      Object.entries(val).forEach(([subKey, subVal]) => {
        flat[subKey] = subVal;
      });
    } else {
      flat[key] = val;
    }
  });
  return flat;
}

export function usePublicCms(defaults = {}) {
  const [values, setValues] = useState(defaults);

  useEffect(() => {
    let active = true;
    getPublicAppConfig()
      .then((res) => {
        if (!active || !res?.data || typeof res.data !== "object") return;
        setValues((prev) => ({ ...prev, ...flattenConfig(res.data) }));
      })
      .catch(() => {});

    function handleMessage(event) {
      if (typeof window === "undefined" || event.origin !== window.location.origin) return;
      if (event.data?.type === "esagip:cms-preview" && event.data.values && typeof event.data.values === "object") {
        setValues((prev) => ({ ...prev, ...event.data.values }));
      }
    }

    window.addEventListener("message", handleMessage);
    return () => {
      active = false;
      window.removeEventListener("message", handleMessage);
    };
  }, []);

  return values;
}

export function selectCmsFieldForEdit(field, label, fallbackValue = "") {
  if (typeof window === "undefined" || window.parent === window) return;
  window.parent.postMessage(
    { type: "esagip:cms-select", field, label, value: fallbackValue },
    window.location.origin,
  );
}
