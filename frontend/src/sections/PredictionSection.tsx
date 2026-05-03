import { useState, useMemo } from "react";
import {
  TrendingUp, Activity, BarChart2, Waves, CheckCircle, AlertTriangle, RefreshCw,
} from "lucide-react";
import {
  XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine, BarChart, Bar, Cell, LabelList, LineChart, Line,
} from "recharts";
import { ALL_LINKS, type LinkName } from "../data/realData";
import { useData, type LSTMForecastPredictionRow } from "../context/DataContext";

// ─── Static model metrics ────────────────────────────────────────────────────

const ARIMA_METRICS: Record<string, { aic: number; bic: number; mae: number; rmse: number; mape: number }> = {
  "GAB_0012→GAB_0016": { aic: -4851.47, bic: -4822.28, mae: 0.0001, rmse: 0.0001, mape: 0.04 },
  "GAB_0012→GAB_0027": { aic: 3959.50,  bic: 3981.39,  mae: 747.79,  rmse: 983.91,  mape: 27.15 },
  "GAB_0016→GAB_0012": { aic: -4631.11, bic: -4605.54, mae: 0.0001, rmse: 0.0001, mape: 0.12 },
  "GAB_0016→GAB_0027": { aic: 2869.23,  bic: 2898.45,  mae: 92.82,   rmse: 112.79,  mape: 30.55 },
  "GAB_0027→GAB_0012": { aic: 2866.21,  bic: 2888.09,  mae: 95.88,   rmse: 147.04,  mape: 17.54 },
  "GAB_0027→GAB_0016": { aic: 2032.11,  bic: 2057.67,  mae: 14.20,   rmse: 17.14,   mape: 31.50 },
};

const SARIMA_METRICS: Record<string, { aic: number; bic: number; mae: number; rmse: number; mape: number }> = {
  "GAB_0012→GAB_0016": { aic: -3484.15, bic: -3477.25, mae: 0.00,    rmse: 0.00,    mape: 0.05 },
  "GAB_0012→GAB_0027": { aic: 3236.06,  bic: 3242.96,  mae: 683.79,  rmse: 739.22,  mape: 25.06 },
  "GAB_0016→GAB_0012": { aic: -3269.32, bic: -3262.41, mae: 0.00,    rmse: 0.00,    mape: 0.11 },
  "GAB_0016→GAB_0027": { aic: 2337.14,  bic: 2344.06,  mae: 46.82,   rmse: 53.02,   mape: 13.56 },
  "GAB_0027→GAB_0012": { aic: 3235.42,  bic: 3242.32,  mae: 675.06,  rmse: 731.09,  mape: 24.72 },
  "GAB_0027→GAB_0016": { aic: 2338.16,  bic: 2345.07,  mae: 47.65,   rmse: 53.82,   mape: 13.88 },
};

const LSTM_METRICS: Record<string, { in_mae: number; in_rmse: number; in_mape: number; out_mae: number; out_rmse: number; out_mape: number }> = {
  "GAB_0012→GAB_0016": { in_mae: 0.0,    in_rmse: 0.0001, in_mape: 0.03,  out_mae: 0.0,    out_rmse: 0.0001, out_mape: 0.07 },
  "GAB_0012→GAB_0027": { in_mae: 434.89, in_rmse: 554.64, in_mape: 18.94, out_mae: 66.08,  out_rmse: 91.22,  out_mape: 15.34 },
  "GAB_0016→GAB_0012": { in_mae: 0.0001, in_rmse: 0.0001, in_mape: 0.09,  out_mae: 0.0001, out_rmse: 0.0001, out_mape: 0.07 },
  "GAB_0016→GAB_0027": { in_mae: 65.76,  in_rmse: 79.52,  in_mape: 26.33, out_mae: 12.26,  out_rmse: 15.18,  out_mape: 23.59 },
  "GAB_0027→GAB_0012": { in_mae: 91.79,  in_rmse: 113.92, in_mape: 24.0,  out_mae: 531.75, out_rmse: 672.32, out_mape: 27.24 },
  "GAB_0027→GAB_0016": { in_mae: 8.45,   in_rmse: 10.46,  in_mape: 19.9,  out_mae: 50.64,  out_rmse: 63.25,  out_mape: 20.87 },
};

// ─── Congestion classification ────────────────────────────────────────────────

type CongLevel = "Normal" | "Attention" | "Alerte" | "Critique";

const CONG_COLORS: Record<CongLevel, string> = {
  Normal:    "#22c55e",

  Attention: "#f97316",
  Alerte:    "#ef4444",
  Critique:  "#dc2626",
};

function classifyPct(pct: number): CongLevel {
  if (pct >= 95) return "Critique";
  if (pct >= 85) return "Alerte";
  if (pct >= 75) return "Attention";

  return "Normal";
}

function classifyArima(value: number, p90: number): CongLevel {
  if (p90 <= 0) return "Normal";
  const r = value / p90;
  if (r < 1.00) return "Normal";
  if (r < 1.10) return "Attention";
  if (r < 1.25) return "Alerte";
  return "Critique";
}

function classifySarima(value: number, p90: number): CongLevel {
  if (p90 <= 0) return "Normal";
  const r = value / p90;
  if (r < 1.00) return "Normal";
  if (r < 1.10) return "Attention";
  if (r < 1.25) return "Alerte";
  return "Critique";
}

function classifyLstm(value: number, p90: number): CongLevel {
  if (p90 <= 0) return "Normal";
  const r = value / p90;
  if (r < 1.00) return "Normal";
  if (r < 1.10) return "Attention";
  if (r < 1.25) return "Alerte";
  return "Critique";
}

// P90 of an array
function p90(arr: number[]): number {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.floor(s.length * 0.9)];
}

function linkKey(link: string): string {
  const nodes = (link.match(/GAB_?\d{4}/g) ?? []).map((node) => node.replace(/^GAB_?/, "GAB_"));
  return nodes.length >= 2 ? `${nodes[0]}→${nodes[1]}` : link.trim();
}

function sameLink(a: string, b: string): boolean {
  return linkKey(a) === linkKey(b);
}

function shortLabel(date: string, hour: string): string {
  return `${date.slice(5).replace("-", "/")} ${hour}`;
}

// ─── Model config ─────────────────────────────────────────────────────────────

type ForecastModel = "Prophet" | "LSTM Forecasting" | "ARIMA" | "SARIMA";

const MODEL_CONFIGS = [
  { id: "Prophet" as ForecastModel,          desc: "Décomposition additive saisonnière", color: "#f97316", icon: TrendingUp, date: null },
  { id: "LSTM Forecasting" as ForecastModel, desc: "Réseau récurrent seq2seq",           color: "#8b5cf6", icon: Activity,   date: null },
  { id: "ARIMA" as ForecastModel,            desc: "AutoRégressif Intégré MA",           color: "#22c55e", icon: BarChart2,  date: "24h prévues" },
  { id: "SARIMA" as ForecastModel,           desc: "ARIMA avec composante saisonnière",  color: "#06b6d4", icon: Waves,      date: "24h prévues" },
];

// ─── Tooltip ─────────────────────────────────────────────────────────────────

const ChartTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  const visible = payload.filter((e: any) => e.value != null && !["band_hi", "band_lo", "bg"].includes(e.dataKey));
  if (!visible.length) return null;
  return (
    <div className="rounded-xl p-3 shadow-xl" style={{ background: "#161616", border: "1px solid #2a2a2a", minWidth: 190 }}>
      <p className="text-xs mb-2 font-semibold" style={{ color: "#666" }}>{label}</p>
      {visible.map((e: any, i: number) => (
        <div key={i} className="flex items-center justify-between gap-4 text-xs mb-1">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: e.color || e.stroke }} />
            <span style={{ color: "#888" }}>{e.name}</span>
          </div>
          <span className="font-bold font-mono" style={{ color: "#f0f0f0" }}>
            {typeof e.value === "number" ? e.value.toFixed(4) : e.value}
          </span>
        </div>
      ))}
    </div>
  );
};

// ─── Congestion bar row ───────────────────────────────────────────────────────

