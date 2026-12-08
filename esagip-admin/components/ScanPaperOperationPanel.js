"use client";

import { useRef, useState } from "react";
import Button from "@/components/Button";
import { useToast } from "@/components/ToastProvider";
import { scanOperationPaper } from "@/lib/api";
import styles from "./ScanPaperOperationPanel.module.css";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024;

/**
 * Convert an ISO-8601 timestamp (or offset string) to "YYYY-MM-DDTHH:mm" in Asia/Manila
 * so <input type="datetime-local"> displays the exact local Philippine time.
 */
export function toManilaDatetimeLocal(iso) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const hour = map.hour === "24" ? "00" : map.hour;
  return `${map.year}-${map.month}-${map.day}T${hour}:${map.minute}`;
}

export default function ScanPaperOperationPanel({ disabled = false, onExtracted }) {
  const { showToast } = useToast();
  const cameraInputRef = useRef(null);
  const uploadInputRef = useRef(null);

  const [panelOpen, setPanelOpen] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState("");
  const [warnings, setWarnings] = useState([]);
  const [reviewReady, setReviewReady] = useState(false);
  const [cameraFallbackNote, setCameraFallbackNote] = useState("");

  async function handleFileSelected(event) {
    const file = event.target.files?.[0] || null;
    event.target.value = "";
    if (!file) return;

    setScanError("");
    setCameraFallbackNote("");

    const mime = String(file.type || "").toLowerCase();
    if (mime && !ALLOWED_TYPES.includes(mime)) {
      setScanError("Unsupported image format. Please upload a JPG, PNG, or WEBP image (max 5 MB).");
      return;
    }
    if (file.size > MAX_BYTES) {
      setScanError("Image is larger than 5 MB. Please choose a smaller photo.");
      return;
    }

    setScanning(true);
    try {
      const res = await scanOperationPaper(file);
      const data = res?.data || {};
      const nextWarnings = Array.isArray(data.warnings) ? data.warnings.filter(Boolean) : [];
      setWarnings(nextWarnings);
      setReviewReady(true);
      setPanelOpen(false);
      onExtracted?.(data);
      showToast({
        title: "Form scanned",
        message: "AI extracted the operation details. Please review before saving.",
        variant: "info",
      });
    } catch (err) {
      const status = err?.status;
      if (status === 429) {
        showToast({
          title: "Rate limit reached",
          message: "Too many scan requests. Please wait a minute and try again.",
          variant: "warning",
        });
        setScanError("Too many scan requests. Please wait a minute and try again.");
      } else if (status === 503 || status === 0) {
        setScanError(
          "Could not read the form right now. Please try a clearer photo or fill out the form manually.",
        );
      } else if (status === 422) {
        const imageErr = err?.errors?.image?.[0];
        setScanError(imageErr || err?.message || "Invalid image file. Use JPG, PNG, or WEBP up to 5 MB.");
      } else {
        setScanError(
          err instanceof Error
            ? err.message
            : "Could not read the form right now. Please try a clearer photo or fill out the form manually.",
        );
      }
    } finally {
      setScanning(false);
    }
  }

  function handleCameraTrigger() {
    setScanError("");
    setCameraFallbackNote("");
    try {
      if (!cameraInputRef.current) {
        throw new Error("Camera input unavailable");
      }
      cameraInputRef.current.click();
    } catch {
      setCameraFallbackNote("Camera capture is unavailable here. Opening file upload instead.");
      uploadInputRef.current?.click();
    }
  }

  return (
    <div className={styles.container}>
      <div className={styles.topBar}>
        <div className={styles.topCopy}>
          <strong>Have a printed or handwritten BDRRMC operation sheet?</strong>
          <small>Auto-fill operation fields from a photo, then review before saving.</small>
        </div>
        <Button
          size="small"
          variant="secondary"
          disabled={disabled || scanning}
          onClick={() => {
            setScanError("");
            setPanelOpen((prev) => !prev);
          }}
        >
          {panelOpen ? "Hide Scanner" : "Scan Paper Form (Beta)"}
        </Button>
      </div>

      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className={styles.hiddenInput}
        onChange={handleFileSelected}
        aria-label="Take photo of operation paper form"
      />
      <input
        ref={uploadInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className={styles.hiddenInput}
        onChange={handleFileSelected}
        aria-label="Upload image of operation paper form"
      />

      {panelOpen && (
        <div className={styles.uploadCard}>
          <div className={styles.privacyBanner} role="note">
            <strong>Privacy Reminder (RA 10173)</strong>
            Only scan operation details. Do not scan pages containing personal resident or volunteer information.
          </div>

          <div className={styles.pickerRow}>
            <Button
              size="small"
              variant="primary"
              disabled={disabled || scanning}
              onClick={handleCameraTrigger}
            >
              Take Photo (Camera)
            </Button>
            <Button
              size="small"
              variant="secondary"
              disabled={disabled || scanning}
              onClick={() => {
                setScanError("");
                setCameraFallbackNote("");
                uploadInputRef.current?.click();
              }}
            >
              Upload Image
            </Button>
            <span className={styles.fileMeta}>JPG, PNG, or WEBP · Max 5 MB</span>
          </div>

          {cameraFallbackNote && (
            <span className={styles.fileMeta}>{cameraFallbackNote}</span>
          )}

          {scanning && (
            <div className={styles.scanningRow} role="status">
              <span className={styles.spinner} aria-hidden="true" />
              <span>Scanning paperwork with AI...</span>
            </div>
          )}

          {scanError && (
            <div className={styles.errorBox} role="alert">
              {scanError}
            </div>
          )}
        </div>
      )}

      {reviewReady && (
        <div className={styles.reviewBanner} role="status">
          <span className={styles.reviewTitle}>
            AI extracted the details below. Please review and edit before saving.
          </span>
          {warnings.length > 0 && (
            <ul className={styles.warningList}>
              {warnings.map((warn, idx) => (
                <li key={`${idx}-${warn}`}>{warn}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
