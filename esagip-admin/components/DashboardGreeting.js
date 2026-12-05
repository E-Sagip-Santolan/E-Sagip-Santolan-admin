"use client";

import { useAuth } from "@/components/AuthProvider";

export default function DashboardGreeting() {
  const { user } = useAuth();
  const rawFirst = user?.name?.trim().split(/\s+/)[0] || "Admin";
  const firstName = rawFirst.charAt(0).toUpperCase() + rawFirst.slice(1);
  return <h1>Mabuhay, {firstName}!</h1>;
}
