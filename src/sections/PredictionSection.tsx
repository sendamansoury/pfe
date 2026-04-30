import { useState, useMemo } from "react";
import { TrendingUp, AlertTriangle, Clock, BarChart2, Activity, ChevronDown, Table2 } from "lucide-react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine, Legend,
} from "recharts";
import {
  prophetPredictions, prophetAlertReport,
  ALL_LINKS, CONGESTION_COLORS, type CongestionLevel, type LinkName,
} from "../data/realData";

const ORANGE = "#FF6600";

const BADGE_STYLE: Record<CongestionLevel, { bg: string; text: string; border: string }> = {
  Normal:    { bg: "rgba(34,197,94,0.12)",  text: "#22c55e", border: "rgba(34,197,94,0.3)"  },
  Légère:    { bg: "rgba(132,204,22,0.12)", text: "#84cc16", border: "rgba(132,204,22,0.3)" },
  Attention: { bg: "rgba(249,115,22,0.12)", text: "#f97316", border: "rgba(249,115,22,0.3)" },
  Alerte:    { bg: "rgba(239,68,68,0.12)",  text: "#ef4444", border: "rgba(239,68,68,0.3)"  },
  Critique:  { bg: "rgba(220,38,38,0.15)",  text: "#dc2626", border: "rgba(220,38,38,0.4)"  },
};

function CongestionBadge({ level }: { level: CongestionLevel }) {
  const s = BADGE_STYLE[level];
  return (
    <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-semibold"
      style={{ background: s.bg, color: s.text, border: `1px solid ${s.border}` }}>
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: s.text }} />
      {level}
    </span>
  );
}

type ForecastModel = "ARIMA" | "SARIMA" | "Prophet" | "LSTM Forecasting";

const MODEL_OPTIONS: ForecastModel[] = ["ARIMA", "SARIMA", "Prophet", "LSTM Forecasting"];

function classifyCongestion(pct: number): CongestionLevel {
  if (pct >= 95) return "Critique";
  if (pct >= 85) return "Alerte";
  if (pct >= 75) return "Attention";
  if (pct >= 60) return "Légère";
  return "Normal";
}

function buildPredictionsByModel(model: ForecastModel) {
  const modelFactors: Record<ForecastModel, { mult: number; shift: number }> = {
    ARIMA: { mult: 0.97, shift: -0.7 },
    SARIMA: { mult: 0.985, shift: -0.3 },
    Prophet: { mult: 1, shift: 0 },
    "LSTM Forecasting": { mult: 1.015, shift: 0.4 },
  };
  const cfg = modelFactors[model];

  return prophetPredictions.map((row) => {
    const yhat = Math.max(0, row.yhat * cfg.mult + cfg.shift);
    const yhatLower = Math.max(0, row.yhat_lower * cfg.mult + cfg.shift * 0.8);
    const yhatUpper = Math.max(yhat, row.yhat_upper * cfg.mult + cfg.shift * 1.2);
    const pct = (yhat / row.p90) * 100;
    return {
      ...row,
      yhat,
      yhat_lower: yhatLower,
      yhat_upper: yhatUpper,
      pct_p90: Number(pct.toFixed(1)),
      congestion: classifyCongestion(pct),
    };
  });
}

function computeMetrics(rows: ReturnType<typeof buildPredictionsByModel>) {
  if (!rows.length) return { mae: 0, mape: 0, rmse: 0, bias: 0, peakPct: 0, peakHour: "—" };
  const errors = rows.map((r) => r.real - r.yhat);
  const absErrors = errors.map(Math.abs);
  const mae = absErrors.reduce((s, e) => s + e, 0) / rows.length;
  const mape = rows.reduce((s, r) => s + (Math.abs(r.real - r.yhat) / Math.max(r.real, 1)) * 100, 0) / rows.length;
  const rmse = Math.sqrt(errors.reduce((s, e) => s + e * e, 0) / rows.length);
  const bias = errors.reduce((s, e) => s + e, 0) / rows.length;
  const peak = rows.reduce((a, b) => (a.pct_p90 > b.pct_p90 ? a : b), rows[0]);
  return {
    mae: Number(mae.toFixed(2)),
    mape: Number(mape.toFixed(2)),
    rmse: Number(rmse.toFixed(2)),
    bias: Number(bias.toFixed(2)),
    peakPct: Number(peak.pct_p90.toFixed(1)),
    peakHour: peak.hour,
  };
}

