"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import NoAccess from "@/components/NoAccess";
import { isAdminUser, setAuthNotice } from "@/lib/auth";
import { canAccessRoute } from "@/lib/rbac";

// 30-minute inactivity timeout (to test with 1 minute, temporarily set to 1 * 60 * 1000)
export const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000;
export const INACTIVITY_MESSAGE = "You were signed out after 30 minutes of inactivity.";

const ACTIVITY_EVENTS = ["mousemove", "keydown", "click", "scroll"];

export default function AuthGuard({ children }) {
  const { user, loading, clearLocalSession } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const authorized = isAdminUser(user);
  const mustChangePassword = Boolean(authorized && user?.must_change_password);
  const inactivitySignOutRef = useRef(false);

  useEffect(() => {
    if (!loading && !authorized && !inactivitySignOutRef.current) {
      router.replace("/signin");
      return;
    }
    if (!loading && mustChangePassword && pathname !== "/change-password") {
      router.replace("/change-password");
    }
  }, [loading, authorized, mustChangePassword, pathname, router]);

  useEffect(() => {
    if (loading || !authorized) return undefined;

    inactivitySignOutRef.current = false;
    let timerId = null;

    function handleInactivityTimeout() {
      inactivitySignOutRef.current = true;
      setAuthNotice(INACTIVITY_MESSAGE);
      clearLocalSession();
      router.replace("/signin?reason=inactivity");
    }

    function resetTimer() {
      if (timerId !== null) {
        window.clearTimeout(timerId);
      }
      timerId = window.setTimeout(handleInactivityTimeout, INACTIVITY_TIMEOUT_MS);
    }

    resetTimer();

    ACTIVITY_EVENTS.forEach((eventName) => {
      window.addEventListener(eventName, resetTimer, { passive: true, capture: true });
    });

    return () => {
      if (timerId !== null) {
        window.clearTimeout(timerId);
      }
      ACTIVITY_EVENTS.forEach((eventName) => {
        window.removeEventListener(eventName, resetTimer, { capture: true });
      });
    };
  }, [loading, authorized, clearLocalSession, router]);

  if (loading) {
    return (
      <div
        style={{
          display: "grid",
          placeItems: "center",
          minHeight: "60vh",
          color: "var(--color-text-secondary)",
        }}
      >
        Loading workspace…
      </div>
    );
  }

  if (!authorized) {
    return null;
  }

  if (mustChangePassword && pathname !== "/change-password") {
    return null;
  }

  return children;
}

export function PermissionGate({ children }) {
  const { user } = useAuth();
  const pathname = usePathname();

  if (user && !canAccessRoute(user, pathname)) {
    return <NoAccess />;
  }

  return children;
}
