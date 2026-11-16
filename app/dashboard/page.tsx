import type { Metadata } from "next";
import { loadDashboard } from "@/controllers/dashboard";
import { DashboardView } from "@/views/dashboard-view";

export const metadata: Metadata = { title: "Dashboard" };
// Every byte of this page depends on who is signed in, so it renders per request.
export const instant = false;

// ROUTE: ask the controller for the data, hand it to the view. Nothing else belongs here.
export default async function DashboardPage() {
  return <DashboardView {...await loadDashboard()} />;
}
