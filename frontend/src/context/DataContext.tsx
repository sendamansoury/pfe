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

interface DataState {
  lstmAnomalies:        LSTMAnomalyLink[];
  prophetAlerts:        ProphetAlertRow[];
  predictions:          PredictionRow[];
  autoencoderResults:   AutoencoderLinkResult[];
  anomalies:            Anomaly[];
  historicalAnomalies:  { date: string; count: number }[];
  devices:              Device[];
  trafficHourly:        TrafficHourlyRow[];
  forecastSeries:            ForecastSeriesRow[];
  lstmForecastAlerts:        LSTMForecastAlertRow[];
  lstmForecastPredictions:   LSTMForecastPredictionRow[];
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
  trafficHourly:       [],
  forecastSeries:           [],
  lstmForecastAlerts:       [],
  lstmForecastPredictions:  [],
  loading:                  false,
  error:               null,
};

const DataContext = createContext<DataState>(defaultState);

export function DataProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<DataState>(defaultState);
  const lastTsRef = useRef<string>("");

  const fetchAll = (silent = false) => {
    if (!silent) setState((s) => ({ ...s, loading: true, error: null }));

    return Promise.all([
      api.getLstmAnomalies(),
      api.getProphetAlerts(),
      api.getPredictions(),
      api.getAutoencoderResults(),
      api.getAnomalies(),
      api.getHistoricalAnomalies(),
      api.getDevices(),
      api.getTraffic(),
      api.getForecastSeries(),
      api.getLSTMForecastAlerts(),
      api.getLSTMForecastPredictions(),
    ])
      .then(([lstm, prophet, preds, ae, anomalies, historical, devices, traffic, forecastSeries, lstmForecastAlerts, lstmForecastPredictions]) => {
        setState({
          lstmAnomalies:            lstm,
          prophetAlerts:            prophet,
          predictions:              preds,
          autoencoderResults:       ae,
          anomalies:                anomalies.map((a: any) => ({ ...a, id: a.id_str })),
          historicalAnomalies:      historical,
          devices:                  devices.map((d: any) => ({ ...d, lastSeen: d.last_seen })),
          trafficHourly:            traffic,
          forecastSeries:           forecastSeries,
          lstmForecastAlerts:       lstmForecastAlerts,
          lstmForecastPredictions:  lstmForecastPredictions,
          loading:                  false,
          error:                    null,
        });
      })
      .catch((err) => {
        console.warn("API unavailable, using static data:", err.message);
        setState((s) => ({ ...s, loading: false, error: "backend_offline" }));
      });
  };

  // Initial load
  useEffect(() => { fetchAll(); }, []);

  // Expose manual refresh via context
  useEffect(() => {
    setState((s) => ({ ...s, refresh: () => fetchAll(true) }));
  }, []);

  // Poll /api/last-updated every 2 s — refetch all data only when DB changed
  useEffect(() => {
    const id = setInterval(async () => {
      try {
        const { ts } = await api.getLastUpdated();
        if (ts !== lastTsRef.current) {
          if (lastTsRef.current) fetchAll(true);
          lastTsRef.current = ts;
        }
      } catch {
        // backend offline — ignore silently
      }
    }, 2_000);
    return () => clearInterval(id);
  }, []);

  return <DataContext.Provider value={state}>{children}</DataContext.Provider>;
}

export function useData() {
  return useContext(DataContext);
}
