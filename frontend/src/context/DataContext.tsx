import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { api } from "../api/client";
import {
  lstmAnomaliesPerLink   as defaultLstmAnomalies,
  prophetAlertReport     as defaultProphetAlerts,
  prophetPredictions     as defaultPredictions,
  autoencoderResults     as defaultAutoencoderResults,
  type LSTMAnomalyLink,
  type ProphetAlertRow,
  type PredictionRow,
  type AutoencoderLinkResult,
} from "../data/realData";
import {
  anomalies              as defaultAnomalies,
  historicalAnomaliesPerDay as defaultHistorical,
  devices                as defaultDevices,
  type Anomaly,
  type Device,
} from "../data/mockData";

export interface TrafficHourlyRow {
  link: string;
  date: string;
  hour: string;
  inbound_mbps: number;
  outbound_mbps: number;
  mcast_in: number;
  mcast_out: number;
  discard_in: number;
  discard_out: number;
  availability: number;
}

export interface ForecastSeriesRow {
  model_name: string;
  link: string;
  date: string;
  hour: string;
  forecast_mbps: number;
  direction?: string;
  ci_lower?: number | null;
  ci_upper?: number | null;
  p90?: number | null;
}

export interface ProphetHistoryRow {
  interface: string;
  timestamp: string;
  direction?: string;
  traffic_mbps: number;
}

export interface LSTMForecastAlertRow {
  link: string;
  direction: string;
  alert: string;
  n_hours_congested: number;
  pct: number;
  threshold_mbps: number;
}

export interface LSTMForecastPredictionRow {
  link: string;
  date: string;
  hour: string;
  direction: string;
  predicted_mbps: number;
}

export interface LSTMForecastMetricRow {
  link: string;
  direction: string;
  mae_mbps: number;
  rmse_mbps: number;
  mape_pct: number;
}

/** Dérivé des prédictions Prophet locales quand /api/traffic est vide ou indisponible. */
function trafficHourlyFromPredictions(preds: PredictionRow[]): TrafficHourlyRow[] {
  return preds.map((p, i) => {
    const inbound = p.real;
    const outbound = Math.round(inbound * (0.78 + 0.12 * Math.sin(i * 0.11)) * 100) / 100;
    const out = Math.max(0, outbound);
    return {
      link: p.link,
      date: p.date,
      hour: p.hour,
      inbound_mbps: inbound,
      outbound_mbps: out,
      mcast_in: Math.round(Math.max(0, inbound * 0.011 + Math.sin(i * 0.09)) * 10000) / 10000,
      mcast_out: Math.round(Math.max(0, out * 0.011 + Math.cos(i * 0.09)) * 10000) / 10000,
      discard_in: Math.round(Math.max(0, 0.15 + (inbound % 2.2) * 0.06) * 10000) / 10000,
      discard_out: Math.round(Math.max(0, 0.12 + (out % 1.9) * 0.05) * 10000) / 10000,
      availability: Math.min(100, Math.max(96.5, 99.05 + Math.sin(i * 0.035) * 0.5)),
    };
  });
}

const defaultTrafficHourly = trafficHourlyFromPredictions(defaultPredictions);

interface DataState {
  lstmAnomalies:        LSTMAnomalyLink[];
  prophetAlerts:        ProphetAlertRow[];
  predictions:          PredictionRow[];
  autoencoderResults:   AutoencoderLinkResult[];
  anomalies:            Anomaly[];
  historicalAnomalies:  { date: string; count: number }[];
  devices:              Device[];
  trafficHourly:        TrafficHourlyRow[];
  prophetHistory:            ProphetHistoryRow[];
  forecastSeries:            ForecastSeriesRow[];
  lstmForecastAlerts:        LSTMForecastAlertRow[];
  lstmForecastPredictions:   LSTMForecastPredictionRow[];
  lstmForecastMetrics:       LSTMForecastMetricRow[];
  loading:                   boolean;
  error:                string | null;
  refresh:              () => void;
}

const defaultState: DataState = {
  // eslint-disable-next-line @typescript-eslint/no-empty-function
  refresh: () => {},
  lstmAnomalies:       defaultLstmAnomalies,
  prophetAlerts:       defaultProphetAlerts,
  predictions:         defaultPredictions,
  autoencoderResults:  defaultAutoencoderResults,
  anomalies:           defaultAnomalies,
  historicalAnomalies: defaultHistorical,
  devices:             defaultDevices,
  trafficHourly:       defaultTrafficHourly,
  prophetHistory:           [],
  forecastSeries:           [],
  lstmForecastAlerts:       [],
  lstmForecastPredictions:  [],
  lstmForecastMetrics:      [],
  loading:                  false,
  error:               null,
};

const DataContext = createContext<DataState>(defaultState);

