const BASE = "http://localhost:8000";

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`);
  if (!res.ok) throw new Error(`API error ${res.status} on ${path}`);
  return res.json();
}

export const api = {
  getLstmAnomalies:        () => get<any[]>("/api/lstm-anomalies"),
  getProphetAlerts:        () => get<any[]>("/api/prophet-alerts"),
  getPredictions:          () => get<any[]>("/api/predictions"),
  getAutoencoderResults:   () => get<any[]>("/api/autoencoder-results"),
  getAnomalies:            () => get<any[]>("/api/anomalies"),
  getHistoricalAnomalies:  () => get<any[]>("/api/historical-anomalies"),
  getDevices:              () => get<any[]>("/api/devices"),
};
