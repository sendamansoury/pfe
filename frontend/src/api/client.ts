const BASE = "";

function getToken(): string | null {
  return localStorage.getItem("noc_access_token");
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, { method: "POST", headers, body: JSON.stringify(body) });
  if (res.status === 401) {
    window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    throw new Error("Session expirée");
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail ?? `API error ${res.status}`);
  }
  return res.json();
}

// Dispatched when the backend returns 401 — AuthContext listens and calls logout()
export const AUTH_EXPIRED_EVENT = "noc:auth_expired";

async function get<T>(path: string): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${BASE}${path}`, { headers });

  if (res.status === 401) {
    window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT));
    throw new Error("Session expirée");
  }
  if (!res.ok) throw new Error(`API error ${res.status} on ${path}`);
  return res.json();
}

export const api = {
  createUser: (body: { username: string; email: string; password: string; role: "admin" | "engineer" }) =>
    post<{ id: number; username: string; email: string; role: string }>("/api/auth/users", body),
  getUsers: () => get<any[]>("/api/auth/users"),
  getLstmAnomalies:           () => get<any[]>("/api/lstm-anomalies"),
  getProphetAlerts:           () => get<any[]>("/api/prophet-alerts"),
  getPredictions:             () => get<any[]>("/api/predictions"),
  getAutoencoderResults:      () => get<any[]>("/api/autoencoder-results"),
  getAnomalies:               () => get<any[]>("/api/anomalies"),
  getHistoricalAnomalies:     () => get<any[]>("/api/historical-anomalies"),
  getDevices:                 () => get<any[]>("/api/devices"),
  getTraffic:                 () => get<any[]>("/api/traffic"),
  getProphetHistory:          () => get<any[]>("/api/prophet-history"),
  getForecastSeries:          () => get<any[]>("/api/forecast-series?limit=4000"),
  getLSTMForecastAlerts:      () => get<any[]>("/api/lstm-forecast-alerts"),
  getLSTMForecastPredictions: () => get<any[]>("/api/lstm-forecast-predictions?limit=8000"),
  getLSTMForecastMetrics:     () => get<any[]>("/api/lstm-forecast-metrics"),
  getLastUpdated:             () => get<{ ts: string }>("/api/last-updated"),
};
