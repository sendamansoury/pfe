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

async function patchFn<T>(path: string, body: unknown): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, { method: "PATCH", headers, body: JSON.stringify(body) });
  if (res.status === 401) { window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT)); throw new Error("Session expirée"); }
  if (!res.ok) { const err = await res.json().catch(() => ({})); throw new Error(err.detail ?? `API error ${res.status}`); }
  return res.json();
}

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

export interface ActivityLog {
  id: number;
  username: string;
  user_role: string;
  action: string;
  details: string | null;
  status: string;
  ip_address: string | null;
  timestamp: string;
}

export interface LogsPageResponse {
  total: number;
  items: ActivityLog[];
  total_logins: number;
  actions_today: number;
  errors: number;
}

export const api = {
  createUser: (body: { username: string; email: string; password: string; role: "admin" | "engineer" }) =>
    post<{ id: number; username: string; email: string; role: string }>("/api/auth/users", body),
  deleteUser: (id: number) => {
    const token = getToken();
    const headers: Record<string, string> = {};
    if (token) headers["Authorization"] = `Bearer ${token}`;
    return fetch(`/api/auth/users/${id}`, { method: "DELETE", headers }).then(r => r.json());
  },
  updateUser: (id: number, body: { username?: string; email?: string; role?: string; is_active?: boolean; password?: string }) =>
    patchFn<any>(`/api/auth/users/${id}`, body),
  toggleUserActive: (id: number) =>
    patchFn<any>(`/api/auth/users/${id}/toggle-active`, {}),
  getUsers: () => get<any[]>("/api/auth/users"),
  logoutApi: () => post<{ message: string }>("/api/auth/logout", {}),
  trackActivity: (action: string, details?: string, status = "success") =>
    post<{ ok: boolean }>("/api/logs/track", { action, details: details ?? "", status }),
  getLogs: (params: {
    page?: number; limit?: number; search?: string;
    status?: string; role?: string; action?: string;
    date_from?: string; date_to?: string;
  }) => {
    const q = new URLSearchParams();
    if (params.page)      q.set("page",      String(params.page));
    if (params.limit)     q.set("limit",     String(params.limit));
    if (params.search)    q.set("search",    params.search);
    if (params.status)    q.set("status",    params.status);
    if (params.role)      q.set("role",      params.role);
    if (params.action)    q.set("action",    params.action);
    if (params.date_from) q.set("date_from", params.date_from);
    if (params.date_to)   q.set("date_to",   params.date_to);
    return get<LogsPageResponse>(`/api/logs?${q.toString()}`);
  },

  downloadLogsReport: async (params: {
    format: "pdf" | "excel" | "csv";
    search?: string; status?: string; role?: string; action?: string;
    date_from?: string; date_to?: string;
  }): Promise<void> => {
    const token = getToken();
    const headers: Record<string, string> = {};
    if (token) headers["Authorization"] = `Bearer ${token}`;
    const q = new URLSearchParams();
    if (params.search)    q.set("search",    params.search);
    if (params.status)    q.set("status",    params.status);
    if (params.role)      q.set("role",      params.role);
    if (params.action)    q.set("action",    params.action);
    if (params.date_from) q.set("date_from", params.date_from);
    if (params.date_to)   q.set("date_to",   params.date_to);
    const res = await fetch(`/api/logs/export/${params.format}?${q.toString()}`, { headers });
    if (res.status === 401) { window.dispatchEvent(new Event(AUTH_EXPIRED_EVENT)); throw new Error("Session expirée"); }
    if (!res.ok) { const err = await res.json().catch(() => ({})); throw new Error((err as any).detail ?? `Erreur export ${res.status}`); }
    const blob = await res.blob();
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    const ext  = params.format === "excel" ? "xlsx" : params.format;
    a.href     = url;
    a.download = `rapport_activite_${new Date().toISOString().slice(0, 10)}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },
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
