"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  adminLogin,
  getMe,
  getVolunteersSummary,
  logout as apiLogout,
  logoutAllDevices as apiLogoutAllDevices,
} from "@/lib/api";
import { can, clearSession, getSession, setUnauthorizedHandler, updateSessionUser } from "@/lib/auth";
import { clearCache } from "@/lib/cache";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pendingVolunteerCount, setPendingVolunteerCount] = useState(null);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearCache();
      setUser(null);
      setPendingVolunteerCount(null);
      if (pathname !== "/signin" && pathname !== "/login") {
        router.replace("/signin");
      }
    });
    return () => setUnauthorizedHandler(null);
  }, [pathname, router]);

  const refreshPendingCount = useCallback(async (targetUser) => {
    const activeUser = targetUser ?? getSession()?.user ?? null;
    if (!can("volunteer_approvals", activeUser)) {
      setPendingVolunteerCount(null);
      return null;
    }
    try {
      const response = await getVolunteersSummary();
      const pending = typeof response?.data?.pending === "number" ? response.data.pending : 0;
      setPendingVolunteerCount(pending);
      return pending;
    } catch {
      return null;
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const session = getSession();
    if (!session?.token) {
      setUser(null);
      setPendingVolunteerCount(null);
      setLoading(false);
      return null;
    }

    try {
      const response = await getMe();
      const nextUser = response?.data || null;
      if (nextUser) {
        updateSessionUser(nextUser);
      }
      setUser(nextUser);
      if (can("volunteer_approvals", nextUser)) {
        refreshPendingCount(nextUser);
      } else {
        setPendingVolunteerCount(null);
      }
      return nextUser;
    } catch (err) {
      if (err?.status === 401) {
        clearSession();
        setUser(null);
        setPendingVolunteerCount(null);
        return null;
      }
      // Keep stored session alive during brief server timeouts or cold-start hiccups
      return session.user || null;
    } finally {
      setLoading(false);
    }
  }, [refreshPendingCount]);

  useEffect(() => {
    let active = true;
    const session = getSession();

    if (!session?.token) {
      Promise.resolve().then(() => {
        if (active) {
          setUser(null);
          setPendingVolunteerCount(null);
          setLoading(false);
        }
      });
      return () => {
        active = false;
      };
    }

    // Hydrate workspace immediately from cached session so page data loads in parallel
    if (session.user) {
      Promise.resolve().then(() => {
        if (active) {
          setUser(session.user);
          setLoading(false);
        }
      });

      if (can("volunteer_approvals", session.user)) {
        getVolunteersSummary()
          .then((sumRes) => {
            if (active && typeof sumRes?.data?.pending === "number") {
              setPendingVolunteerCount(sumRes.data.pending);
            }
          })
          .catch(() => {});
      }
    }

    // Validate & refresh profile in parallel with page requests
    getMe()
      .then((response) => {
        if (!active) return;
        const nextUser = response?.data || null;
        if (nextUser) {
          updateSessionUser(nextUser);
        }
        setUser(nextUser);
        if (can("volunteer_approvals", nextUser)) {
          // Only fetch pending count here if we didn't already kick it off in parallel above
          if (!session.user || !can("volunteer_approvals", session.user)) {
            getVolunteersSummary()
              .then((sumRes) => {
                if (active && typeof sumRes?.data?.pending === "number") {
                  setPendingVolunteerCount(sumRes.data.pending);
                }
              })
              .catch(() => {});
          }
        } else {
          setPendingVolunteerCount(null);
        }
      })
      .catch((err) => {
        // Only sign out when the server explicitly says the session expired (401)
        if (err?.status === 401) {
          clearSession();
          if (active) {
            setUser(null);
            setPendingVolunteerCount(null);
          }
        } else if (!session.user && active) {
          // No cached user to fall back on
          setUser(null);
          setPendingVolunteerCount(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (credentials) => {
    const response = await adminLogin(credentials);
    const nextUser = response?.data?.user || null;
    setUser(nextUser);
    if (can("volunteer_approvals", nextUser)) {
      refreshPendingCount(nextUser);
    } else {
      setPendingVolunteerCount(null);
    }
    return nextUser;
  }, [refreshPendingCount]);

  const clearLocalSession = useCallback(() => {
    clearSession();
    clearCache();
    setUser(null);
    setPendingVolunteerCount(null);
  }, []);

  const signOut = useCallback(async () => {
    try {
      await apiLogout();
    } finally {
      clearLocalSession();
    }
  }, [clearLocalSession]);

  const signOutAllDevices = useCallback(async () => {
    try {
      await apiLogoutAllDevices();
    } finally {
      clearLocalSession();
    }
  }, [clearLocalSession]);

  const markPasswordChanged = useCallback(() => {
    setUser((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, must_change_password: false };
      updateSessionUser(updated);
      return updated;
    });
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      pendingVolunteerCount,
      setPendingVolunteerCount,
      refreshPendingCount,
      login,
      signOut,
      signOutAllDevices,
      markPasswordChanged,
      clearLocalSession,
      refreshUser,
    }),
    [
      user,
      loading,
      pendingVolunteerCount,
      refreshPendingCount,
      login,
      signOut,
      signOutAllDevices,
      markPasswordChanged,
      clearLocalSession,
      refreshUser,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }
  return ctx;
}
