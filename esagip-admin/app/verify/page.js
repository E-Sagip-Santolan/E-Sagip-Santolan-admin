"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Button from "@/components/Button";
import Input from "@/components/Input";
import styles from "./verify.module.css";

export default function VerifyIndexPage() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");

  function handleSubmit(event) {
    event.preventDefault();
    const cleaned = code.trim().toUpperCase();
    if (!cleaned) {
      setError("Enter a certificate verification code (e.g., ESAGIP-CERT-2026-0001).");
      return;
    }
    setError("");
    router.push(`/verify/${encodeURIComponent(cleaned)}`);
  }

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <div className={styles.brandBar}>
          <div className={styles.brandLeft}>
            <Image src="/e-sagip-logo.svg" alt="E-Sagip logo" width={36} height={36} />
            <div className={styles.brandTitle}>
              <strong>E-Sagip Credential Verification</strong>
              <small>Tamper-evident HMAC-SHA256 Volunteer Service Certificate Lookup</small>
            </div>
          </div>
          <Link href="/signin" className={styles.portalLink}>
            Admin Portal Sign In →
          </Link>
        </div>

        <form className={styles.searchCard} onSubmit={handleSubmit} noValidate>
          <div className={styles.searchRow}>
            <div className={styles.searchInputWrap}>
              <Input
                label="Certificate verification code"
                placeholder="ESAGIP-CERT-2026-0001"
                value={code}
                error={error}
                onChange={(e) => {
                  setCode(e.target.value);
                  if (error) setError("");
                }}
              />
            </div>
            <Button type="submit">Verify Certificate</Button>
          </div>

          <div className={styles.demoPills}>
            <span>Sample verification codes:</span>
            {["ESAGIP-CERT-2026-0001", "ESAGIP-CERT-2026-0104"].map((sample) => (
              <button
                key={sample}
                type="button"
                className={styles.demoPillBtn}
                onClick={() => router.push(`/verify/${encodeURIComponent(sample)}`)}
              >
                {sample}
              </button>
            ))}
          </div>
        </form>
      </div>
    </main>
  );
}