export function DataProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<DataState>(defaultState);
  const lastTsRef = useRef<string>("");
  const hadErrorRef = useRef(false);
  
  const normalizeLink = (link: string | undefined): string => {
    if (!link) return "";
    const nodes = (link.match(/GAB_?\d{4}/g) ?? []).map((node) => node.replace(/^GAB_?/, "GAB_"));
    return nodes.length >= 2 ? `${nodes[0]}→${nodes[1]}` : link.trim();
  };

  const fetchAll = (silent = false) => {
    if (!silent) setState((s) => ({ ...s, loading: true, error: null }));

    // allSettled ensures a 403 on restricted endpoints (monitor role) does not
    // block the other authorized requests from loading.
    return Promise.allSettled([
      api.getLstmAnomalies(),
      api.getProphetAlerts(),
      api.getPredictions(),
      api.getAutoencoderResults(),
      api.getAnomalies(),
      api.getHistoricalAnomalies(),
      api.getDevices(),
      api.getTraffic(),
      api.getProphetHistory(),
      api.getForecastSeries(),
      api.getLSTMForecastAlerts(),
      api.getLSTMForecastPredictions(),
      api.getLSTMForecastMetrics(),
    ]).then(([lstmR, prophetR, predsR, aeR, anomaliesR, historicalR, devicesR, trafficR, prophetHistoryR, forecastSeriesR, lstmForecastAlertsR, lstmForecastPredictionsR, lstmForecastMetricsR]) => {

      const ok = <T>(r: PromiseSettledResult<T>, fallback: T): T =>
        r.status === "fulfilled" ? r.value : fallback;

      const lstm             = ok(lstmR,                    defaultLstmAnomalies)   as any[];
      const prophet          = ok(prophetR,                 defaultProphetAlerts)   as any[];
      const preds            = ok(predsR,                   defaultPredictions)     as any[];
      const ae               = ok(aeR,                      defaultAutoencoderResults) as any[];
      const anomalies        = ok(anomaliesR,               defaultAnomalies)       as any[];
      const historical       = ok(historicalR,              defaultHistorical)      as any[];
      const devices          = ok(devicesR,                 defaultDevices)         as any[];
      const traffic          = ok(trafficR,                 [] as any[])            as any[];
      const prophetHistory   = ok(prophetHistoryR,          [] as any[])            as any[];
      const forecastSeries   = ok(forecastSeriesR,          [] as any[])            as any[];
      const lstmForecastAlerts      = ok(lstmForecastAlertsR,       [] as any[]) as any[];
      const lstmForecastPredictions = ok(lstmForecastPredictionsR,  [] as any[]) as any[];
      const lstmForecastMetrics     = ok(lstmForecastMetricsR,      [] as any[]) as any[];

      const anyFailed = [lstmR, predsR, aeR, anomaliesR, historicalR, prophetHistoryR,
                         forecastSeriesR, lstmForecastPredictionsR, lstmForecastMetricsR]
                        .some(r => r.status === "rejected");
      if (anyFailed) hadErrorRef.current = true;

      const trafficRows = traffic.map((r: any) => ({ ...r, link: normalizeLink(r.link) }));

      setState({
        lstmAnomalies:            lstm.map((r: any) => ({ ...r, link: normalizeLink(r.link) })),
        prophetAlerts:            prophet.map((r: any) => ({ ...r, liaison: normalizeLink(r.liaison) })),
        predictions:              preds.map((r: any) => ({ ...r, link: normalizeLink(r.link) })),
        autoencoderResults:       ae.map((r: any) => ({ ...r, link: normalizeLink(r.link) })),
        anomalies:                anomalies.map((a: any) => ({ ...a, id: a.id_str, interface: normalizeLink(a.interface) })),
        historicalAnomalies:      historical,
        devices:                  devices.map((d: any) => ({ ...d, lastSeen: d.last_seen })),
        trafficHourly:            trafficRows.length > 0 ? trafficRows : defaultTrafficHourly,
        prophetHistory:           prophetHistory.map((r: any) => ({ ...r, interface: normalizeLink(r.interface) })),
        forecastSeries:           (() => {
          const normalized = forecastSeries.map((r: any) => ({ ...r, link: normalizeLink(r.link) }));
          const seen = new Map<string, any>();
          normalized.forEach(r => {
            const key = `${r.model_name}|${r.link}|${r.date}|${r.hour}|${r.direction ?? ""}`;
            if (!seen.has(key)) seen.set(key, r);
          });
          return Array.from(seen.values());
        })(),
        lstmForecastAlerts:       lstmForecastAlerts.map((r: any) => ({ ...r, link: normalizeLink(r.link) })),
        lstmForecastPredictions:  lstmForecastPredictions.map((r: any) => ({ ...r, link: normalizeLink(r.link) })),
        lstmForecastMetrics:      lstmForecastMetrics.map((r: any) => ({ ...r, link: normalizeLink(r.link) })),
        loading:                  false,
        error:                    null,
        refresh:                  () => fetchAll(true),
      });
    }).catch((err) => {
      console.warn("API unavailable, using static data:", err.message);
      hadErrorRef.current = true;
      setState((s) => ({ ...s, loading: false, error: "backend_offline" }));
    });
  };

  // Initial load
  useEffect(() => { fetchAll(); }, []);

  // Expose manual refresh via context
  useEffect(() => {
    setState((s) => ({ ...s, refresh: () => fetchAll(true) }));
  }, []);

  // Poll /api/last-updated every 30 s — refetch only when DB content changed
  useEffect(() => {
    const id = setInterval(async () => {
      try {
        const { ts } = await api.getLastUpdated();
        if (ts !== lastTsRef.current || hadErrorRef.current) {
          if (lastTsRef.current || hadErrorRef.current) fetchAll(true);
          lastTsRef.current = ts;
          hadErrorRef.current = false;
        }
      } catch {
        // backend offline — ignore silently
      }
    }, 30_000);
    return () => clearInterval(id);
  }, []);

  return <DataContext.Provider value={state}>{children}</DataContext.Provider>;
}

export function useData() {
  return useContext(DataContext);
}