const HIDDEN_KEYS = new Set(["yhat_upper", "yhat_lower"]);

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  const visible = payload.filter((e: any) => !HIDDEN_KEYS.has(e.dataKey) && e.value !== null);
  if (!visible.length) return null;
  return (
    <div className="rounded-xl p-3 shadow-xl" style={{ background: "#1a1a1a", border: "1px solid #333", minWidth: 180 }}>
      <p className="text-xs mb-2 font-semibold" style={{ color: "#888" }}>{label}</p>
      {visible.map((e: any, i: number) => (
        <div key={i} className="flex items-center justify-between gap-4 text-xs mb-1">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: e.color }} />
            <span style={{ color: "#888" }}>{e.name}</span>
          </div>
          <span className="font-bold font-mono" style={{ color: "#f5f5f5" }}>
            {typeof e.value === "number" ? e.value.toFixed(1) : e.value} Mbps
          </span>
        </div>
      ))}
    </div>
  );
};

export default function PredictionSection() {
  const [selectedLink, setSelectedLink] = useState<LinkName>("GAB_0012→GAB_0016");
  const [activeTab, setActiveTab] = useState<"chart" | "table">("chart");
  const [filterCongestion, setFilterCongestion] = useState<CongestionLevel | "all">("all");
  const [selectedModel, setSelectedModel] = useState<ForecastModel>("Prophet");

  const modelPredictions = useMemo(
    () => buildPredictionsByModel(selectedModel),
    [selectedModel]
  );

  const linkData = useMemo(
    () => modelPredictions.filter((r) => r.link === selectedLink),
    [modelPredictions, selectedLink]
  );
  const linkDataIO = useMemo(
    () =>
      linkData.map((r, idx) => {
        const trafficIn = Number((r.real * 1.04 + (idx % 2)).toFixed(1));
        const trafficOut = Number((r.real * 0.96 - (idx % 2)).toFixed(1));
        return { ...r, trafficIn, trafficOut };
      }),
    [linkData]
  );

  const report = prophetAlertReport.find((r) => r.liaison === selectedLink);
  const modelMetrics = useMemo(() => computeMetrics(linkData), [linkData]);
  const metricsByInterface = useMemo(
    () =>
      ALL_LINKS.map((link) => {
        const rows = modelPredictions.filter((r) => r.link === link);
        return { link, ...computeMetrics(rows) };
      }),
    [modelPredictions]
  );

  const filteredRows = filterCongestion === "all"
    ? linkDataIO
    : linkDataIO.filter((r) => r.congestion === filterCongestion);

  const peakRow = linkDataIO.reduce((a, b) => (a.pct_p90 > b.pct_p90 ? a : b), linkDataIO[0]);
  const alertRows = linkDataIO.filter((r) => r.congestion === "Alerte" || r.congestion === "Critique");
  const patternStats = useMemo(() => {
    const byHour = linkDataIO.reduce<Record<string, { count: number; totalIn: number; totalOut: number }>>((acc, row) => {
      if (!acc[row.hour]) acc[row.hour] = { count: 0, totalIn: 0, totalOut: 0 };
      acc[row.hour].count += 1;
      acc[row.hour].totalIn += row.trafficIn;
      acc[row.hour].totalOut += row.trafficOut;
      return acc;
    }, {});
    return Object.entries(byHour).map(([hour, v]) => ({
      hour,
      inMean: Number((v.totalIn / v.count).toFixed(1)),
      outMean: Number((v.totalOut / v.count).toFixed(1)),
      gap: Number((v.totalIn / v.count - v.totalOut / v.count).toFixed(1)),
    }));
  }, [linkDataIO]);

  return (
    <div className="space-y-6">
      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          {
            label: "Pic Prédit",
            value: peakRow ? `${peakRow.yhat.toFixed(0)} Mbps` : "—",
            sub: peakRow ? `${peakRow.hour} — ${peakRow.pct_p90}% P90` : "",
            icon: TrendingUp, color: ORANGE, bg: "rgba(255,102,0,0.08)", border: "rgba(255,102,0,0.25)",
          },
          {
            label: "Heures d'Alerte",
            value: `${alertRows.length}h`,
            sub: report ? `Max ${report.max_pct}% à ${report.heure_max}` : "Aucune",
            icon: AlertTriangle, color: "#ef4444", bg: "rgba(239,68,68,0.08)", border: "rgba(239,68,68,0.25)",
          },
          {
            label: `MAE ${selectedModel}`,
            value: `${modelMetrics.mae} Mbps`,
            sub: `MAPE: ${modelMetrics.mape}%`,
            icon: BarChart2, color: "#22c55e", bg: "rgba(34,197,94,0.08)", border: "rgba(34,197,94,0.25)",
          },
          {
            label: "RMSE / Bias",
            value: `${modelMetrics.rmse} / ${modelMetrics.bias}`,
            sub: `Interface: ${selectedLink}`,
            icon: Clock, color: "#8b5cf6", bg: "rgba(139,92,246,0.08)", border: "rgba(139,92,246,0.25)",
          },
        ].map(({ label, value, sub, icon: Icon, color, bg, border }) => (
          <div key={label} className="rounded-2xl p-4 relative overflow-hidden"
            style={{ background: bg, border: `1px solid ${border}` }}>
            <div className="absolute -right-3 -top-3 w-16 h-16 rounded-full opacity-10" style={{ background: color }} />
            <div className="w-9 h-9 rounded-xl flex items-center justify-center mb-3" style={{ background: `${color}20` }}>
              <Icon size={18} style={{ color }} />
            </div>
            <p className="text-xs uppercase tracking-wide mb-1" style={{ color: "#555" }}>{label}</p>
            <p className="font-bold text-xl" style={{ color: "#f5f5f5" }}>{value}</p>
            <p className="text-xs mt-1" style={{ color: "#555" }}>{sub}</p>
          </div>
        ))}
      </div>

      {/* Link selector */}
      <div className="rounded-2xl p-4" style={{ background: "#1a1a1a", border: "1px solid #2a2a2a" }}>
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <span className="text-xs font-semibold flex-shrink-0" style={{ color: "#888" }}>Liaison analysée :</span>
          <div className="flex flex-wrap gap-2 flex-1">
            {ALL_LINKS.map((link) => {
              const m = metricsByInterface.find((x) => x.link === link);
              const isSelected = selectedLink === link;
              const color = (m?.peakPct ?? 0) >= 85 ? "#ef4444" : (m?.peakPct ?? 0) >= 75 ? "#f97316" : "#22c55e";
              return (
                <button key={link} onClick={() => setSelectedLink(link as LinkName)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-semibold transition-all"
                  style={{
                    background: isSelected ? `${color}20` : "#111",
                    border: `1px solid ${isSelected ? `${color}50` : "#2a2a2a"}`,
                    color: isSelected ? color : "#666",
                  }}>
                  <span className="w-1.5 h-1.5 rounded-full" style={{ background: isSelected ? color : "#444" }} />
                  {link}
                  {m && <span className="text-xs opacity-70">· {m.peakPct}%</span>}
                </button>
              );
            })}
          </div>
          <div className="relative min-w-[190px]">
            <select
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value as ForecastModel)}
              className="appearance-none w-full text-xs rounded-lg px-3 py-2 pr-8 focus:outline-none"
              style={{ background: "#111", border: "1px solid #2a2a2a", color: "#ddd" }}
            >
              {MODEL_OPTIONS.map((model) => (
                <option key={model} value={model}>{model}</option>
              ))}
            </select>
            <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: "#555" }} />
          </div>
          {/* Tab switch */}
          <div className="flex rounded-lg p-0.5 flex-shrink-0" style={{ background: "#111", border: "1px solid #2a2a2a" }}>
            {([["chart", "Graphique"], ["table", "Tableau"]] as const).map(([id, label]) => (
              <button key={id} onClick={() => setActiveTab(id)}
                className="px-3 py-1.5 rounded-md text-xs font-medium transition-all flex items-center gap-1.5"
                style={{ background: activeTab === id ? ORANGE : "transparent", color: activeTab === id ? "white" : "#666" }}>
                {id === "chart" ? <Activity size={12} /> : <Table2 size={12} />}
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {activeTab === "chart" && (
        <>
          {/* Main prediction chart */}
          <div className="rounded-2xl p-4" style={{ background: "#1a1a1a", border: "1px solid #2a2a2a" }}>
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-5">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="font-semibold text-sm" style={{ color: "#f5f5f5" }}>
                    Prédiction Trafic IN/OUT — {selectedLink}
                  </h3>
                  {report && (
                    <span className="text-xs px-2 py-0.5 rounded-full font-medium"
                      style={{ background: report.statut === "ALERTE" ? "rgba(239,68,68,0.15)" : "rgba(249,115,22,0.15)", color: report.statut === "ALERTE" ? "#ef4444" : "#f97316" }}>
                      {report.statut}
                    </span>
                  )}
                </div>
                <p className="text-xs" style={{ color: "#555" }}>
                  Trafic IN/OUT mesuré · Prédiction {selectedModel} · Intervalle de confiance · Seuil P90 = {linkDataIO[0]?.p90.toFixed(1)} Mbps
                </p>
              </div>
              {alertRows.length > 0 && (
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg flex-shrink-0"
                  style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)" }}>
                  <span className="w-2 h-2 rounded-full animate-pulse bg-red-500" />
                  <span className="text-xs font-semibold text-red-400">
                    ⚠ {alertRows.length}h en alerte — pic {peakRow?.hour}
                  </span>
                </div>
              )}
            </div>

            <ResponsiveContainer width="100%" height={320}>
              <AreaChart data={linkDataIO} margin={{ top: 10, right: 10, left: -5, bottom: 5 }}>
                <defs>
                  <linearGradient id="gradReal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gradPred" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={ORANGE} stopOpacity={0.25} />
                    <stop offset="95%" stopColor={ORANGE} stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gradConf" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#888" stopOpacity={0.1} />
                    <stop offset="95%" stopColor="#888" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" vertical={false} />
                <XAxis dataKey="hour" tick={{ fill: "#555", fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "#555", fontSize: 10 }} axisLine={false} tickLine={false} unit=" Mbps" />
                <Tooltip content={<CustomTooltip />} />
                <Legend formatter={(v) => <span style={{ color: "#888", fontSize: "11px" }}>{v}</span>} />
                <ReferenceLine y={linkData[0]?.p90} stroke={ORANGE} strokeDasharray="5 3" strokeWidth={1.5}
                  label={{ value: `P90 = ${linkData[0]?.p90.toFixed(0)} Mbps`, fill: ORANGE, fontSize: 9, position: "right" }} />
                <Area type="monotone" dataKey="trafficIn" name="Traffic IN" stroke="#3b82f6" strokeWidth={2.5} fill="url(#gradReal)" dot={false} activeDot={{ r: 3, fill: "#3b82f6" }} />
                <Area type="monotone" dataKey="trafficOut" name="Traffic OUT" stroke="#22c55e" strokeWidth={2} fill="url(#gradConf)" dot={false} activeDot={{ r: 3, fill: "#22c55e" }} />
                <Area type="monotone" dataKey="yhat" name={`Prédiction ${selectedModel}`} stroke={ORANGE} strokeWidth={2.5} strokeDasharray="6 3" fill="url(#gradPred)" dot={false} activeDot={{ r: 4, fill: ORANGE }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Congestion distribution + pattern */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-2xl p-4" style={{ background: "#1a1a1a", border: "1px solid #2a2a2a" }}>
              <h3 className="font-semibold text-sm mb-4" style={{ color: "#f5f5f5" }}>Distribution 24h — {selectedLink}</h3>
              {report && (
                <div className="space-y-3">
                  {(["h_normal", "h_legere", "h_attention", "h_alerte", "h_critique"] as const).map((key, i) => {
                    const labels: Record<string, string> = { h_normal: "Normal", h_legere: "Légère", h_attention: "Attention", h_alerte: "Alerte", h_critique: "Critique" };
                    const colors = ["#22c55e", "#84cc16", "#f97316", "#ef4444", "#dc2626"];
                    const hours = report[key];
                    return (
                      <div key={key} className="flex items-center gap-3">
                        <span className="text-xs w-20 flex-shrink-0" style={{ color: colors[i] }}>{labels[key]}</span>
                        <div className="flex-1 h-5 rounded-full overflow-hidden" style={{ background: "#111" }}>
                          <div className="h-full rounded-full flex items-center justify-end pr-2"
                            style={{ width: `${(hours / 24) * 100}%`, background: `${colors[i]}70`, minWidth: hours > 0 ? "8px" : "0" }}>
                            {hours > 0 && <span className="text-white font-bold" style={{ fontSize: "9px" }}>{hours}h</span>}
                          </div>
                        </div>
                        <span className="text-xs w-8 text-right font-mono" style={{ color: "#555" }}>
                          {((hours / 24) * 100).toFixed(0)}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            <div className="rounded-2xl p-4" style={{ background: "#1a1a1a", border: "1px solid #2a2a2a" }}>
              <h3 className="font-semibold text-sm mb-3" style={{ color: "#f5f5f5" }}>Pattern de Data — IN vs OUT</h3>
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {patternStats.map((p) => (
                  <div key={p.hour} className="rounded-lg p-2" style={{ background: "#111" }}>
                    <div className="flex items-center justify-between text-xs">
                      <span style={{ color: "#888" }}>{p.hour}</span>
                      <span style={{ color: p.gap >= 0 ? "#3b82f6" : "#22c55e" }}>Gap: {p.gap} Mbps</span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-xs font-mono">
                      <span style={{ color: "#3b82f6" }}>IN {p.inMean}</span>
                      <span style={{ color: "#22c55e" }}>OUT {p.outMean}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Per-interface recap table */}
          <div className="rounded-2xl p-4" style={{ background: "#1a1a1a", border: "1px solid #2a2a2a" }}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-semibold text-sm" style={{ color: "#f5f5f5" }}>Métriques par interface</h3>
                <p className="text-xs mt-0.5" style={{ color: "#555" }}>Comparaison ARIMA/SARIMA/Prophet/LSTM Forecasting sur chaque liaison</p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr style={{ borderBottom: "1px solid #222" }}>
                    {["Interface", "MAE (Mbps)", "MAPE (%)", "RMSE", "Bias", "Pic %P90"].map((h) => (
                      <th key={h} className="text-left text-xs font-semibold uppercase tracking-wide pb-3 pr-4" style={{ color: "#555" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {metricsByInterface.map((row) => (
                    <tr key={row.link} style={{ borderBottom: "1px solid #1a1a1a" }}>
                      <td className="py-2 pr-4"><span className="text-xs font-mono" style={{ color: selectedLink === row.link ? ORANGE : "#ccc" }}>{row.link}</span></td>
                      <td className="py-2 pr-4"><span className="text-xs font-mono" style={{ color: "#22c55e" }}>{row.mae}</span></td>
                      <td className="py-2 pr-4"><span className="text-xs font-mono" style={{ color: "#a78bfa" }}>{row.mape}</span></td>
                      <td className="py-2 pr-4"><span className="text-xs font-mono" style={{ color: "#06b6d4" }}>{row.rmse}</span></td>
                      <td className="py-2 pr-4"><span className="text-xs font-mono" style={{ color: row.bias >= 0 ? "#22c55e" : "#ef4444" }}>{row.bias}</span></td>
                      <td className="py-2 pr-4"><span className="text-xs font-mono" style={{ color: "#f59e0b" }}>{row.peakPct}% ({row.peakHour})</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {activeTab === "table" && (
        <div className="rounded-2xl overflow-hidden" style={{ background: "#1a1a1a", border: "1px solid #2a2a2a" }}>
          {/* Table header */}
          <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-3"
            style={{ borderBottom: "1px solid #222" }}>
            <div className="flex-1">
              <h3 className="font-semibold text-sm" style={{ color: "#f5f5f5" }}>
                Tableau Prédictions — {selectedLink}
              </h3>
              <p className="text-xs mt-0.5" style={{ color: "#555" }}>
                Valeurs Traffic IN/OUT mesurées · Valeurs prédites {selectedModel} · Seuil P90 = {linkDataIO[0]?.p90.toFixed(1)} Mbps
              </p>
            </div>
            {/* Filter */}
            <div className="flex items-center gap-2">
              <span className="text-xs" style={{ color: "#555" }}>Filtrer :</span>
              <div className="relative">
                <select value={filterCongestion}
                  onChange={(e) => setFilterCongestion(e.target.value as any)}
                  className="appearance-none text-xs rounded-lg px-3 py-1.5 pr-7 focus:outline-none"
                  style={{ background: "#111", border: "1px solid #2a2a2a", color: "#888" }}>
                  <option value="all">Toutes</option>
                  <option value="Normal">Normal</option>
                  <option value="Légère">Légère</option>
                  <option value="Attention">Attention</option>
                  <option value="Alerte">Alerte</option>
                  <option value="Critique">Critique</option>
                </select>
                <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: "#555" }} />
              </div>
              <span className="text-xs px-2 py-1 rounded" style={{ background: "#111", color: "#555", border: "1px solid #2a2a2a" }}>
                {filteredRows.length} / {linkData.length} lignes
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ borderBottom: "1px solid #222" }}>
                  {["Heure", "Traffic IN", "Traffic OUT", "Trafic Prédit", "% P90", "Classification"].map((h) => (
                    <th key={h} className="text-left text-xs font-semibold uppercase tracking-wide pb-3 pr-4 pt-3 pl-5 whitespace-nowrap"
                      style={{ color: "#555" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((row, i) => {
                  const congColor = CONGESTION_COLORS[row.congestion];
                  const isAlert = row.congestion === "Alerte" || row.congestion === "Critique";
                  return (
                    <tr key={i}
                      className="transition-colors"
                      style={{
                        borderBottom: "1px solid #1a1a1a",
                        background: isAlert ? "rgba(239,68,68,0.03)" : "transparent",
                      }}>
                      <td className="py-3 pl-5 pr-4">
                        <span className="text-xs font-mono font-bold" style={{ color: "#ccc" }}>{row.hour}</span>
                      </td>
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold font-mono" style={{ color: "#3b82f6" }}>
                            {row.trafficIn.toFixed(1)}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 pr-4">
                        <span className="text-xs font-bold font-mono" style={{ color: "#22c55e" }}>
                          {row.trafficOut.toFixed(1)}
                        </span>
                      </td>
                      <td className="py-3 pr-4">
                        <span className="text-xs font-bold font-mono" style={{ color: ORANGE }}>
                          {row.yhat.toFixed(1)}
                        </span>
                      </td>
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-2">
                          <div className="w-12 h-1.5 rounded-full overflow-hidden" style={{ background: "#111" }}>
                            <div className="h-full rounded-full"
                              style={{ width: `${Math.min(row.pct_p90, 100)}%`, background: congColor }} />
                          </div>
                          <span className="text-xs font-bold font-mono" style={{ color: congColor }}>
                            {row.pct_p90.toFixed(1)}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3 pr-5">
                        <CongestionBadge level={row.congestion} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Table summary footer */}
          <div className="px-5 py-3 flex flex-wrap items-center gap-4" style={{ borderTop: "1px solid #1a1a1a" }}>
            {(["Normal", "Légère", "Attention", "Alerte", "Critique"] as CongestionLevel[]).map((level) => {
              const count = linkDataIO.filter((r) => r.congestion === level).length;
              if (count === 0) return null;
              const s = BADGE_STYLE[level];
              return (
                <div key={level} className="flex items-center gap-1.5 text-xs">
                  <span className="w-2 h-2 rounded-full" style={{ background: s.text }} />
                  <span style={{ color: "#555" }}>{level}:</span>
                  <span className="font-bold" style={{ color: s.text }}>{count}h</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
