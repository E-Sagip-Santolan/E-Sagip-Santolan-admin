"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Badge from "@/components/Badge";
import Button from "@/components/Button";
import Input from "@/components/Input";
import { verifyVolunteerCertificate } from "@/lib/api";
import { formatDateTime } from "@/lib/rbac";
import styles from "../verify.module.css";

export default function VerifyCertificateCodePage() {
  const params = useParams();
  const router = useRouter();
  const rawCode = Array.isArray(params?.code) ? params.code[0] : params?.code || "";
  const decodedCode = decodeURIComponent(rawCode).trim().toUpperCase();

  const [lookupInput, setLookupInput] = useState(decodedCode);
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let active = true;
    async function loadVerification() {
      await Promise.resolve();
      if (!active) return;
      setLookupInput(decodedCode);
      if (!decodedCode) {
        setLoading(false);
        setResult({ valid: false });
        return;
      }
      setLoading(true);
      setErrorMsg("");
      try {
        const res = await verifyVolunteerCertificate(decodedCode);
        if (!active) return;
        setResult(res?.data || { valid: false, certificate_code: decodedCode });
        if (res?.data && !res.data.valid) {
          setErrorMsg(res.message || "Certificate code could not be verified.");
        }
      } catch (err) {
        if (!active) return;
        setResult({ valid: false, certificate_code: decodedCode });
        setErrorMsg(err instanceof Error ? err.message : "Unable to verify certificate.");
      } finally {
        if (active) setLoading(false);
      }
    }
    loadVerification();
    return () => {
      active = false;
    };
  }, [decodedCode]);

  function handleLookupSubmit(event) {
    event.preventDefault();
    const cleaned = lookupInput.trim().toUpperCase();
    if (!cleaned) return;
    router.push(`/verify/${encodeURIComponent(cleaned)}`);
  }

  const isValid = Boolean(result?.valid);

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <div className={styles.brandBar}>
          <div className={styles.brandLeft}>
            <Image src="/e-sagip-logo.svg" alt="E-Sagip logo" width={36} height={36} />
            <div className={styles.brandTitle}>
              <strong>E-Sagip Credential Verification</strong>
              <small>Public QR Certificate &amp; Digital Volunteer ID Verifier</small>
            </div>
          </div>
          <Link href="/signin" className={styles.portalLink}>
            Admin Portal Sign In →
          </Link>
        </div>

        <form className={styles.searchCard} onSubmit={handleLookupSubmit}>
          <div className={styles.searchRow}>
            <div className={styles.searchInputWrap}>
              <Input
                label="Verify another certificate code"
                placeholder="ESAGIP-CERT-2026-0001"
                value={lookupInput}
                onChange={(e) => setLookupInput(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={!lookupInput.trim()}>
              Check Code
            </Button>
          </div>
        </form>

        <section className={styles.certCard} aria-live="polite">
          {loading ? (
            <p className={styles.metaMuted}>Verifying cryptographic certificate signature…</p>
          ) : isValid ? (
            <>
              <div className={`${styles.statusBanner} ${styles.statusValid}`} role="status">
                <div className={styles.statusText}>
                  <strong>Authentic E-Sagip Service Certificate</strong>
                  <small>
                    Verified against official admin-confirmed attendance records ({result.verified_by || "E-Sagip Registry"}).
                  </small>
                </div>
                <Badge variant="success">VERIFIED</Badge>
              </div>

              <div className={styles.identityRow}>
                <div>
                  <span className={styles.codeEyebrow}>
                    {result.certificate_code || decodedCode} · {result.volunteer_code || "DIGITAL ID"}
                  </span>
                  <h1 className={styles.volunteerName}>{result.volunteer_name}</h1>
                  <p className={styles.metaMuted}>
                    {result.zone_name || "Barangay Santolan, Pasig City"}
                    {result.issued_at ? ` · Issued ${formatDateTime(result.issued_at)}` : ""}
                  </p>
                </div>
                {result.readiness_tier && (
                  <Badge variant="primary">{result.readiness_tier}</Badge>
                )}
              </div>

              <div className={styles.statsGrid}>
                <div className={styles.statTile}>
                  <span>Confirmed service hours</span>
                  <strong>{Number(result.confirmed_hours ?? 0).toFixed(1)} hrs</strong>
                </div>
                <div className={styles.statTile}>
                  <span>Verified operations</span>
                  <strong>{result.operations_completed ?? 0}</strong>
                </div>
                <div className={styles.statTile}>
                  <span>Readiness standing</span>
                  <strong>{result.readiness_tier || "Active"}</strong>
                </div>
              </div>

              {Array.isArray(result.skills) && result.skills.length > 0 && (
                <div className={styles.detailGrid}>
                  <span className={styles.codeEyebrow}>VERIFIED VOLUNTEER SKILLS</span>
                  <div className={styles.skillList}>
                    {result.skills.map((skill) => (
                      <span key={skill} className={styles.skillChip}>
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {result.signature_hash && (
                <div className={styles.signatureBox}>
                  <strong>HMAC-SHA256 Verification Digest</strong>
                  <code>{result.signature_hash}</code>
                </div>
              )}

              <div className={styles.certActions}>
                <Button variant="secondary" onClick={() => window.print()}>
                  Print verification record
                </Button>
              </div>
            </>
          ) : (
            <div className={`${styles.statusBanner} ${styles.statusInvalid}`} role="alert">
              <div className={styles.statusText}>
                <strong>Certificate Not Verified ({decodedCode || "EMPTY"})</strong>
                <small>
                  {errorMsg || "This certificate code does not exist or failed signature validation."}
                </small>
              </div>
              <Badge variant="danger">INVALID</Badge>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
