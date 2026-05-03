import { useState, useMemo } from "react";
import {
  TrendingUp, Activity, BarChart2, Waves, CheckCircle, AlertTriangle, RefreshCw,
} from "lucide-react";
import {
  XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine, BarChart, Bar, Cell, LabelList,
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
    const vals = trafficHourly.filter((r) => r.link === selectedLink).map((r) => r.inbound_mbps);
    return p90(vals);
  }, [trafficHourly, selectedLink]);

  const p90Outbound = useMemo(() => {
    const vals = trafficHourly.filter((r) => r.link === selectedLink).map((r) => r.outbound_mbps);
    return p90(vals);
  }, [trafficHourly, selectedLink]);

  // P90 from forecastSeries DB (computed during training) — used as primary threshold for ARIMA/SARIMA
  const arimaP90Inbound = useMemo(() => {
    const row = forecastSeries.find((r) =>
      r.model_name === selectedModel &&
      r.link === selectedLink &&
      (r.direction === "Inbound" || !r.direction) &&
      r.p90 != null
    );
    return row?.p90 ?? p90Inbound;
  }, [forecastSeries, selectedModel, selectedLink, p90Inbound]);

  const arimaP90Outbound = useMemo(() => {
    const row = forecastSeries.find((r) =>
      r.model_name === selectedModel &&
      r.link === selectedLink &&
      r.direction === "Outbound" &&
      r.p90 != null
    );
    return row?.p90 ?? p90Outbound;
  }, [forecastSeries, selectedModel, selectedLink, p90Outbound]);

  // ── Chart data per model ──────────────────────────────────────────────────────

  const chartData = useMemo(() => {
    if (selectedModel === "Prophet") {
      return predictions
        .filter((r) => r.link === selectedLink)
        .sort((a, b) => {
          const dc = (a.date || "").localeCompare(b.date || "");
          return dc !== 0 ? dc : (a.hour || "").localeCompare(b.hour || "");
        })
        .map((r) => ({
          label: `${(r.date || "").slice(5).replace("-", "/")} ${r.hour}`,
          real_in: Number(r.real),
          predicted: Number(r.yhat),
          band_hi: Number(r.yhat_upper),
          band_lo: Number(r.yhat_lower),
          pct: Number(r.pct_p90),
          congestion: r.congestion as CongLevel,
        }));
    }

    if (selectedModel === "ARIMA" || selectedModel === "SARIMA") {
      const realMap = new Map(
        trafficHourly
          .filter((r) => r.link === selectedLink)
          .map((r) => [`${r.date}_${r.hour}`, r])
      );
      const fcInMap = new Map(
        forecastSeries
          .filter((r) => r.model_name === selectedModel && r.link === selectedLink && (r.direction === "Inbound" || !r.direction))
          .map((r) => [`${r.date}_${r.hour}`, r])
      );
      const fcOutMap = new Map(
        forecastSeries
          .filter((r) => r.model_name === selectedModel && r.link === selectedLink && r.direction === "Outbound")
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
        .filter((r) => r.link === selectedLink)
        .map((r) => [`${r.date}_${r.hour}`, r])
    );
    const predInMap = new Map(
      (lstmForecastPredictions as LSTMForecastPredictionRow[])
        .filter((r) => r.link === selectedLink && r.direction === "Inbound")
        .map((r) => [`${r.date}_${r.hour}`, r])
    );
    const predOutMap = new Map(
      (lstmForecastPredictions as LSTMForecastPredictionRow[])
        .filter((r) => r.link === selectedLink && r.direction === "Outbound")
        .map((r) => [`${r.date}_${r.hour}`, r])
    );
    // Union of all timestamps, sorted chronologically
    const allLstmKeys = [...new Set([...realMap.keys(), ...predInMap.keys()])].sort();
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

  // ── Prophet P90 reference (must be before congDist) ─────────────────────────

  const prophetP90 = predictions.find((r) => r.link === selectedLink) as any;
  const p90Val = prophetP90?.p90 ?? 0;
  const prophetAlert = prophetAlerts.find((r) => r.liaison === selectedLink);

  // ── Congestion distribution for forecast day ───────────────────────────────

  const congDist = useMemo((): Record<CongLevel, number> => {
    const zero = { Normal: 0, Attention: 0, Alerte: 0, Critique: 0 };

    if (selectedModel === "Prophet") {
      predictions
        .filter((r) => r.link === selectedLink)
        .forEach((r) => {
          const lvl = (r.congestion as CongLevel) || "Normal";
          zero[lvl] = (zero[lvl] || 0) + 1;
        });
      return zero;
    }

    if (selectedModel === "ARIMA" || selectedModel === "SARIMA") {
      const threshold = arimaP90Inbound || 0.001;
      const clf = selectedModel === "SARIMA" ? classifySarima : classifyArima;
      chartData
        .filter((r: any) => r.predicted_in != null)
        .forEach((r: any) => { zero[clf(r.predicted_in, threshold)]++; });
      return zero;
    }

    if (selectedModel === "LSTM Forecasting") {
      const thrIn = lstmForecastAlerts.find((r) => r.link === selectedLink && r.direction === "Inbound")?.threshold_mbps || p90Inbound || 0.001;
      const future24 = (lstmForecastPredictions as LSTMForecastPredictionRow[])
        .filter((r) => r.link === selectedLink && r.direction === "Inbound")
        .sort((a, b) => a.date.localeCompare(b.date) || a.hour.localeCompare(b.hour))
        .slice(-24);
      future24.forEach((r) => {
        zero[classifyLstm(r.predicted_mbps, thrIn)]++;
      });
      return zero;
    }

    return zero;
  }, [selectedModel, selectedLink, predictions, chartData, p90Inbound, arimaP90Inbound, lstmForecastAlerts, trafficHourly, lstmForecastPredictions]);

  const congTotal = Object.values(congDist).reduce((s, v) => s + v, 0);

  // ── LSTM threshold lines ───────────────────────────────────────────────────

  const lstmAlerts = lstmForecastAlerts.filter((r) => r.link === selectedLink);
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
          (r) => r.model_name === selectedModel && r.link === link
        );
        val = fRows.length ? Math.max(...fRows.map((r) => r.forecast_mbps)) : 0;
        label = `${val.toFixed(2)} max`;
      } else {
        const a = lstmForecastAlerts.find((r) => r.link === link && r.direction === "Inbound");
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

      {/* ── 3a. ARIMA / SARIMA — Timeline Congestion bar chart ──────────────── */}
      {(selectedModel === "ARIMA" || selectedModel === "SARIMA") && (() => {
        const LC: Record<string, string> = {
          Normal: "#6BCB77", Attention: "#FFD93D", Alerte: "#FF6B6B", Critique: "#FF0040",
        };
        type ArimaLvl = "Normal" | "Attention" | "Alerte" | "Critique";
        const classifyVal = (v: number, thr: number): ArimaLvl =>
          (selectedModel === "SARIMA" ? classifySarima(v, thr) : classifyArima(v, thr)) as ArimaLvl;
        const dirs: { dir: string; predKey: "predicted_in" | "predicted_out"; p90Thr: number }[] = [
          { dir: "Inbound",  predKey: "predicted_in",  p90Thr: arimaP90Inbound  || 0.001 },
          { dir: "Outbound", predKey: "predicted_out", p90Thr: arimaP90Outbound || 0.001 },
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

      {/* ── 3b. LSTM Forecasting — cell 11 style: bar chart coloré ── */}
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
          .filter(r => r.link === selectedLink)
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
                  ? `Distribution sur ${congTotal}h prédites`
                  : selectedModel === "LSTM Forecasting"
                  ? "Distribution historique vs seuil"
                  : `${congTotal}h prédites — seuil LSTM P90 IN (${lstmThrIn != null ? lstmThrIn.toFixed(3) : "?"} Mbps)`}
              </p>
            </div>
            {/* Dominant level badge */}
            {(() => {
              const levels: CongLevel[] = ["Critique", "Alerte", "Attention", "Normal"];
              const dominant = levels.find((l) => congDist[l] > 0) || "Normal";
              const color = CONG_COLORS[dominant];
              const icon = dominant === "Normal"
                ? <CheckCircle size={12} style={{ color }} />
                : <AlertTriangle size={12} style={{ color }} />;
              return (
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg"
                  style={{ background: `${color}18`, border: `1px solid ${color}40` }}>
                  {icon}
                  <span className="text-xs font-bold" style={{ color }}>{dominant}</span>
                </div>
              );
            })()}
          </div>

          <div className="space-y-3">
            {(["Normal", "Attention", "Alerte", "Critique"] as CongLevel[]).map((lvl) => (
              <CongBar key={lvl} level={lvl} hours={congDist[lvl]} total={congTotal} />
            ))}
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
                  ["Seuil P90 (LSTM IN)", lstmThrIn != null ? `${lstmThrIn.toFixed(4)} Mbps` : `${p90Inbound.toFixed(4)} Mbps`],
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

      {/* ── 5. Detailed predictions table ────────────────────────────────── */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "#1a1a1a", border: "1px solid #2a2a2a" }}>
          <div className="px-5 py-4" style={{ borderBottom: "1px solid #222" }}>
            <h3 className="font-semibold text-sm" style={{ color: "#f0f0f0" }}>
              Tableau de prédiction — {selectedLink} · {selectedModel}
            </h3>
            <p className="text-xs mt-0.5" style={{ color: "#444" }}>
              {selectedModel === "Prophet"
                ? "Trafic réel vs prédiction sur toute la période"
                : `Trafic réel IN/OUT vs prédiction sur 24h (${modelCfg.date})`}
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ borderBottom: "1px solid #222" }}>
                  {(selectedModel === "Prophet"
                    ? ["Heure", "Réel (Mbps)", "Prédit (Mbps)", "Bas", "Haut", "% P90", "Niveau"]
                    : ["Heure", "IN réel", "OUT réel", "Prédit", "Écart", "% P90", "Niveau"]
                  ).map((h) => (
                    <th key={h} className="text-left text-xs font-semibold uppercase tracking-wide pb-3 pr-4 pt-3 pl-4 whitespace-nowrap"
                      style={{ color: "#444" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {chartData.slice().reverse().slice(0, 72).map((row: any, i: number) => {
                  const thresholdForTable = selectedModel === "Prophet" ? p90Val 
                    : (selectedModel === "ARIMA" || selectedModel === "SARIMA") ? p90Inbound
                    : (lstmForecastAlerts.find((r) => r.link === selectedLink && r.direction === "Inbound")?.threshold_mbps || p90Inbound || 0.001);
                    
                  let pct = 0;
                  let lvl: CongLevel = "Normal";
                  
                  if (selectedModel === "Prophet") {
                    pct = row.pct;
                    lvl = (row.congestion as CongLevel) || classifyPct(pct);
                  } else if (selectedModel === "ARIMA" || selectedModel === "SARIMA") {
                    if (row.predicted_in != null) {
                      pct = thresholdForTable > 0 ? (row.predicted_in / thresholdForTable) * 100 : 0;
                      lvl = selectedModel === "SARIMA"
                        ? classifySarima(row.predicted_in, thresholdForTable)
                        : classifyArima(row.predicted_in, thresholdForTable);
                    }
                  } else if (selectedModel === "LSTM Forecasting") {
                    if (row.predicted_in != null) {
                      pct = thresholdForTable > 0 ? (row.predicted_in / thresholdForTable) * 100 : 0;
                      lvl = classifyLstm(row.predicted_in, thresholdForTable);
                    }
                  } else {
                    if (row.predicted != null) {
                      pct = thresholdForTable > 0 ? (row.predicted / thresholdForTable) * 100 : 0;
                      lvl = classifyPct(pct);
                    }
                  }
                  
                  const cc = CONG_COLORS[lvl] || CONG_COLORS["Normal"];
                  const predVal = selectedModel === "LSTM Forecasting" ? row.predicted_in : (row.predicted_in ?? row.predicted);
                  const delta = row.real_in != null && predVal != null ? predVal - row.real_in : null;
                  return (
                    <tr key={i} style={{ borderBottom: "1px solid #111" }}>
                      <td className="px-4 py-2.5 text-xs font-mono font-bold" style={{ color: "#aaa" }}>{row.label}</td>
                      {selectedModel === "Prophet" ? (
                        <>
                          <td className="py-2.5 pr-4"><span className="text-xs font-mono" style={{ color: "#6366f1" }}>{row.real_in?.toFixed(2) ?? "—"}</span></td>
                          <td className="py-2.5 pr-4"><span className="text-xs font-mono font-bold" style={{ color: ACCENT }}>{row.predicted?.toFixed(2) ?? "—"}</span></td>
                          <td className="py-2.5 pr-4"><span className="text-xs font-mono" style={{ color: "#444" }}>{row.band_lo?.toFixed(2) ?? "—"}</span></td>
                          <td className="py-2.5 pr-4"><span className="text-xs font-mono" style={{ color: "#444" }}>{row.band_hi?.toFixed(2) ?? "—"}</span></td>
                        </>
                      ) : (
                        <>
                          <td className="py-2.5 pr-4"><span className="text-xs font-mono" style={{ color: "#6366f1" }}>{row.real_in?.toFixed(4) ?? "—"}</span></td>
                          <td className="py-2.5 pr-4"><span className="text-xs font-mono" style={{ color: "#22c55e" }}>{row.real_out?.toFixed(4) ?? "—"}</span></td>
                          <td className="py-2.5 pr-4"><span className="text-xs font-mono font-bold" style={{ color: ACCENT }}>
                            {(selectedModel === "LSTM Forecasting" ? row.predicted_in : row.predicted_in ?? row.predicted)?.toFixed(4) ?? "—"}
                          </span></td>
                          <td className="py-2.5 pr-4">
                            <span className="text-xs font-mono" style={{ color: delta == null ? "#444" : delta > 0 ? "#f97316" : "#6366f1" }}>
                              {delta != null ? (delta >= 0 ? "+" : "") + delta.toFixed(4) : "—"}
                            </span>
                          </td>
                        </>
                      )}
                      <td className="py-2.5 pr-4">
                        <span className="text-xs font-mono" style={{ color: cc }}>{pct.toFixed(1)}%</span>
                      </td>
                      <td className="py-2.5 pr-4">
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
          {chartData.length > 72 && (
            <div className="px-5 py-2.5 text-xs" style={{ color: "#444", borderTop: "1px solid #161616" }}>
              Affichage de 72 / {chartData.length} lignes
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