function CongBar({ level, hours, total }: { level: CongLevel; hours: number; total: number }) {
  const color = CONG_COLORS[level];
  const pct = total > 0 ? (hours / total) * 100 : 0;
  return (
    <div className="flex items-center gap-3">
      <span className="text-xs w-20 flex-shrink-0 font-semibold" style={{ color }}>{level}</span>
      <div className="flex-1 h-5 rounded-full overflow-hidden" style={{ background: "#111" }}>
        <div
          className="h-full rounded-full flex items-center justify-end pr-2 transition-all"
          style={{ width: `${Math.max(pct, hours > 0 ? 3 : 0)}%`, background: `${color}60` }}
        >
          {hours > 0 && <span className="font-bold text-white" style={{ fontSize: "9px" }}>{hours}h</span>}
        </div>
      </div>
      <span className="text-xs w-10 text-right font-mono" style={{ color: "#555" }}>
        {pct.toFixed(0)}%
      </span>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function PredictionSection() {
  const { predictions, prophetAlerts, trafficHourly, forecastSeries, lstmForecastAlerts, lstmForecastPredictions, loading, refresh } = useData();

  const [selectedModel, setSelectedModel] = useState<ForecastModel>("Prophet");
  const [selectedLink, setSelectedLink] = useState<LinkName>("GAB_0012→GAB_0016");

  const modelCfg = MODEL_CONFIGS.find((m) => m.id === selectedModel)!;
  const ACCENT = modelCfg.color;

  // ── P90 thresholds from historical traffic ────────────────────────────────────
  const p90Inbound = useMemo(() => {
    const vals = trafficHourly.filter((r) => sameLink(r.link, selectedLink)).map((r) => r.inbound_mbps);
    return p90(vals);
  }, [trafficHourly, selectedLink]);

  const p90Outbound = useMemo(() => {
    const vals = trafficHourly.filter((r) => sameLink(r.link, selectedLink)).map((r) => r.outbound_mbps);
    return p90(vals);
  }, [trafficHourly, selectedLink]);

  // P90 from forecastSeries DB (computed during training) — used as primary threshold for ARIMA/SARIMA
  const arimaP90Inbound = useMemo(() => {
    const row = forecastSeries.find((r) =>
      r.model_name === selectedModel &&
      sameLink(r.link, selectedLink) &&
      (r.direction === "Inbound" || !r.direction) &&
      r.p90 != null
    );
    return row?.p90 ?? p90Inbound;
  }, [forecastSeries, selectedModel, selectedLink, p90Inbound]);

  const arimaP90Outbound = useMemo(() => {
    const row = forecastSeries.find((r) =>
      r.model_name === selectedModel &&
      sameLink(r.link, selectedLink) &&
      r.direction === "Outbound" &&
      r.p90 != null
    );
    return row?.p90 ?? p90Outbound;
  }, [forecastSeries, selectedModel, selectedLink, p90Outbound]);

  const arimaForecastP90Inbound = useMemo(() => {
    const vals = forecastSeries
      .filter((r) => r.model_name === selectedModel && sameLink(r.link, selectedLink) && (r.direction === "Inbound" || !r.direction))
      .map((r) => r.forecast_mbps);
    return p90(vals);
  }, [forecastSeries, selectedModel, selectedLink]);

  const arimaForecastP90Outbound = useMemo(() => {
    const vals = forecastSeries
      .filter((r) => r.model_name === selectedModel && sameLink(r.link, selectedLink) && r.direction === "Outbound")
      .map((r) => r.forecast_mbps);
    return p90(vals);
  }, [forecastSeries, selectedModel, selectedLink]);

  const arimaThresholdIn = arimaP90Inbound || p90Inbound || arimaForecastP90Inbound || 0.001;
  const arimaThresholdOut = arimaP90Outbound || p90Outbound || arimaForecastP90Outbound || 0.001;

  // ── Chart data per model ──────────────────────────────────────────────────────

  const chartData = useMemo(() => {
    if (selectedModel === "Prophet") {
      const realMap = new Map(
        trafficHourly
          .filter((r) => sameLink(r.link, selectedLink))
          .map((r) => [`${r.date}_${r.hour}`, r])
      );
      const predInMap = new Map(
        predictions
          .filter((r) => sameLink(r.link, selectedLink) && (r.direction === "Inbound" || !r.direction))
          .map((r) => [`${r.date}_${r.hour}`, r])
      );
      const predOutMap = new Map(
        predictions
          .filter((r) => sameLink(r.link, selectedLink) && r.direction === "Outbound")
          .map((r) => [`${r.date}_${r.hour}`, r])
      );
      const allKeys = [...new Set([...realMap.keys(), ...predInMap.keys(), ...predOutMap.keys()])].sort();

      return allKeys.map((key) => {
        const real = realMap.get(key);
        const pIn = predInMap.get(key);
        const pOut = predOutMap.get(key);
        const sep = key.indexOf("_");
        const date = key.slice(0, sep);
        const hour = key.slice(sep + 1);

        return {
          label: shortLabel(date, hour),
          real_in: real?.inbound_mbps ?? null,
          real_out: real?.outbound_mbps ?? null,
          predicted_in: pIn ? Number(pIn.yhat) : null,
          predicted_out: pOut ? Number(pOut.yhat) : null,
          band_in_hi: pIn ? Number(pIn.yhat_upper) : null,
          band_in_lo: pIn ? Number(pIn.yhat_lower) : null,
          band_out_hi: pOut ? Number(pOut.yhat_upper) : null,
          band_out_lo: pOut ? Number(pOut.yhat_lower) : null,
          // Tableau / légende : valeurs « principales » côté entrant (rétrocompat)
          predicted: pIn ? Number(pIn.yhat) : null,
          band_hi: pIn ? Number(pIn.yhat_upper) : null,
          band_lo: pIn ? Number(pIn.yhat_lower) : null,
          congestion: pIn ? (pIn.congestion as CongLevel) : "Normal",
          pct: pIn ? Number(pIn.pct_p90) : 0,
        };
      });
    }

    if (selectedModel === "ARIMA" || selectedModel === "SARIMA") {
      const realMap = new Map(
        trafficHourly
          .filter((r) => sameLink(r.link, selectedLink))
          .map((r) => [`${r.date}_${r.hour}`, r])
      );
      const fcInMap = new Map(
        forecastSeries
          .filter((r) => r.model_name === selectedModel && sameLink(r.link, selectedLink) && (r.direction === "Inbound" || !r.direction))
          .map((r) => [`${r.date}_${r.hour}`, r])
      );
      const fcOutMap = new Map(
        forecastSeries
          .filter((r) => r.model_name === selectedModel && sameLink(r.link, selectedLink) && r.direction === "Outbound")
          .map((r) => [`${r.date}_${r.hour}`, r])
      );
      const allKeys = [...new Set([...realMap.keys(), ...fcInMap.keys(), ...fcOutMap.keys()])].sort();
      return allKeys.map((key) => {
        const real  = realMap.get(key);
        const fcIn  = fcInMap.get(key);
        const fcOut = fcOutMap.get(key);
        const sep   = key.indexOf("_");
        const date  = key.slice(0, sep);
        const hour  = key.slice(sep + 1);
        return {
          label:         shortLabel(date, hour),
          real_in:       real?.inbound_mbps  ?? null,
          real_out:      real?.outbound_mbps ?? null,
          predicted_in:  fcIn  ? Number(fcIn.forecast_mbps)  : null,
          predicted_out: fcOut ? Number(fcOut.forecast_mbps) : null,
          predicted:     fcIn  ? Number(fcIn.forecast_mbps)  : null,  // backward compat for BarChart
        };
      });
    }

    // LSTM — unified timeline: real + predicted overlaid by timestamp
    // Historical LSTM predictions overlay on real data; future 24h rows have no real data.
    const realMap = new Map(
      trafficHourly
        .filter((r) => sameLink(r.link, selectedLink))
        .map((r) => [`${r.date}_${r.hour}`, r])
    );
    const predInMap = new Map(
      (lstmForecastPredictions as LSTMForecastPredictionRow[])
        .filter((r) => sameLink(r.link, selectedLink) && r.direction === "Inbound")
        .map((r) => [`${r.date}_${r.hour}`, r])
    );
    const predOutMap = new Map(
      (lstmForecastPredictions as LSTMForecastPredictionRow[])
        .filter((r) => sameLink(r.link, selectedLink) && r.direction === "Outbound")
        .map((r) => [`${r.date}_${r.hour}`, r])
    );
    // Union of all timestamps, sorted chronologically
    const allLstmKeys = [...new Set([...realMap.keys(), ...predInMap.keys(), ...predOutMap.keys()])].sort();
    return allLstmKeys.map((key) => {
      const real = realMap.get(key);
      const pIn  = predInMap.get(key);
      const pOut = predOutMap.get(key);
      const sep  = key.indexOf("_");
      const date = key.slice(0, sep);
      const hour = key.slice(sep + 1);
      return {
        label:         shortLabel(date, hour),
        real_in:       real?.inbound_mbps  ?? null,
        real_out:      real?.outbound_mbps ?? null,
        predicted_in:  pIn?.predicted_mbps  ?? null,
        predicted_out: pOut?.predicted_mbps ?? null,
      };
    });
  }, [selectedModel, selectedLink, predictions, trafficHourly, forecastSeries, lstmForecastPredictions]);

  // ── Prophet P90 par direction (must be before congDist) ─────────────────────

  const prophetP90In = useMemo(() => {
    const r = predictions.find(
      (p) => sameLink(p.link, selectedLink) && (p.direction === "Inbound" || !p.direction)
    );
    return r?.p90 ?? 0;
  }, [predictions, selectedLink]);

  const prophetP90Out = useMemo(() => {
    const r = predictions.find((p) => sameLink(p.link, selectedLink) && p.direction === "Outbound");
    return r?.p90 ?? prophetP90In;
  }, [predictions, selectedLink, prophetP90In]);

  const p90Val = prophetP90In;
  const prophetAlert = prophetAlerts.find((r) => r.liaison === selectedLink);

  // ── Congestion distribution for forecast day ───────────────────────────────

  const congDist = useMemo(() => {
    const zeroIn: Record<CongLevel, number> = { Normal: 0, Attention: 0, Alerte: 0, Critique: 0 };
    const zeroOut: Record<CongLevel, number> = { Normal: 0, Attention: 0, Alerte: 0, Critique: 0 };

    if (selectedModel === "Prophet") {
      const lastIn = chartData.filter((r: any) => r.predicted_in != null).slice(-24);
      lastIn.forEach((r: any) => {
        const raw = predictions.find(
          (p) => sameLink(p.link, selectedLink) && (p.direction === "Inbound" || !p.direction) && shortLabel(p.date, p.hour) === r.label
        );
        const lvl = (raw?.congestion as CongLevel)
          || classifyPct(raw != null ? Number(raw.pct_p90) : prophetP90In > 0 && r.predicted_in != null ? (r.predicted_in / prophetP90In) * 100 : 0);
        zeroIn[lvl] = (zeroIn[lvl] || 0) + 1;
      });
      const lastOut = chartData.filter((r: any) => r.predicted_out != null).slice(-24);
      lastOut.forEach((r: any) => {
        const raw = predictions.find(
          (p) => sameLink(p.link, selectedLink) && p.direction === "Outbound" && shortLabel(p.date, p.hour) === r.label
        );
        const lvl = (raw?.congestion as CongLevel)
          || classifyPct(prophetP90Out > 0 && r.predicted_out != null ? (r.predicted_out / prophetP90Out) * 100 : 0);
        zeroOut[lvl] = (zeroOut[lvl] || 0) + 1;
      });
      return { in: zeroIn, out: zeroOut };
    }

    if (selectedModel === "ARIMA" || selectedModel === "SARIMA") {
      const clf = selectedModel === "SARIMA" ? classifySarima : classifyArima;
      chartData
        .filter((r: any) => r.predicted_in != null)
        .forEach((r: any) => { zeroIn[clf(r.predicted_in, arimaThresholdIn) as CongLevel]++; });
      chartData
        .filter((r: any) => r.predicted_out != null)
        .forEach((r: any) => { zeroOut[clf(r.predicted_out, arimaThresholdOut) as CongLevel]++; });
      return { in: zeroIn, out: zeroOut };
    }

    if (selectedModel === "LSTM Forecasting") {
      const thrIn = lstmForecastAlerts.find((r) => sameLink(r.link, selectedLink) && r.direction === "Inbound")?.threshold_mbps || p90Inbound || 0.001;
      const thrOut = lstmForecastAlerts.find((r) => sameLink(r.link, selectedLink) && r.direction === "Outbound")?.threshold_mbps || p90Outbound || 0.001;
      
      const futureIn = (lstmForecastPredictions as LSTMForecastPredictionRow[])
        .filter((r) => sameLink(r.link, selectedLink) && r.direction === "Inbound")
        .sort((a, b) => a.date.localeCompare(b.date) || a.hour.localeCompare(b.hour))
        .slice(-24);
      futureIn.forEach((r) => {
        zeroIn[classifyLstm(r.predicted_mbps, thrIn)]++;
      });

      const futureOut = (lstmForecastPredictions as LSTMForecastPredictionRow[])
        .filter((r) => sameLink(r.link, selectedLink) && r.direction === "Outbound")
        .sort((a, b) => a.date.localeCompare(b.date) || a.hour.localeCompare(b.hour))
        .slice(-24);
      futureOut.forEach((r) => {
        zeroOut[classifyLstm(r.predicted_mbps, thrOut)]++;
      });

      return { in: zeroIn, out: zeroOut };
    }

    return { in: zeroIn, out: zeroOut };
  }, [selectedModel, selectedLink, predictions, chartData, p90Inbound, p90Outbound, arimaThresholdIn, arimaThresholdOut, lstmForecastAlerts, lstmForecastPredictions, prophetP90In, prophetP90Out]);

  const congTotalIn = Object.values(congDist.in).reduce((s, v) => s + v, 0);
  const congTotalOut = Object.values(congDist.out).reduce((s, v) => s + v, 0);

  // ── LSTM threshold lines ───────────────────────────────────────────────────

  const lstmAlerts = lstmForecastAlerts.filter((r) => sameLink(r.link, selectedLink));
  const lstmThrIn  = lstmAlerts.find((r) => r.direction === "Inbound")?.threshold_mbps;
  const lstmThrOut = lstmAlerts.find((r) => r.direction === "Outbound")?.threshold_mbps;

  // ── Link pill stats ───────────────────────────────────────────────────────

  const linkStats = useMemo(() => {
    return ALL_LINKS.map((link) => {
      let val = 0;
      let label = "";
      if (selectedModel === "Prophet") {
        const alert = prophetAlerts.find((r) => r.liaison === link);
        val = alert ? alert.h_alerte + alert.h_critique : 0;
        label = `${val}h alerte`;
      } else if (selectedModel === "ARIMA" || selectedModel === "SARIMA") {
        const fRows = forecastSeries.filter(
          (r) => r.model_name === selectedModel && sameLink(r.link, link)
        );
        val = fRows.length ? Math.max(...fRows.map((r) => r.forecast_mbps)) : 0;
        label = `${val.toFixed(2)} max`;
      } else {
        const a = lstmForecastAlerts.find((r) => sameLink(r.link, link) && r.direction === "Inbound");
        val = a?.pct ?? 0;
        label = `${val.toFixed(0)}%`;
      }
      return { link, val, label };
    });
  }, [selectedModel, prophetAlerts, forecastSeries, lstmForecastAlerts]);

  // ── Forecast stats summary ────────────────────────────────────────────────

  const forecastVals = chartData.map((r: any) => r.predicted_in ?? r.predicted).filter((v: any) => v != null) as number[];
  const maxPred = forecastVals.length ? Math.max(...forecastVals) : 0;
  const avgPred = forecastVals.length ? forecastVals.reduce((s, v) => s + v, 0) / forecastVals.length : 0;

  const predTableRows = useMemo(() => chartData.slice().reverse().slice(0, 72), [chartData]);

  /** Métriques affichage tableau par ligne et direction (tous modèles). */
  const predMetricsForRow = (row: any, dir: "Inbound" | "Outbound") => {
    const isIn = dir === "Inbound";
    let threshold = 0.001;
    if (selectedModel === "Prophet") {
      threshold = isIn ? prophetP90In : prophetP90Out;
    } else if (selectedModel === "ARIMA" || selectedModel === "SARIMA") {
      threshold = isIn ? arimaThresholdIn : arimaThresholdOut;
    } else {
      threshold = isIn
        ? (lstmForecastAlerts.find((r) => sameLink(r.link, selectedLink) && r.direction === "Inbound")?.threshold_mbps || p90Inbound || 0.001)
        : (lstmForecastAlerts.find((r) => sameLink(r.link, selectedLink) && r.direction === "Outbound")?.threshold_mbps || p90Outbound || 0.001);
    }

    const real = isIn ? row.real_in : row.real_out;
    const pred = isIn ? row.predicted_in : row.predicted_out;

    let pct = 0;
    let lvl: CongLevel = "Normal";

    if (selectedModel === "Prophet") {
      if (isIn) {
        pct = row.pct;
        lvl = (row.congestion as CongLevel) || classifyPct(pct);
      } else {
        const raw = predictions.find(
          (p) => sameLink(p.link, selectedLink) && p.direction === "Outbound" && shortLabel(p.date, p.hour) === row.label
        );
        pct = raw != null ? Number(raw.pct_p90) : prophetP90Out > 0 && pred != null ? (pred / prophetP90Out) * 100 : 0;
        lvl = (raw?.congestion as CongLevel) || classifyPct(pct);
      }
    } else if (selectedModel === "ARIMA" || selectedModel === "SARIMA") {
      if (pred != null) {
        pct = threshold > 0 ? (pred / threshold) * 100 : 0;
        lvl = (selectedModel === "SARIMA" ? classifySarima(pred, threshold) : classifyArima(pred, threshold)) as CongLevel;
      }
    } else if (selectedModel === "LSTM Forecasting") {
      if (pred != null) {
        pct = threshold > 0 ? (pred / threshold) * 100 : 0;
        lvl = classifyLstm(pred, threshold);
      }
    }

    return { real, pred, pct, lvl, threshold };
  };

  return (
    <div className="space-y-6">

      {/* ── 1. Model selector ─────────────────────────────────────────────── */}
      <div className="rounded-2xl p-5" style={{ background: "#111", border: "1px solid #222" }}>
        <div className="flex items-center justify-between mb-4">
          <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: "#444" }}>
            Sélectionner le modèle de prédiction
          </p>
          <button onClick={refresh} disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all"
            style={{ background: "#1a1a1a", border: "1px solid #333", color: loading ? "#444" : "#aaa" }}
            title="Recharger les données depuis le backend">
            <RefreshCw size={11} className={loading ? "animate-spin" : ""} />
            Rafraîchir
          </button>
        </div>
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
          {MODEL_CONFIGS.map((m) => {
            const Icon = m.icon;
            const active = selectedModel === m.id;
            return (
              <button
                key={m.id}
                onClick={() => setSelectedModel(m.id)}
                className="rounded-xl p-4 text-left transition-all"
                style={{
                  background: active ? `${m.color}18` : "#0d0d0d",
                  border: `1px solid ${active ? m.color + "55" : "#1e1e1e"}`,
                  boxShadow: active ? `0 0 24px ${m.color}22` : "none",
                }}
              >
                <div className="w-8 h-8 rounded-lg flex items-center justify-center mb-3"
                  style={{ background: `${m.color}25` }}>
                  <Icon size={16} style={{ color: m.color }} />
                </div>
                <p className="text-sm font-bold mb-0.5" style={{ color: active ? m.color : "#bbb" }}>{m.id}</p>
                <p className="text-xs leading-tight" style={{ color: "#555" }}>{m.desc}</p>
                {m.date && (
                  <p className="text-xs mt-2 font-mono" style={{ color: active ? m.color + "bb" : "#3a3a3a" }}>
                    Prévision : {m.date}
                  </p>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── 2. Link selector ──────────────────────────────────────────────── */}
      <div className="rounded-2xl p-4" style={{ background: "#1a1a1a", border: "1px solid #2a2a2a" }}>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-semibold flex-shrink-0" style={{ color: "#555" }}>Liaison :</span>
          {linkStats.map(({ link, val, label }) => {
            const active = selectedLink === link;
            const color = selectedModel === "LSTM Forecasting"
              ? val >= 80 ? "#dc2626" : val >= 40 ? "#f97316" : ACCENT
              : ACCENT;
            return (
              <button key={link} onClick={() => setSelectedLink(link as LinkName)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition-all"
                style={{
                  background: active ? `${color}22` : "#111",
                  border: `1px solid ${active ? color + "55" : "#2a2a2a"}`,
                  color: active ? color : "#666",
                }}>
                <span className="w-1.5 h-1.5 rounded-full" style={{ background: active ? color : "#444" }} />
                {link}
                <span className="opacity-60 text-xs">· {label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── 3. Prophet — Inbound / Outbound (deux courbes) ─────────────────── */}
      {selectedModel === "Prophet" && (() => {
        const maxIn = chartData.length
          ? Math.max(
              ...chartData.flatMap((r: any) => [r.real_in, r.predicted_in].filter((v) => v != null) as number[]),
              0.001
            )
          : 0.001;
        const maxOut = chartData.length
          ? Math.max(
              ...chartData.flatMap((r: any) => [r.real_out, r.predicted_out].filter((v) => v != null) as number[]),
              0.001
            )
          : 0.001;

        const prophetLinePanel = (
          title: string,
          accent: string,
          maxY: number,
          realKey: "real_in" | "real_out",
          predKey: "predicted_in" | "predicted_out",
          p90Line: number,
        ) => (
          <div className="rounded-2xl p-4" style={{ background: "#161B22", border: "1px solid #30363d" }}>
            <div className="mb-3">
              <p className="text-sm font-bold" style={{ color: accent }}>{title}</p>
              <p className="text-xs mt-0.5" style={{ color: "#5a7a92" }}>{chartData.length} points · réel vs prédit</p>
            </div>
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={chartData} margin={{ top: 12, right: 28, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#21262D" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: "#5a7a92", fontSize: 8 }} axisLine={false} tickLine={false} minTickGap={30} />
                <YAxis domain={[0, Math.ceil(maxY * 1.08 * 100) / 100]} tick={{ fill: "#5a7a92", fontSize: 8 }} axisLine={false} tickLine={false} width={68} tickFormatter={(v: number) => v.toFixed(2)} />
                <Tooltip content={<ChartTooltip />} cursor={{ stroke: "#ffffff20" }} />
                <Line type="monotone" dataKey={realKey} name="Réel" stroke="#6366f1" strokeWidth={1.5} dot={false} connectNulls />
                <Line type="monotone" dataKey={predKey} name="Prédit" stroke={accent} strokeWidth={2.4} dot={false} connectNulls />
                {p90Line > 0 && (
                  <ReferenceLine y={p90Line} stroke="#ef4444" strokeDasharray="4 4" strokeWidth={1.5}
                    label={{ value: `P90 (${p90Line.toFixed(2)})`, fill: "#ef4444", fontSize: 10, position: "insideTopRight" }} />
                )}
              </LineChart>
            </ResponsiveContainer>
            <div className="flex flex-wrap items-center gap-4 mt-3 justify-end">
              {[
                ["Réel", "#6366f1"],
                ["Prédit", accent],
              ].map(([label, color]) => (
                <span key={`${title}-${label}`} className="inline-flex items-center gap-1.5 text-xs" style={{ color }}>
                  <span style={{ width: 18, height: 2, background: color, display: "inline-block" }} />
                  {label}
                </span>
              ))}
            </div>
          </div>
        );

        return (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {prophetLinePanel(
              `Prophet · Inbound · ${selectedLink}`,
              "#00D4FF",
              maxIn,
              "real_in",
              "predicted_in",
              prophetP90In,
            )}
            {prophetLinePanel(
              `Prophet · Outbound · ${selectedLink}`,
              "#FF6B35",
              maxOut,
              "real_out",
              "predicted_out",
              prophetP90Out,
            )}
          </div>
        );
      })()}

      {/* ── 3a. Évaluation trafic IN / OUT séparées (ARIMA / SARIMA / LSTM) ── */}
      {selectedModel !== "Prophet" && (() => {
        const maxIn = chartData.length
          ? Math.max(
              ...chartData.flatMap((r: any) => [r.real_in, r.predicted_in].filter((v) => v != null) as number[]),
              0.001
            )
          : 0.001;
        const maxOut = chartData.length
          ? Math.max(
              ...chartData.flatMap((r: any) => [r.real_out, r.predicted_out].filter((v) => v != null) as number[]),
              0.001
            )
          : 0.001;

        const thrInLine = selectedModel === "LSTM Forecasting" ? (lstmThrIn ?? 0) : arimaThresholdIn;
        const thrOutLine = selectedModel === "LSTM Forecasting" ? (lstmThrOut ?? 0) : arimaThresholdOut;

        const evoPanel = (
          dirLabel: "Inbound" | "Outbound",
          accent: string,
          maxY: number,
          realKey: "real_in" | "real_out",
          predKey: "predicted_in" | "predicted_out",
          p90Line: number,
        ) => (
          <div className="rounded-2xl p-4" style={{ background: "#161B22", border: "1px solid #30363d" }}>
            <div className="mb-3">
              <p className="text-sm font-bold" style={{ color: accent }}>
                {selectedModel} · {dirLabel} · {selectedLink}
              </p>
              <p className="text-xs mt-0.5" style={{ color: "#5a7a92" }}>Réel vs prédiction (Mbps)</p>
            </div>
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={chartData} margin={{ top: 12, right: 28, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#21262D" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: "#5a7a92", fontSize: 8 }} axisLine={false} tickLine={false} minTickGap={30} />
                <YAxis domain={[0, Math.ceil(maxY * 1.08 * 100) / 100]} tick={{ fill: "#5a7a92", fontSize: 8 }} axisLine={false} tickLine={false} width={68} tickFormatter={(v: number) => v.toFixed(2)} />
                <Tooltip content={<ChartTooltip />} cursor={{ stroke: "#ffffff20" }} />
                <Line type="monotone" dataKey={realKey} name={`Réel ${dirLabel}`} stroke="#6366f1" strokeWidth={1.5} dot={false} connectNulls />
                <Line type="monotone" dataKey={predKey} name={`Prédit ${dirLabel}`} stroke={accent} strokeWidth={2.4} dot={false} connectNulls />
                {p90Line > 0 && (
                  <ReferenceLine y={p90Line} stroke={accent} strokeDasharray="4 4" strokeOpacity={0.55}
                    label={{ value: `P90`, fill: accent, fontSize: 8 }} />
                )}
              </LineChart>
            </ResponsiveContainer>
            <div className="flex flex-wrap items-center gap-4 mt-3 justify-end">
              {[
                ["Réel", "#6366f1"],
                ["Prédit", accent],
              ].map(([label, color]) => (
                <span key={`${dirLabel}-${label}`} className="inline-flex items-center gap-1.5 text-xs" style={{ color }}>
                  <span style={{ width: 18, height: 2, background: color, display: "inline-block" }} />
                  {label}
                </span>
              ))}
            </div>
          </div>
        );

        return (
          <div className="space-y-3">
            <div className="rounded-xl px-4 py-2" style={{ background: "#0d1117", border: "1px solid #30363d" }}>
              <p className="text-xs font-semibold" style={{ color: "#5a7a92" }}>
                Évaluation du trafic — une courbe par direction · {selectedModel}
              </p>
            </div>
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              {evoPanel("Inbound", "#00D4FF", maxIn, "real_in", "predicted_in", thrInLine)}
              {evoPanel("Outbound", "#FF6B35", maxOut, "real_out", "predicted_out", thrOutLine)}
            </div>
          </div>
        );
      })()}

      {/* ── 3b. Prophet — Timeline Congestion bar chart ──────────────── */}
      {selectedModel === "Prophet" && (() => {
        const LC: Record<string, string> = {
          Normal: "#6BCB77", Attention: "#FFD93D", Alerte: "#FF6B6B", Critique: "#FF0040",
        };
        type ProphetLvl = "Normal" | "Attention" | "Alerte" | "Critique";
        
        const dirs = [
          { dir: "Inbound" as const,  predKey: "predicted_in" },
          { dir: "Outbound" as const, predKey: "predicted_out" },
        ];

        const fcRows = chartData.slice(-24);
        if (!fcRows.length) return null;

        const fcDate = `${fcRows[0].label.slice(0, 5)} → ${fcRows[fcRows.length - 1].label.slice(0, 5)}`;
        
        return (
          <div className="space-y-3">
            <div className="rounded-xl px-4 py-3" style={{ background: "#0d1117", border: "1px solid #30363d" }}>
              <p className="text-sm font-bold" style={{ color: "#f97316" }}>Timeline de Congestion Prédite — 24 Dernières Heures · Prophet</p>
              <p className="text-xs mt-0.5" style={{ color: "#555" }}>📅 {fcDate} · {selectedLink}</p>
              <p className="text-xs mt-2" style={{ color: "#5a7a92" }}>Inbound en haut · Outbound en dessous</p>
            </div>
            
            <div className="flex flex-col gap-12 w-full">
              {dirs.map(({ dir, predKey }, stackIdx) => {
                const rows = fcRows.filter((r: any) => r[predKey] != null);
                if (!rows.length) return null;
                const p90Bar = dir === "Inbound" ? prophetP90In : prophetP90Out;

                const annotated = rows.map((r: any, i: number) => {
                  const val = r[predKey] as number;
                  // For Prophet, we need to find the actual congestion level from predictions since it's pre-calculated
                  const rawRow = predictions.find(p => 
                    sameLink(p.link, selectedLink) && 
                    p.direction === dir && 
                    shortLabel(p.date, p.hour) === r.label
                  );
                  const lvl = (rawRow?.congestion as ProphetLvl) || "Normal";
                  return { label: r.label, value: val, level: lvl, barColor: LC[lvl], hourLabel: i % 2 === 0 ? r.label.slice(-5) : "" };
                });

                const counts: Record<ProphetLvl, number> = { Normal: 0, Attention: 0, Alerte: 0, Critique: 0 };
                annotated.forEach((r) => counts[r.level as ProphetLvl]++);
                const worst = (["Critique", "Alerte", "Attention", "Normal"] as ProphetLvl[]).find((l) => counts[l] > 0) ?? "Normal";
                
                const topMult = 1.30;
                const maxY = annotated.length ? Math.max(...annotated.map((r) => r.value), p90Bar > 0 ? p90Bar * topMult : 0.001) : 0.001;
                const summary = (["Normal", "Attention", "Alerte", "Critique"] as ProphetLvl[]).filter((l) => counts[l] > 0).map((l) => `${l}: ${counts[l]}h`).join("  |  ");
                const fcDay = rows.length ? rows[0].label.slice(0, 5) : "";

                return (
                  <div
                    key={dir}
                    className="rounded-2xl p-5 w-full"
                    style={{ background: "#161B22", border: `1px solid ${LC[worst]}44` }}
                  >
                    <p className="text-[11px] font-bold uppercase tracking-wide mb-2" style={{ color: dir === "Inbound" ? "#00D4FF" : "#FF6B35" }}>
                      {stackIdx === 0 ? "① Inbound" : "② Outbound"} — {dir}
                    </p>
                    <p className="text-xs font-bold mb-1" style={{ color: dir === "Inbound" ? "#00D4FF" : "#FF6B35" }}>
                      {selectedLink} &nbsp;›&nbsp; {dir} &nbsp;›&nbsp; 📅 {fcDay}
                      <span className="font-normal ml-2" style={{ color: "#888" }}>| {summary}</span>
                    </p>
                    <p className="text-xs mb-3" style={{ color: "#444" }}>{p90Bar > 0 && `P90 = ${p90Bar.toFixed(2)} Mbps`}</p>
                    <ResponsiveContainer width="100%" height={260}>
                      <BarChart data={annotated} margin={{ top: 22, right: 72, left: 0, bottom: 0 }} barCategoryGap="8%">
                        <CartesianGrid strokeDasharray="3 3" stroke="#21262D" vertical={false} />
                        <XAxis dataKey="label" hide />
                        <YAxis domain={[0, Math.ceil(maxY * 1.05 * 100) / 100]} tick={{ fill: "#5a7a92", fontSize: 8 }} axisLine={false} tickLine={false} width={64} tickFormatter={(v: number) => v.toFixed(2)} />
                        <Tooltip content={<ChartTooltip />} cursor={{ fill: "#ffffff08" }} />
                        {p90Bar > 0 && <ReferenceLine y={p90Bar * 1.00} stroke={LC.Attention} strokeDasharray="4 3" strokeWidth={1}   label={{ value: `100% P90`, fill: LC.Attention, fontSize: 7, position: "insideTopRight" }} />}
                        {p90Bar > 0 && <ReferenceLine y={p90Bar * 1.10} stroke={LC.Alerte}    strokeDasharray="4 3" strokeWidth={1}   label={{ value: `110% P90`, fill: LC.Alerte,    fontSize: 7, position: "insideTopRight" }} />}
                        {p90Bar > 0 && <ReferenceLine y={p90Bar * 1.25} stroke={LC.Critique}  strokeDasharray="5 3" strokeWidth={1.5} label={{ value: `125% P90`, fill: LC.Critique,  fontSize: 7, position: "insideTopRight" }} />}
                        <Bar dataKey="value" name={`${dir} (Mbps)`} radius={[2, 2, 0, 0]}>
                          {annotated.map((entry, index) => <Cell key={`cell-${index}`} fill={entry.barColor} fillOpacity={0.85} />)}
                          <LabelList dataKey="hourLabel" position="top" style={{ fill: "#ffffff", fontSize: 7, fontWeight: 600, opacity: 0.75 }} />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                    <div className="flex items-center gap-4 mt-2 justify-end">
                      {(["Normal", "Attention", "Alerte", "Critique"] as ProphetLvl[]).map((lvl) => (
                        <div key={lvl} className="flex items-center gap-1.5">
                          <span style={{ width: 10, height: 10, borderRadius: 2, background: LC[lvl], display: "inline-block" }} />
                          <span style={{ fontSize: 9, color: counts[lvl] > 0 ? LC[lvl] : "#444", fontWeight: counts[lvl] > 0 ? 700 : 400 }}>{lvl} {counts[lvl]}h</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* ── 3c. ARIMA / SARIMA — Timeline Congestion bar chart ──────────────── */}
      {(selectedModel === "ARIMA" || selectedModel === "SARIMA") && (() => {
        const LC: Record<string, string> = {
          Normal: "#6BCB77", Attention: "#FFD93D", Alerte: "#FF6B6B", Critique: "#FF0040",
        };
        type ArimaLvl = "Normal" | "Attention" | "Alerte" | "Critique";
        const classifyVal = (v: number, thr: number): ArimaLvl =>
          (selectedModel === "SARIMA" ? classifySarima(v, thr) : classifyArima(v, thr)) as ArimaLvl;
        const dirs: { dir: string; predKey: "predicted_in" | "predicted_out"; p90Thr: number }[] = [
          { dir: "Inbound",  predKey: "predicted_in",  p90Thr: arimaThresholdIn },
          { dir: "Outbound", predKey: "predicted_out", p90Thr: arimaThresholdOut },
        ];
        const fcRows24 = chartData.filter((r: any) => r.predicted_in != null).slice(-24);
        const fcDate = fcRows24.length ? fcRows24[0].label.slice(0, 5) + " → " + fcRows24[fcRows24.length - 1].label.slice(0, 5) : "";
        return (
          <div className="space-y-3">
            <div className="rounded-xl px-4 py-3" style={{ background: "#0d1117", border: "1px solid #30363d" }}>
              <p className="text-sm font-bold" style={{ color: selectedModel === "SARIMA" ? "#06b6d4" : "#22c55e" }}>Timeline de Congestion Prédite — 24 Heures · {selectedModel}</p>
              <p className="text-xs mt-0.5" style={{ color: "#555" }}>📅 {fcDate} · {selectedLink}</p>
            </div>
            {dirs.map(({ dir, predKey, p90Thr }) => {
              const rows = chartData.filter((r: any) => r[predKey] != null).slice(-24);
              const annotated = rows.map((r: any, i: number) => {
                const val = r[predKey] as number;
                const lvl = classifyVal(val, p90Thr);
                return { label: r.label, value: val, level: lvl, barColor: LC[lvl], hourLabel: i % 2 === 0 ? r.label.slice(-5) : "" };
              });
              const counts: Record<ArimaLvl, number> = { Normal: 0, Attention: 0, Alerte: 0, Critique: 0 };
              annotated.forEach((r) => counts[r.level as ArimaLvl]++);
              const worst = (["Critique", "Alerte", "Attention", "Normal"] as ArimaLvl[]).find((l) => counts[l] > 0) ?? "Normal";
              const topMult = 1.30;
              const maxY = annotated.length ? Math.max(...annotated.map((r) => r.value), p90Thr > 0 ? p90Thr * topMult : 0.001) : 0.001;
              const summary = (["Normal", "Attention", "Alerte", "Critique"] as ArimaLvl[]).filter((l) => counts[l] > 0).map((l) => `${l}: ${counts[l]}h`).join("  |  ");
              const fcDay = rows.length ? rows[0].label.slice(0, 5) : "";
              return (
                <div key={dir} className="rounded-2xl p-4" style={{ background: "#161B22", border: `1px solid ${LC[worst]}44` }}>
                  <p className="text-xs font-bold mb-1" style={{ color: dir === "Inbound" ? "#00D4FF" : "#FF6B35" }}>
                    {selectedLink} &nbsp;›&nbsp; {dir} &nbsp;›&nbsp; 📅 {fcDay}
                    <span className="font-normal ml-2" style={{ color: "#888" }}>| {summary}</span>
                  </p>
                  <p className="text-xs mb-3" style={{ color: "#444" }}>{p90Thr > 0 && `P90 = ${p90Thr.toFixed(4)} Mbps`}</p>
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={annotated} margin={{ top: 22, right: 72, left: 0, bottom: 0 }} barCategoryGap="8%">
                      <CartesianGrid strokeDasharray="3 3" stroke="#21262D" vertical={false} />
                      <XAxis dataKey="label" hide />
                      <YAxis domain={[0, Math.ceil(maxY * 1.05 * 10000) / 10000]} tick={{ fill: "#5a7a92", fontSize: 8 }} axisLine={false} tickLine={false} width={64} tickFormatter={(v: number) => v.toFixed(4)} />
                      <Tooltip content={<ChartTooltip />} cursor={{ fill: "#ffffff08" }} />
                      {selectedModel === "ARIMA" && p90Thr > 0 && <ReferenceLine y={p90Thr * 1.00} stroke={LC.Attention} strokeDasharray="4 3" strokeWidth={1}   label={{ value: `100% P90`, fill: LC.Attention, fontSize: 7, position: "insideTopRight" }} />}
                      {selectedModel === "ARIMA" && p90Thr > 0 && <ReferenceLine y={p90Thr * 1.10} stroke={LC.Alerte}    strokeDasharray="4 3" strokeWidth={1}   label={{ value: `110% P90`, fill: LC.Alerte,    fontSize: 7, position: "insideTopRight" }} />}
                      {selectedModel === "ARIMA" && p90Thr > 0 && <ReferenceLine y={p90Thr * 1.25} stroke={LC.Critique}  strokeDasharray="5 3" strokeWidth={1.5} label={{ value: `125% P90`, fill: LC.Critique,  fontSize: 7, position: "insideTopRight" }} />}
                      {selectedModel === "SARIMA" && p90Thr > 0 && <ReferenceLine y={p90Thr * 1.00} stroke={LC.Attention} strokeDasharray="4 3" strokeWidth={1}   label={{ value: `100% P90`, fill: LC.Attention, fontSize: 7, position: "insideTopRight" }} />}
                      {selectedModel === "SARIMA" && p90Thr > 0 && <ReferenceLine y={p90Thr * 1.10} stroke={LC.Alerte}    strokeDasharray="4 3" strokeWidth={1}   label={{ value: `110% P90`, fill: LC.Alerte,    fontSize: 7, position: "insideTopRight" }} />}
                      {selectedModel === "SARIMA" && p90Thr > 0 && <ReferenceLine y={p90Thr * 1.25} stroke={LC.Critique}  strokeDasharray="5 3" strokeWidth={1.5} label={{ value: `125% P90`, fill: LC.Critique,  fontSize: 7, position: "insideTopRight" }} />}
                      <Bar dataKey="value" name={`${dir} (Mbps)`} radius={[2, 2, 0, 0]}>
                        {annotated.map((entry, index) => <Cell key={`cell-${index}`} fill={entry.barColor} fillOpacity={0.85} />)}
                        <LabelList dataKey="hourLabel" position="top" style={{ fill: "#ffffff", fontSize: 7, fontWeight: 600, opacity: 0.75 }} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                  <div className="flex items-center gap-4 mt-2 justify-end">
                    {(["Normal", "Attention", "Alerte", "Critique"] as ArimaLvl[]).map((lvl) => (
                      <div key={lvl} className="flex items-center gap-1.5">
                        <span style={{ width: 10, height: 10, borderRadius: 2, background: LC[lvl], display: "inline-block" }} />
                        <span style={{ fontSize: 9, color: counts[lvl] > 0 ? LC[lvl] : "#444", fontWeight: counts[lvl] > 0 ? 700 : 400 }}>{lvl} {counts[lvl]}h</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        );
      })()}


      {selectedModel === "LSTM Forecasting" && (() => {
        const LC: Record<string, string> = {
          Normal: "#00cc44", Attention: "#ffcc00", Alerte: "#ff4444", Critique: "#cc0000",
        };
        type Lvl = "Normal" | "Attention" | "Alerte" | "Critique";
        const dirs = [
          { dir: "Inbound"  as const, p90Thr: lstmThrIn  ?? p90Inbound  },
          { dir: "Outbound" as const, p90Thr: lstmThrOut ?? p90Outbound },
        ];
        const fcRows = (lstmForecastPredictions as LSTMForecastPredictionRow[])
          .filter(r => sameLink(r.link, selectedLink))
          .sort((a, b) => a.date.localeCompare(b.date) || a.hour.localeCompare(b.hour));
        const fc24 = fcRows.filter(r => r.direction === "Inbound").slice(-24);
        const fcDate = fc24.length
          ? `${fc24[0].date.slice(5)} ${fc24[0].hour} → ${fc24[fc24.length - 1].date.slice(5)} ${fc24[fc24.length - 1].hour}`
          : "";
        return (
          <div className="space-y-3">
            <div className="rounded-xl px-4 py-3" style={{ background: "#0d1117", border: "1px solid #30363d" }}>
              <p className="text-sm font-bold" style={{ color: "#8b5cf6" }}>
                Timeline de Congestion Prédite — 24 prochaines heures · LSTM Forecasting
              </p>
              <p className="text-xs mt-0.5" style={{ color: "#5a7a92" }}>📅 {fcDate} &nbsp;·&nbsp; {selectedLink}</p>
            </div>
            {dirs.map(({ dir, p90Thr }) => {
              const rows = fcRows.filter(r => r.direction === dir).slice(-24);
              if (!rows.length) return (
                <div key={dir} className="rounded-2xl p-6 flex items-center justify-center"
                  style={{ background: "#161B22", border: "1px solid #2a2a2a", minHeight: 100 }}>
                  <p className="text-sm" style={{ color: "#555" }}>Aucune prédiction LSTM — {dir}</p>
                </div>
              );
              const annotated = rows.map((r, i) => {
                const val = r.predicted_mbps;
                const lvl = classifyLstm(val, p90Thr) as Lvl;
                return { label: shortLabel(r.date, r.hour), value: val, level: lvl, barColor: LC[lvl], hourLabel: i % 2 === 0 ? r.hour.slice(0, 2) + "h" : "" };
              });
              const counts: Record<Lvl, number> = { Normal: 0, Attention: 0, Alerte: 0, Critique: 0 };
              annotated.forEach(r => counts[r.level as Lvl]++);
              const worst = (["Critique", "Alerte", "Attention", "Normal"] as Lvl[]).find(l => counts[l] > 0) ?? "Normal";
              const maxY = Math.max(...annotated.map(r => r.value), p90Thr > 0 ? p90Thr * 1.25 : 0.001);
              const summary = (["Normal", "Attention", "Alerte", "Critique"] as Lvl[]).filter(l => counts[l] > 0).map(l => `${l}: ${counts[l]}h`).join("  |  ");
              const fcDay = rows.length ? rows[0].date.slice(5) : "";
              const lineColor = dir === "Inbound" ? "#00D4FF" : "#FF6B35";
              return (
                <div key={dir} className="rounded-2xl p-4" style={{ background: "#161B22", border: `1px solid ${LC[worst]}55` }}>
                  <p className="text-xs font-bold mb-1" style={{ color: lineColor }}>
                    {selectedLink} &nbsp;›&nbsp; {dir} &nbsp;›&nbsp; 📅 {fcDay} &nbsp;|&nbsp; Pire : {worst}
                    <span className="font-normal ml-2" style={{ color: "#888" }}>[ {summary} ]</span>
                  </p>
                  <p className="text-xs mb-3" style={{ color: "#444" }}>
                    {p90Thr > 0 && `P90 = ${p90Thr.toFixed(4)} Mbps · ×1.00 = ${p90Thr.toFixed(4)} · ×1.10 = ${(p90Thr*1.10).toFixed(4)} · ×1.25 = ${(p90Thr*1.25).toFixed(4)}`}
                  </p>
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={annotated} margin={{ top: 22, right: 90, left: 0, bottom: 0 }} barCategoryGap="8%">
                      <CartesianGrid strokeDasharray="3 3" stroke="#21262D" vertical={false} />
                      <XAxis dataKey="label" hide />
                      <YAxis domain={[0, Math.ceil(maxY * 1.05 * 10000) / 10000]} tick={{ fill: "#5a7a92", fontSize: 8 }}
                        axisLine={false} tickLine={false} width={68} tickFormatter={(v: number) => v.toFixed(4)} />
                      <Tooltip content={<ChartTooltip />} cursor={{ fill: "#ffffff08" }} />
                      {p90Thr > 0 && <ReferenceLine y={p90Thr * 1.00} stroke={LC.Attention} strokeDasharray="4 3" strokeWidth={1}   label={{ value: `100% P90`, fill: LC.Attention, fontSize: 7, position: "insideTopRight" }} />}
                      {p90Thr > 0 && <ReferenceLine y={p90Thr * 1.10} stroke={LC.Alerte}    strokeDasharray="4 3" strokeWidth={1}   label={{ value: `110% P90`, fill: LC.Alerte,    fontSize: 7, position: "insideTopRight" }} />}
                      {p90Thr > 0 && <ReferenceLine y={p90Thr * 1.25} stroke={LC.Critique}  strokeDasharray="5 3" strokeWidth={1.5} label={{ value: `125% P90`, fill: LC.Critique,  fontSize: 7, position: "insideTopRight" }} />}
                      <Bar dataKey="value" name={`${dir} (Mbps)`} radius={[2, 2, 0, 0]}>
                        {annotated.map((e, idx) => <Cell key={`lc-${idx}`} fill={e.barColor} fillOpacity={0.9} />)}
                        <LabelList dataKey="hourLabel" position="top" style={{ fill: "#ffffff", fontSize: 7, fontWeight: 600, opacity: 0.75 }} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                  <div className="flex items-center gap-4 mt-2 justify-end">
                    {(["Normal", "Attention", "Alerte", "Critique"] as Lvl[]).map(lvl => (
                      <div key={lvl} className="flex items-center gap-1.5">
                        <span style={{ width: 10, height: 10, borderRadius: 2, background: LC[lvl], display: "inline-block" }} />
                        <span style={{ fontSize: 9, color: counts[lvl] > 0 ? LC[lvl] : "#444", fontWeight: counts[lvl] > 0 ? 700 : 400 }}>
                          {lvl} {counts[lvl]}h
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        );
      })()}

      {/* ── 4. Classification + Params ────────────────────────────────────── */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">

        {/* Congestion classification */}
        <div className="rounded-2xl p-5" style={{ background: "#1a1a1a", border: "1px solid #2a2a2a" }}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-semibold text-sm" style={{ color: "#f0f0f0" }}>
                Classification de congestion
              </h3>
              <p className="text-xs mt-0.5" style={{ color: "#444" }}>
                {selectedModel === "Prophet"
                  ? `Fenêtre 24 dernières heures · ${congTotalIn}h IN / ${congTotalOut}h OUT`
                  : selectedModel === "LSTM Forecasting"
                  ? "Distribution 24h vs seuils IN/OUT"
                  : `${congTotalIn}h prédites IN / ${congTotalOut}h OUT`}
              </p>
            </div>
            {/* Dominant level badge */}
            {(() => {
              const levels: CongLevel[] = ["Critique", "Alerte", "Attention", "Normal"];
              const dominantIn = levels.find((l) => congDist.in[l] > 0) || "Normal";
              const dominantOut = levels.find((l) => congDist.out[l] > 0) || "Normal";
              
              // Find the worst between IN and OUT
              const worstIdxIn = levels.indexOf(dominantIn);
              const worstIdxOut = levels.indexOf(dominantOut);
              const worst = levels[Math.min(worstIdxIn, worstIdxOut)];
              
              const color = CONG_COLORS[worst];
              const icon = worst === "Normal"
                ? <CheckCircle size={12} style={{ color }} />
                : <AlertTriangle size={12} style={{ color }} />;
              return (
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg"
                  style={{ background: `${color}18`, border: `1px solid ${color}40` }}>
                  {icon}
                  <span className="text-xs font-bold" style={{ color }}>{worst}</span>
                </div>
              );
            })()}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <p className="text-xs font-bold mb-2" style={{ color: "#00D4FF" }}>Inbound</p>
              {(["Normal", "Attention", "Alerte", "Critique"] as CongLevel[]).map((lvl) => (
                <CongBar key={`in-${lvl}`} level={lvl} hours={congDist.in[lvl]} total={congTotalIn} />
              ))}
            </div>
            <div className="space-y-3 pl-4" style={{ borderLeft: "1px solid #222" }}>
              <p className="text-xs font-bold mb-2" style={{ color: "#FF6B35" }}>Outbound</p>
              {(["Normal", "Attention", "Alerte", "Critique"] as CongLevel[]).map((lvl) => (
                <CongBar key={`out-${lvl}`} level={lvl} hours={congDist.out[lvl]} total={congTotalOut} />
              ))}
            </div>
          </div>

          {/* LSTM direction breakdown */}
          {selectedModel === "LSTM Forecasting" && lstmAlerts.length > 0 && (
            <div className="mt-4 pt-4 space-y-2" style={{ borderTop: "1px solid #222" }}>
              <p className="text-xs font-semibold mb-2" style={{ color: "#555" }}>Alertes par direction</p>
              {lstmAlerts.map((row) => {
                const isAlert = row.alert === "True";
                const c = isAlert ? (row.pct >= 80 ? "#dc2626" : "#f97316") : "#22c55e";
                return (
                  <div key={row.direction} className="flex items-center justify-between rounded-lg px-3 py-2"
                    style={{ background: "#111", border: `1px solid ${c}30` }}>
                    <span className="text-xs font-semibold" style={{ color: "#ccc" }}>{row.direction}</span>
                    <div className="flex items-center gap-3 text-xs font-mono">
                      <span style={{ color: c }}>{row.n_hours_congested}h / 24h</span>
                      <span style={{ color: c }}>{row.pct.toFixed(0)}%</span>
                      <span style={{ color: "#444" }}>seuil: {row.threshold_mbps.toFixed(3)} Mbps</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Model params */}
        <div className="rounded-2xl p-5" style={{ background: "#1a1a1a", border: "1px solid #2a2a2a" }}>
          <h3 className="font-semibold text-sm mb-4" style={{ color: "#f0f0f0" }}>
            Paramètres — {selectedModel}
          </h3>

          {selectedModel === "Prophet" && (
            <div className="space-y-2">
              {[
                ["Modèle", "Prophet (additif)"],
                ["Saisonnalité", "Journalière + Hebdomadaire"],
                ["Mode", "Additif"],
                ["Statut liaison", prophetAlert?.statut ?? "—"],
                ["MAE", `${prophetAlert?.mae ?? "—"} Mbps`],
                ["MAPE", `${prophetAlert?.mape ?? "—"} %`],
                ["Pic max", prophetAlert ? `${prophetAlert.max_pct}% à ${prophetAlert.heure_max}` : "—"],
                ["Seuil P90", `${p90Val.toFixed(1)} Mbps`],
                ["Pic prédit", `${maxPred.toFixed(2)} Mbps`],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between text-xs py-1.5"
                  style={{ borderBottom: "1px solid #1e1e1e" }}>
                  <span style={{ color: "#555" }}>{k}</span>
                  <span className="font-mono font-semibold" style={{ color: "#ddd" }}>{v}</span>
                </div>
              ))}
            </div>
          )}

          {(selectedModel === "ARIMA" || selectedModel === "SARIMA") && (() => {
            const m = selectedModel === "ARIMA" ? ARIMA_METRICS[selectedLink] : SARIMA_METRICS[selectedLink];
            return (
              <div className="space-y-2">
                {[
                  ["Modèle", selectedModel === "ARIMA" ? "ARIMA(p,d,q)" : "SARIMA(p,d,q)(P,D,Q)s"],
                  ["Période prévision", modelCfg.date ?? "—"],
                  ["AIC", m ? m.aic.toFixed(2) : "—"],
                  ["BIC", m ? m.bic.toFixed(2) : "—"],
                  ["MAE", m ? `${m.mae.toFixed(4)} Mbps` : "—"],
                  ["RMSE", m ? `${m.rmse.toFixed(4)} Mbps` : "—"],
                  ["MAPE", m ? `${m.mape.toFixed(2)} %` : "—"],
                  ["Seuil P90 IN", `${arimaThresholdIn.toFixed(4)} Mbps`],
                  ["Seuil P90 OUT", `${arimaThresholdOut.toFixed(4)} Mbps`],
                  ["Pic prédit", `${maxPred.toFixed(4)} Mbps`],
                  ["Moy. prédite", `${avgPred.toFixed(4)} Mbps`],
                ].map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between text-xs py-1.5"
                    style={{ borderBottom: "1px solid #1e1e1e" }}>
                    <span style={{ color: "#555" }}>{k}</span>
                    <span className="font-mono font-semibold" style={{ color: "#ddd" }}>{v}</span>
                  </div>
                ))}
              </div>
            );
          })()}

          {selectedModel === "LSTM Forecasting" && (() => {
            const lm = LSTM_METRICS[selectedLink];
            return (
              <div className="space-y-2">
                {[
                  ["Modèle", "LSTM seq2seq"],
                  ["Horizon", "24 heures"],
                  ["MAE IN",   lm ? `${lm.in_mae.toFixed(4)} Mbps` : "—"],
                  ["RMSE IN",  lm ? `${lm.in_rmse.toFixed(4)} Mbps` : "—"],
                  ["MAPE IN",  lm ? `${lm.in_mape.toFixed(2)} %` : "—"],
                  ["MAE OUT",  lm ? `${lm.out_mae.toFixed(4)} Mbps` : "—"],
                  ["RMSE OUT", lm ? `${lm.out_rmse.toFixed(4)} Mbps` : "—"],
                  ["MAPE OUT", lm ? `${lm.out_mape.toFixed(2)} %` : "—"],
                ].map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between text-xs py-1.5"
                    style={{ borderBottom: "1px solid #1e1e1e" }}>
                    <span style={{ color: "#555" }}>{k}</span>
                    <span className="font-mono font-semibold" style={{ color: "#ddd" }}>{v}</span>
                  </div>
                ))}
              </div>
            );
          })()}
        </div>
      </div>

      {/* ── 5. Detailed predictions table (Inbound | Outbound) ─────────── */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "#1a1a1a", border: "1px solid #2a2a2a" }}>
          <div className="px-5 py-4" style={{ borderBottom: "1px solid #222" }}>
            <h3 className="font-semibold text-sm" style={{ color: "#f0f0f0" }}>
              Tableaux de prédiction — {selectedLink} · {selectedModel}
            </h3>
            <p className="text-xs mt-0.5" style={{ color: "#444" }}>
              Inbound à gauche · Outbound à droite · jusqu’à 72 lignes récentes
              {selectedModel !== "Prophet" && modelCfg.date ? ` · ${modelCfg.date}` : ""}
            </p>
          </div>
          <div className="grid grid-cols-1 xl:grid-cols-2 divide-y xl:divide-y-0 xl:divide-x divide-[#222]">
            {(["Inbound", "Outbound"] as const).map((dir) => {
              const accent = dir === "Inbound" ? "#00D4FF" : "#FF6B35";
              const dec = selectedModel === "Prophet" ? 2 : 4;
              const headers = ["Heure", dir === "Inbound" ? "Réel IN" : "Réel OUT", "Prédit", "Écart", "% P90", "Niveau"];
              return (
                <div key={dir} className="min-w-0">
                  <div className="px-4 py-2.5 flex items-center gap-2" style={{ background: "#141414", borderBottom: "1px solid #222" }}>
                    <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: accent }} />
                    <span className="text-xs font-bold uppercase tracking-wide" style={{ color: accent }}>{dir}</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr style={{ borderBottom: "1px solid #222" }}>
                          {headers.map((h) => (
                            <th key={h} className="text-left text-xs font-semibold uppercase tracking-wide pb-2.5 pr-3 pt-3 pl-3 whitespace-nowrap"
                              style={{ color: "#444" }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {predTableRows.map((row: any, i: number) => {
                          const { real, pred, pct, lvl } = predMetricsForRow(row, dir);
                          const delta = real != null && pred != null ? pred - real : null;
                          const cc = CONG_COLORS[lvl] || CONG_COLORS["Normal"];
                          return (
                            <tr key={`${dir}-${i}`} style={{ borderBottom: "1px solid #111" }}>
                              <td className="px-3 py-2 text-xs font-mono font-bold" style={{ color: "#aaa" }}>{row.label}</td>
                              <td className="py-2 pr-3">
                                <span className="text-xs font-mono" style={{ color: accent }}>
                                  {real != null ? real.toFixed(dec) : "—"}
                                </span>
                              </td>
                              <td className="py-2 pr-3">
                                <span className="text-xs font-mono font-bold" style={{ color: ACCENT }}>
                                  {pred != null ? pred.toFixed(dec) : "—"}
                                </span>
                              </td>
                              <td className="py-2 pr-3">
                                <span className="text-xs font-mono" style={{ color: delta == null ? "#444" : delta > 0 ? "#f97316" : "#6366f1" }}>
                                  {delta != null ? (delta >= 0 ? "+" : "") + delta.toFixed(dec) : "—"}
                                </span>
                              </td>
                              <td className="py-2 pr-3">
                                <span className="text-xs font-mono" style={{ color: cc }}>{pct.toFixed(1)}%</span>
                              </td>
                              <td className="py-2 pr-3">
                                <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-semibold"
                                  style={{ background: `${cc}18`, color: cc, border: `1px solid ${cc}35` }}>
                                  <span className="w-1.5 h-1.5 rounded-full" style={{ background: cc }} />
                                  {lvl}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>
          {chartData.length > 72 && (
            <div className="px-5 py-2.5 text-xs" style={{ color: "#444", borderTop: "1px solid #161616" }}>
              Affichage de 72 / {chartData.length} lignes (identiques dans chaque tableau)
            </div>
          )}
        </div>
      {/* LSTM — alerts table */}
      {selectedModel === "LSTM Forecasting" && lstmAlerts.length > 0 && (
        <div className="rounded-2xl overflow-hidden" style={{ background: "#1a1a1a", border: "1px solid #2a2a2a" }}>
          <div className="px-5 py-4" style={{ borderBottom: "1px solid #222" }}>
            <h3 className="font-semibold text-sm" style={{ color: "#f0f0f0" }}>
              Alertes LSTM Forecasting — {selectedLink}
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ borderBottom: "1px solid #222" }}>
                  {["Direction", "Statut", "Heures congestionnées", "% Congestion", "Seuil (Mbps)", "MAE", "RMSE", "MAPE"].map((h) => (
                    <th key={h} className="text-left text-xs font-semibold uppercase tracking-wide pb-3 pr-4 pt-3 pl-4 whitespace-nowrap" style={{ color: "#444" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {lstmAlerts.map((row) => {
                  const isAlert = row.alert === "True";
                  const c = isAlert ? "#ef4444" : "#22c55e";
                  const lm = LSTM_METRICS[selectedLink];
                  const mae  = row.direction === "Inbound" ? lm?.in_mae  : lm?.out_mae;
                  const rmse = row.direction === "Inbound" ? lm?.in_rmse : lm?.out_rmse;
                  const mape = row.direction === "Inbound" ? lm?.in_mape : lm?.out_mape;
                  return (
                    <tr key={row.direction} style={{ borderBottom: "1px solid #111" }}>
                      <td className="py-3 pl-4 pr-4"><span className="text-xs font-bold" style={{ color: "#ccc" }}>{row.direction}</span></td>
                      <td className="py-3 pr-4">
                        <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-semibold"
                          style={{ background: `${c}18`, color: c, border: `1px solid ${c}35` }}>
                          {isAlert ? "ALERTE" : "NORMAL"}
                        </span>
                      </td>
                      <td className="py-3 pr-4"><span className="text-xs font-mono font-bold" style={{ color: c }}>{row.n_hours_congested}h / 24h</span></td>
                      <td className="py-3 pr-4"><span className="text-xs font-mono font-bold" style={{ color: c }}>{row.pct.toFixed(1)}%</span></td>
                      <td className="py-3 pr-4"><span className="text-xs font-mono" style={{ color: "#a78bfa" }}>{row.threshold_mbps.toFixed(3)}</span></td>
                      <td className="py-3 pr-4"><span className="text-xs font-mono" style={{ color: "#22c55e" }}>{mae?.toFixed(4) ?? "—"}</span></td>
                      <td className="py-3 pr-4"><span className="text-xs font-mono" style={{ color: "#06b6d4" }}>{rmse?.toFixed(4) ?? "—"}</span></td>
                      <td className="py-3 pr-4"><span className="text-xs font-mono" style={{ color: "#f59e0b" }}>{mape?.toFixed(2) ?? "—"}%</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
