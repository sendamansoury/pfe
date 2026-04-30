import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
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

interface DataState {
  lstmAnomalies:        LSTMAnomalyLink[];
  prophetAlerts:        ProphetAlertRow[];
  predictions:          PredictionRow[];
  autoencoderResults:   AutoencoderLinkResult[];
  anomalies:            Anomaly[];
  historicalAnomalies:  { date: string; count: number }[];
  devices:              Device[];
  loading:              boolean;
  error:                string | null;
}

const defaultState: DataState = {
  lstmAnomalies:       defaultLstmAnomalies,
  prophetAlerts:       defaultProphetAlerts,
  predictions:         defaultPredictions,
  autoencoderResults:  defaultAutoencoderResults,
  anomalies:           defaultAnomalies,
  historicalAnomalies: defaultHistorical,
  devices:             defaultDevices,
  loading:             false,
  error:               null,
};

const DataContext = createContext<DataState>(defaultState);

export function DataProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<DataState>(defaultState);

  useEffect(() => {
    setState((s) => ({ ...s, loading: true, error: null }));

    Promise.all([
      api.getLstmAnomalies(),
      api.getProphetAlerts(),
      api.getPredictions(),
      api.getAutoencoderResults(),
      api.getAnomalies(),
      api.getHistoricalAnomalies(),
      api.getDevices(),
    ])
      .then(([lstm, prophet, preds, ae, anomalies, historical, devices]) => {
        setState({
          lstmAnomalies:       lstm,
          prophetAlerts:       prophet,
          predictions:         preds,
          autoencoderResults:  ae,
          anomalies:           anomalies.map((a: any) => ({ ...a, id: a.id_str })),
          historicalAnomalies: historical,
          devices:             devices.map((d: any) => ({ ...d, lastSeen: d.last_seen })),
          loading:             false,
          error:               null,
        });
      })
      .catch((err) => {
        console.warn("API unavailable, using static data:", err.message);
        setState((s) => ({ ...s, loading: false, error: "backend_offline" }));
      });
  }, []);

  return <DataContext.Provider value={state}>{children}</DataContext.Provider>;
}

export function useData() {
  return useContext(DataContext);
}
