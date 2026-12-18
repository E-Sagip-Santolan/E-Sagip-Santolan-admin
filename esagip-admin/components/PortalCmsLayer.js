"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePublicCms } from "@/lib/usePublicCms";

function parseOverrides(raw) {
  if (!raw) return {};
  if (typeof raw === "object" && !Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(String(raw));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "CODE", "PRE", "INPUT", "TEXTAREA", "SELECT", "OPTION"]);

function shouldSkipElement(el) {
  if (!el || el.nodeType !== 1) return false;
  if (SKIP_TAGS.has(el.tagName)) return true;
  if (el.closest?.("[data-cms-no-override='true']")) return true;
  return false;
}

function applyTextOverrides(root, overrides) {
  if (!root || typeof document === "undefined") return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    const parent = node.parentElement;
    if (parent && !shouldSkipElement(parent)) {
      if (node.__esagipOrigText === undefined) {
        node.__esagipOrigText = node.nodeValue;
      }
      const orig = node.__esagipOrigText ?? "";
      const trimmed = orig.trim();
      if (trimmed) {
        const replacement = overrides[trimmed];
        const nextValue =
          replacement !== undefined && replacement !== null && String(replacement).trim() !== ""
            ? orig.replace(trimmed, String(replacement))
            : orig;
        if (node.nodeValue !== nextValue) {
          node.nodeValue = nextValue;
        }
      }
    }
    node = walker.nextNode();
  }
}

export default function PortalCmsLayer() {
  const cms = usePublicCms();
  const [previewMode, setPreviewMode] = useState(false);
  const overridesRef = useRef({});
  const selectedElRef = useRef(null);

  const overrides = useMemo(
    () => parseOverrides(cms?.ui_text_overrides),
    [cms?.ui_text_overrides],
  );

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const isPreview = new URLSearchParams(window.location.search).get("cms_preview") === "1";
    Promise.resolve().then(() => setPreviewMode(isPreview));

    applyTextOverrides(document.body, overridesRef.current);

    let scheduled = false;
    const observer = new MutationObserver(() => {
      if (scheduled) return;
      scheduled = true;
      window.requestAnimationFrame(() => {
        scheduled = false;
        applyTextOverrides(document.body, overridesRef.current);
      });
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    overridesRef.current = overrides;
    if (typeof document === "undefined") return;
    applyTextOverrides(document.body, overrides);
  }, [overrides]);

  useEffect(() => {
    if (!previewMode || typeof document === "undefined") return undefined;

    function getDirectOriginalText(el) {
      for (const child of el.childNodes) {
        if (child.nodeType === 3) {
          const orig = (child.__esagipOrigText ?? child.nodeValue ?? "").trim();
          if (orig) return { orig, current: (child.nodeValue ?? "").trim() };
        }
      }
      const fallback = (el.innerText || el.textContent || "").trim();
      return { orig: fallback, current: fallback };
    }

    function handleClick(event) {
      const target = event.target instanceof Element ? event.target : event.target?.parentElement;
      if (!target || shouldSkipElement(target)) return;
      if (target.closest?.("[data-cms-setting-field='true']")) return;

      const clickable = target.closest("h1,h2,h3,h4,h5,h6,p,span,strong,small,label,button,a,th,li");
      const el = clickable || target;
      const { orig, current } = getDirectOriginalText(el);
      if (!orig || orig.length > 260) return;

      event.preventDefault();
      event.stopPropagation();

      if (selectedElRef.current && selectedElRef.current !== el) {
        selectedElRef.current.style.outline = "";
        selectedElRef.current.style.outlineOffset = "";
      }
      el.style.outline = "2px dashed #3b82f6";
      el.style.outlineOffset = "2px";
      selectedElRef.current = el;

      window.parent?.postMessage(
        {
          type: "esagip:cms-select-text",
          originalText: orig,
          currentText: current,
        },
        window.location.origin,
      );
    }

    document.addEventListener("click", handleClick, true);
    return () => {
      document.removeEventListener("click", handleClick, true);
      if (selectedElRef.current) {
        selectedElRef.current.style.outline = "";
        selectedElRef.current.style.outlineOffset = "";
      }
    };
  }, [previewMode]);

  return null;
}
