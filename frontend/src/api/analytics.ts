import type { AnalyticsDashboardResponse } from "../types/analytics";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string) || "/api";

/**
 * Fetches the combined Analytics payload for the Admin dashboard in a
 * single round trip — KPI tiles, halt-reason breakdown, corridor
 * performance, and commodity split. Admin-only; the backend rejects a
 * Customer or Control Room token with 403 regardless of what the UI shows.
 */
export async function fetchAnalyticsDashboard(token: string): Promise<AnalyticsDashboardResponse> {
  const res = await fetch(`${API_BASE_URL}/analytics/dashboard`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) {
    throw new Error(`Failed to load analytics (${res.status})`);
  }

  return res.json();
}

export async function downloadPowerBiExport(token: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/analytics/powerbi-export`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!res.ok) {
    throw new Error(`Failed to export Power BI dataset (${res.status})`);
  }

  const blob = await res.blob();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "freightbuddy_powerbi_telemetry_dataset.csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
}
