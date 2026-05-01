import { useState, useMemo } from "react";
import {
  TrendingUp, Activity, BarChart2, Waves, CheckCircle, AlertTriangle,
} from "lucide-react";
import {
  ComposedChart, Line, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine,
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

type CongLevel = "Normal" | "Légère" | "Attention" | "Alerte" | "Critique";

const CONG_COLORS: Record<CongLevel, string> = {
  Normal:    "#22c55e",
  Légère:    "#84cc16",
  Attention: "#f97316",
  Alerte:    "#ef4444",
  Critique:  "#dc2626",
};

function classifyPct(pct: number): CongLevel {
  if (pct >= 95) return "Critique";
  if (pct >= 85) return "Alerte";
  if (pct >= 75) return "Attention";
  if (pct >= 60) return "Légère";
  return "Normal";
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
  const visible = payload.filter((e: any) => e.value != null && !["band_hi", "band_lo"].includes(e.dataKey));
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
  const { predictions, prophetAlerts, trafficHourly, forecastSeries, lstmForecastAlerts, lstmForecastPredictions } = useData();

  const [selectedModel, setSelectedModel] = useState<ForecastModel>("Prophet");
  const [selectedLink, setSelectedLink] = useState<LinkName>("GAB_0012→GAB_0016");

  const modelCfg = MODEL_CONFIGS.find((m) => m.id === selectedModel)!;
  const ACCENT = modelCfg.color;

  // ── P90 threshold from historical traffic (for ARIMA/SARIMA classification) ──
  const p90Inbound = useMemo(() => {
    const vals = trafficHourly.filter((r) => r.link === selectedLink).map((r) => r.inbound_mbps);
    return p90(vals);
  }, [trafficHourly, selectedLink]);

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
      // Unified timeline: merge real + forecast by timestamp so they overlay correctly.
      // ARIMA forecasts 2026-03-31 03:00→2026-04-01 02:00 (overlaps with history).
      // SARIMA forecasts 2026-03-30 03:00→2026-03-31 02:00 (entirely inside history).
      // Appending after history would create a time-warp; merging shows both on the same axis.
      const realMap = new Map(
        trafficHourly
          .filter((r) => r.link === selectedLink)
          .map((r) => [`${r.date}_${r.hour}`, r])
      );
      const fcMap = new Map(
        forecastSeries
          .filter((r) => r.model_name === selectedModel && r.link === selectedLink)
          .map((r) => [`${r.date}_${r.hour}`, r])
      );
      const allKeys = [...new Set([...realMap.keys(), ...fcMap.keys()])].sort();
      return allKeys.map((key) => {
        const real = realMap.get(key);
        const fc   = fcMap.get(key);
        const sep  = key.indexOf("_");
        const date = key.slice(0, sep);
        const hour = key.slice(sep + 1);
        return {
          label:     shortLabel(date, hour),
          real_in:   real?.inbound_mbps  ?? null,
          real_out:  real?.outbound_mbps ?? null,
          predicted: fc ? Number(fc.forecast_mbps) : null,
        };
      });
    }

    // LSTM — historical (solid) then predicted 24h continuation (dashed)
    const histRows = trafficHourly
      .filter((r) => r.link === selectedLink)
      .sort((a, b) => {
        const dc = a.date.localeCompare(b.date);
        return dc !== 0 ? dc : a.hour.localeCompare(b.hour);
      })
      .map((r) => ({
        label:         shortLabel(r.date, r.hour),
        real_in:       r.inbound_mbps as number | null,
        real_out:      r.outbound_mbps as number | null,
        predicted_in:  null as number | null,
        predicted_out: null as number | null,
      }));

    const lstmPredIn = (lstmForecastPredictions as LSTMForecastPredictionRow[])
      .filter((r) => r.link === selectedLink && r.direction === "Inbound")
      .sort((a, b) => {
        const dc = a.date.localeCompare(b.date);
        return dc !== 0 ? dc : a.hour.localeCompare(b.hour);
      });
    const lstmPredOut = (lstmForecastPredictions as LSTMForecastPredictionRow[])
      .filter((r) => r.link === selectedLink && r.direction === "Outbound")
      .sort((a, b) => {
        const dc = a.date.localeCompare(b.date);
        return dc !== 0 ? dc : a.hour.localeCompare(b.hour);
      });

    const forecastRows = lstmPredIn.map((r, i) => ({
      label:         shortLabel(r.date, r.hour),
      real_in:       null as number | null,
      real_out:      null as number | null,
      predicted_in:  r.predicted_mbps,
      predicted_out: lstmPredOut[i]?.predicted_mbps ?? null,
    }));

    return [...histRows, ...forecastRows];
  }, [selectedModel, selectedLink, predictions, trafficHourly, forecastSeries, lstmForecastPredictions]);

  // ── Prophet P90 reference (must be before congDist) ─────────────────────────

  const prophetP90 = predictions.find((r) => r.link === selectedLink) as any;
  const p90Val = prophetP90?.p90 ?? 0;
  const prophetAlert = prophetAlerts.find((r) => r.liaison === selectedLink);

  // ── Congestion distribution for forecast day ───────────────────────────────

  const congDist = useMemo((): Record<CongLevel, number> => {
    const zero = { Normal: 0, Légère: 0, Attention: 0, Alerte: 0, Critique: 0 };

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
      // ARIMA/SARIMA operate at the same raw-traffic scale as the LSTM model.
      // Use the LSTM Inbound threshold (P90 of same raw data) as the capacity reference.
      const lstmThr = lstmForecastAlerts
        .find((r) => r.link === selectedLink && r.direction === "Inbound")?.threshold_mbps;
      const threshold = lstmThr || p90Inbound || 0.001;
      chartData
        .filter((r: any) => r.predicted != null)   // only forecast rows
        .forEach((r: any) => {
          zero[classifyPct((r.predicted / threshold) * 100)]++;
        });
      return zero;
    }

    // LSTM — classify predicted 24h if available, else use historical vs threshold
    const inAlert = lstmForecastAlerts.find((r) => r.link === selectedLink && r.direction === "Inbound");
    const thr = inAlert?.threshold_mbps || 0.001;
    const lstmPredIn = (lstmForecastPredictions as LSTMForecastPredictionRow[])
      .filter((r) => r.link === selectedLink && r.direction === "Inbound");

    if (lstmPredIn.length > 0) {
      lstmPredIn.forEach((r) => {
        zero[classifyPct((r.predicted_mbps / thr) * 100)]++;
      });
    } else if (inAlert) {
      trafficHourly
        .filter((r) => r.link === selectedLink)
        .forEach((r) => {
          zero[classifyPct((r.inbound_mbps / thr) * 100)]++;
        });
    }
    return zero;
  }, [selectedModel, selectedLink, predictions, chartData, p90Inbound, lstmForecastAlerts, trafficHourly, lstmForecastPredictions]);

  const congTotal = Object.values(congDist).reduce((s, v) => s + v, 0);

  // ── LSTM threshold lines ───────────────────────────────────────────────────

  const lstmAlerts = lstmForecastAlerts.filter((r) => r.link === selectedLink);
  const lstmThrIn  = lstmAlerts.find((r) => r.direction === "Inbound")?.threshold_mbps;
  const lstmThrOut = lstmAlerts.find((r) => r.direction === "Outbound")?.threshold_mbps;

  // ── Y-axis domains ────────────────────────────────────────────────────────

  const yDomainIN = useMemo((): [any, any] => {
    const vals = chartData.flatMap((r: any) =>
      [r.real_in, r.predicted, r.band_hi, r.predicted_in].filter((v) => v != null && v > 0)
    ) as number[];
    if (!vals.length) return ["auto", "auto"];
    return [0, Math.ceil(Math.max(...vals) * 1.15 * 1000) / 1000];
  }, [chartData]);

  const yDomainOUT = useMemo((): [any, any] => {
    const vals = chartData.flatMap((r: any) =>
      [r.real_out, r.predicted_out,
       (selectedModel === "ARIMA" || selectedModel === "SARIMA") ? r.predicted : null,
      ].filter((v) => v != null && v > 0)
    ) as number[];
    if (!vals.length) return ["auto", "auto"];
    return [0, Math.ceil(Math.max(...vals) * 1.15 * 1000) / 1000];
  }, [chartData, selectedModel]);

  // ── Tick formatter ────────────────────────────────────────────────────────

  const tickInterval = Math.max(0, Math.floor(chartData.length / 26) - 1);

  const tickFmt = (v: string) =>
    v?.includes("07:00") || v?.includes("00:00") ? v.slice(0, 5) : "";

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

  const forecastVals = chartData.map((r: any) => r.predicted).filter((v: any) => v != null) as number[];
  const maxPred = forecastVals.length ? Math.max(...forecastVals) : 0;
  const avgPred = forecastVals.length ? forecastVals.reduce((s, v) => s + v, 0) / forecastVals.length : 0;

  return (
    <div className="space-y-6">

      {/* ── 1. Model selector ─────────────────────────────────────────────── */}
      <div className="rounded-2xl p-5" style={{ background: "#111", border: "1px solid #222" }}>
        <p className="text-xs font-semibold uppercase tracking-wide mb-4" style={{ color: "#444" }}>
          Sélectionner le modèle de prédiction
        </p>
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

      {/* ── 3. Chart ──────────────────────────────────────────────────────── */}
      <div className="rounded-2xl p-5" style={{ background: "#1a1a1a", border: "1px solid #2a2a2a" }}>

        {/* Chart header */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-5">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <h3 className="font-semibold text-sm" style={{ color: "#f0f0f0" }}>
                Trafic réel vs Prédiction — {selectedLink}
              </h3>
              {modelCfg.date && (
                <span className="text-xs px-2 py-0.5 rounded-full font-mono"
                  style={{ background: `${ACCENT}18`, color: ACCENT, border: `1px solid ${ACCENT}40` }}>
                  {modelCfg.date}
                </span>
              )}
            </div>
            <p className="text-xs" style={{ color: "#444" }}>
              {selectedModel === "Prophet"
                ? "Trafic réel IN (bleu) · Prédiction Prophet (tirets) · Intervalle de confiance"
                : selectedModel === "LSTM Forecasting"
                ? "IN : historique bleu + prédit tirets violet · OUT : historique vert + prédit tirets teal"
                : `IN réel (bleu) + prédit ${selectedModel} (tirets) · OUT réel (vert) · Seuil P90 Prophet`}
            </p>
          </div>

          {/* Legend chips */}
          <div className="flex items-center gap-2 flex-wrap flex-shrink-0">
            <div className="flex items-center gap-1.5 text-xs">
              <span className="w-6 border-t-2 rounded" style={{ borderColor: "#6366f1" }} />
              <span style={{ color: "#555" }}>IN réel</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              <span className="w-6 border-t-2 rounded" style={{ borderColor: "#22c55e" }} />
              <span style={{ color: "#555" }}>OUT réel</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              <span className="w-6 border-t-2 border-dashed rounded" style={{ borderColor: ACCENT }} />
              <span style={{ color: "#555" }}>Prédit IN</span>
            </div>
            {selectedModel === "LSTM Forecasting" && (
              <div className="flex items-center gap-1.5 text-xs">
                <span className="w-6 border-t-2 border-dashed rounded" style={{ borderColor: "#22d4a0" }} />
                <span style={{ color: "#555" }}>Prédit OUT</span>
              </div>
            )}
          </div>
        </div>

        {/* ── IN chart ── */}
        <p className="text-xs font-semibold mb-2" style={{ color: "#6366f1" }}>▲ Inbound (IN)</p>
        <ResponsiveContainer width="100%" height={220}>
          <ComposedChart data={chartData as any[]} margin={{ top: 4, right: 16, left: 0, bottom: 4 }}>
            <defs>
              <linearGradient id="gIn" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor="#6366f1" stopOpacity={0.15} />
                <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: "#444", fontSize: 9 }} axisLine={false} tickLine={false}
              interval={tickInterval} tickFormatter={tickFmt} />
            <YAxis domain={yDomainIN} tick={{ fill: "#444", fontSize: 9 }} axisLine={false} tickLine={false}
              tickFormatter={(v: number) => v.toFixed(v < 1 ? 3 : 0)} width={55} />
            <Tooltip content={<ChartTooltip />} />

            {selectedModel === "Prophet" && (
              <>
                <Area type="monotone" dataKey="band_hi" name="band_hi" stroke="none"
                  fill={ACCENT} fillOpacity={0.08} legendType="none" />
                <Area type="monotone" dataKey="band_lo" name="band_lo" stroke="none"
                  fill="#1a1a1a" fillOpacity={1} legendType="none" />
              </>
            )}

            {selectedModel === "Prophet" && p90Val > 0 && (
              <ReferenceLine y={p90Val} stroke={ACCENT} strokeDasharray="6 3" strokeWidth={1.2}
                label={{ value: `P90 ${p90Val.toFixed(0)} Mbps`, fill: ACCENT, fontSize: 9, position: "insideTopRight" }} />
            )}
            {(selectedModel === "ARIMA" || selectedModel === "SARIMA" || selectedModel === "LSTM Forecasting") && lstmThrIn != null && (
              <ReferenceLine y={lstmThrIn} stroke="#ef4444" strokeDasharray="5 3" strokeWidth={1}
                label={{ value: `Seuil P90 IN ${lstmThrIn.toFixed(3)} Mbps`, fill: "#ef4444", fontSize: 9, position: "insideTopRight" }} />
            )}

            <Line type="monotone" dataKey="real_in" name="Trafic IN réel" stroke="#6366f1"
              strokeWidth={1.8} dot={false} activeDot={{ r: 3, fill: "#6366f1" }} connectNulls legendType="none" />

            {selectedModel !== "LSTM Forecasting" && (
              <Line type="monotone" dataKey="predicted" name={`Prédit IN ${selectedModel}`}
                stroke={ACCENT} strokeWidth={2.2} strokeDasharray="8 4" dot={false}
                activeDot={{ r: 4, fill: ACCENT }} connectNulls legendType="none" />
            )}
            {selectedModel === "LSTM Forecasting" && (
              <Line type="monotone" dataKey="predicted_in" name="Prédit IN (LSTM)"
                stroke={ACCENT} strokeWidth={2.2} strokeDasharray="8 4" dot={false}
                activeDot={{ r: 4, fill: ACCENT }} connectNulls legendType="none" />
            )}
          </ComposedChart>
        </ResponsiveContainer>

        {/* ── OUT chart ── */}
        <p className="text-xs font-semibold mb-2 mt-6" style={{ color: "#22c55e" }}>▼ Outbound (OUT)</p>
        <ResponsiveContainer width="100%" height={220}>
          <ComposedChart data={chartData as any[]} margin={{ top: 4, right: 16, left: 0, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: "#444", fontSize: 9 }} axisLine={false} tickLine={false}
              interval={tickInterval} tickFormatter={tickFmt} />
            <YAxis domain={yDomainOUT} tick={{ fill: "#444", fontSize: 9 }} axisLine={false} tickLine={false}
              tickFormatter={(v: number) => v.toFixed(v < 1 ? 3 : 0)} width={55} />
            <Tooltip content={<ChartTooltip />} />

            {(selectedModel === "ARIMA" || selectedModel === "SARIMA" || selectedModel === "LSTM Forecasting") && lstmThrOut != null && (
              <ReferenceLine y={lstmThrOut} stroke="#86efac" strokeDasharray="5 3" strokeWidth={1}
                label={{ value: `Seuil P90 OUT ${lstmThrOut.toFixed(3)} Mbps`, fill: "#86efac", fontSize: 9, position: "insideTopLeft" }} />
            )}

            <Line type="monotone" dataKey="real_out" name="Trafic OUT réel" stroke="#22c55e"
              strokeWidth={1.8} dot={false} activeDot={{ r: 3, fill: "#22c55e" }} connectNulls legendType="none" />

            {(selectedModel === "ARIMA" || selectedModel === "SARIMA") && (
              <Line type="monotone" dataKey="predicted" name={`Prédit ${selectedModel}`}
                stroke={ACCENT} strokeWidth={2.2} strokeDasharray="8 4" dot={false}
                activeDot={{ r: 4, fill: ACCENT }} connectNulls legendType="none" />
            )}
            {selectedModel === "LSTM Forecasting" && (
              <Line type="monotone" dataKey="predicted_out" name="Prédit OUT (LSTM)"
                stroke="#22d4a0" strokeWidth={2.2} strokeDasharray="8 4" dot={false}
                activeDot={{ r: 4, fill: "#22d4a0" }} connectNulls legendType="none" />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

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
              const levels: CongLevel[] = ["Critique", "Alerte", "Attention", "Légère", "Normal"];
              const dominant = levels.find((l) => congDist[l] > 0) || "Normal";
              const color = CONG_COLORS[dominant];
              const icon = dominant === "Normal" || dominant === "Légère"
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
            {(["Normal", "Légère", "Attention", "Alerte", "Critique"] as CongLevel[]).map((lvl) => (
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
      {selectedModel !== "LSTM Forecasting" && (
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
                    : ["Heure", "IN réel (Mbps)", "OUT réel (Mbps)", "Prédit (Mbps)", "Écart IN", "% P90", "Niveau"]
                  ).map((h) => (
                    <th key={h} className="text-left text-xs font-semibold uppercase tracking-wide pb-3 pr-4 pt-3 pl-4 whitespace-nowrap"
                      style={{ color: "#444" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {chartData.slice(0, 72).map((row: any, i: number) => {
                  const lstmThrForTable = lstmForecastAlerts
                    .find((r) => r.link === selectedLink && r.direction === "Inbound")?.threshold_mbps
                    || p90Inbound || 0.001;
                  const pct = selectedModel === "Prophet"
                    ? row.pct
                    : row.predicted != null ? (row.predicted / lstmThrForTable) * 100 : 0;
                  const lvl: CongLevel = (row.congestion as CongLevel) || classifyPct(pct);
                  const cc = CONG_COLORS[lvl];
                  const delta = row.real_in != null ? row.predicted - row.real_in : null;
                  return (
                    <tr key={i} style={{ borderBottom: "1px solid #111" }}>
                      <td className="py-2.5 pl-4 pr-4">
                        <span className="text-xs font-mono font-bold" style={{ color: "#aaa" }}>{row.label}</span>
                      </td>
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
                          <td className="py-2.5 pr-4"><span className="text-xs font-mono font-bold" style={{ color: ACCENT }}>{row.predicted?.toFixed(4) ?? "—"}</span></td>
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
      )}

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
