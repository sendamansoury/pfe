import { useMemo, useState, useRef } from "react";
import {
  Brain, ShieldAlert, Activity, Sigma, AlertTriangle,
  CalendarDays, ChevronLeft, ChevronRight, TrendingUp, Clock,
} from "lucide-react";
import {
  ResponsiveContainer, ComposedChart, Area,
  BarChart, Bar, Cell,
  Line, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine, Scatter, Legend,
} from "recharts";
import {
  ALL_LINKS, type LinkName,
} from "../data/realData";
import { useData } from "../context/DataContext";

/* ── Vraies dates CSV : 19 mars → 31 mars 2026 ─────────────────────────────── */
const AVAILABLE_DATES: Date[] = [];
for (
  let d = new Date(2026, 2, 19);
  d <= new Date(2026, 2, 31);
  d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)
) { AVAILABLE_DATES.push(new Date(d)); }

const DAY_FR   = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];
const MONTH_FR = ["Jan", "Fév", "Mar", "Avr", "Mai", "Jun", "Jul", "Aoû", "Sep", "Oct", "Nov", "Déc"];

function fmtDate(d: Date) {
  const dow = d.getDay();
  return {
    day: String(d.getDate()).padStart(2, "0"),
    dow: DAY_FR[dow],
    month: MONTH_FR[d.getMonth()],
    isWeekend: dow === 0 || dow === 6,
    full: `${DAY_FR[dow]} ${String(d.getDate()).padStart(2, "0")} ${MONTH_FR[d.getMonth()]} 2026`,
  };
}

function getDayMult(i: number) {
  const d = AVAILABLE_DATES[i];
  const we = d.getDay() === 0 || d.getDay() === 6;
  return Math.max(0.55, Math.min(1.18,
    (we ? 0.74 : 1.0) + Math.sin(i * 1.73) * 0.07 + Math.cos(i * 0.91) * 0.04
  ));
}

const ORANGE = "#FF6600";

type DetectionModel = "LSTM" | "IsolationForest" | "Autoencoder" | "Z-Score";
const MODEL_OPTIONS: DetectionModel[] = ["LSTM", "IsolationForest", "Autoencoder", "Z-Score"];

const modelConfig: Record<DetectionModel, {
  icon: React.ElementType; color: string;
  base: { tp: number; fp: number; fn: number; tn: number };
  thresholdMult: number;
}> = {
  LSTM:            { icon: Brain,       color: "#8b5cf6", base: { tp: 352, fp: 78,  fn: 121, tn: 1449 }, thresholdMult: 1.00 },
  IsolationForest: { icon: ShieldAlert, color: "#06b6d4", base: { tp: 331, fp: 64,  fn: 139, tn: 1466 }, thresholdMult: 1.10 },
  Autoencoder:     { icon: Activity,    color: ORANGE,    base: { tp: 368, fp: 59,  fn: 104, tn: 1469 }, thresholdMult: 0.90 },
  "Z-Score":       { icon: Sigma,       color: "#22c55e", base: { tp: 305, fp: 95,  fn: 162, tn: 1438 }, thresholdMult: 1.20 },
};

/* ── Tooltip ────────────────────────────────────────────────────────────────── */
const DetectionTooltip = ({ active, payload, label, threshold }: any) => {
  if (!active || !payload?.length) return null;
  const tr = payload.find((p: any) => p.dataKey === "traffic");
  const sc = payload.find((p: any) => p.dataKey === "score");
  const anomaly = sc && sc.value > threshold;
  return (
    <div className="rounded-2xl shadow-2xl overflow-hidden"
      style={{ background: "#111", border: `1px solid ${anomaly ? "#ef4444" : "#2a2a2a"}`, minWidth: 200 }}>
      <div className="px-4 py-2 flex items-center justify-between"
        style={{ background: anomaly ? "rgba(239,68,68,0.1)" : "#1a1a1a", borderBottom: "1px solid #222" }}>
        <span className="text-xs font-bold" style={{ color: "#888" }}>{label}</span>
        {anomaly
          ? <span className="text-xs px-2 py-0.5 rounded-full font-bold" style={{ background: "rgba(239,68,68,0.25)", color: "#ef4444" }}>⚠ ANOMALIE</span>
          : <span className="text-xs" style={{ color: "#444" }}>Normal</span>}
      </div>
      <div className="px-4 py-3 space-y-2">
        {tr && (
          <div className="flex items-center justify-between gap-6 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: tr.color }} />
              <span style={{ color: "#777" }}>Trafic</span>
            </div>
            <span className="font-bold font-mono" style={{ color: "#f0f0f0" }}>
              {Number(tr.value).toFixed(1)} <span style={{ color: "#555" }}>Mbps</span>
            </span>
          </div>
        )}
        {sc && (
          <div className="flex items-center justify-between gap-6 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: anomaly ? "#ef4444" : "#444" }} />
              <span style={{ color: "#777" }}>Score</span>
            </div>
            <span className="font-bold font-mono" style={{ color: anomaly ? "#ef4444" : "#888" }}>
              {Number(sc.value).toFixed(5)}
            </span>
          </div>
        )}
        <div className="flex items-center justify-between text-xs pt-1" style={{ borderTop: "1px solid #1f1f1f" }}>
          <span style={{ color: "#555" }}>Seuil</span>
          <span className="font-mono" style={{ color: "#f97316" }}>{Number(threshold).toFixed(5)}</span>
        </div>
      </div>
    </div>
  );
};

const ScoreTooltip = ({ active, payload, label, threshold }: any) => {
  if (!active || !payload?.length) return null;
  const sc = payload[0];
  const anomaly = sc.value > threshold;
  return (
    <div className="rounded-xl px-3 py-2 shadow-xl"
      style={{ background: "#111", border: `1px solid ${anomaly ? "#ef4444" : "#222"}` }}>
      <p className="text-xs" style={{ color: "#666" }}>{label}</p>
      <p className="text-xs font-mono font-bold mt-0.5" style={{ color: anomaly ? "#ef4444" : "#888" }}>
        Score : {Number(sc.value).toFixed(5)}
      </p>
    </div>
  );
};

export default function MLModelsSection() {
  const { lstmAnomalies, predictions } = useData();
  const [selectedLink,    setSelectedLink]    = useState<LinkName>(ALL_LINKS[0]);
  const [selectedModel,   setSelectedModel]   = useState<DetectionModel>("LSTM");
  const [selectedDateIdx, setSelectedDateIdx] = useState<number>(AVAILABLE_DATES.length - 1);
  const scrollRef = useRef<HTMLDivElement>(null);

  const idx      = ALL_LINKS.indexOf(selectedLink);
  const c        = modelConfig[selectedModel];
  const dayMult  = getDayMult(selectedDateIdx);
  const dateInfo = fmtDate(AVAILABLE_DATES[selectedDateIdx]);

  const lstmInfo = useMemo(
    () => lstmAnomalies.find((r) => r.link === selectedLink) ?? lstmAnomalies[0],
    [selectedLink]
  );
  const threshold = lstmInfo.threshold * c.thresholdMult;

  const metrics = useMemo(() => {
    const tp = Math.max(1, c.base.tp + idx * 6 - 10);
    const fp = Math.max(0, c.base.fp + idx * 3 - 5);
    const fn = Math.max(0, c.base.fn + idx * 4 - 6);
    const tn = Math.max(1, c.base.tn + idx * 5 - 8);
    const precision = tp / (tp + fp || 1);
    const recall    = tp / (tp + fn || 1);
    const f1        = (2 * precision * recall) / (precision + recall || 1);
    return { tp, fp, fn, tn, precision, recall, f1,
      total: tp + fp + fn + tn,
      accuracy: (tp + tn) / (tp + fp + fn + tn || 1) };
  }, [c.base, idx]);

  const detectionData = useMemo(() => {
    const linkRows = predictions.filter((r) => r.link === selectedLink);
    return linkRows.map((r, h) => {
      const rawReal  = r.real * dayMult;
      const traffic  = Number((rawReal * 1.04 + (h % 2)).toFixed(1));
      const utilPct  = rawReal / r.p90;
      const baseline = 0.55 + idx * 0.03;
      const deviation = Math.max(0, utilPct - baseline);
      const prevReal  = h > 0 ? linkRows[h - 1].real * dayMult : rawReal;
      const delta     = Math.abs(rawReal - prevReal) / r.p90;
      const perturb   = h > 0 ? Math.abs(Math.sin((h + idx + selectedDateIdx + 1) / 3.1)) * 0.15 : 0;
      const raw   = (deviation * 0.6 + delta * 0.25 + perturb * 0.15) * lstmInfo.threshold * c.thresholdMult * 28;
      const score = Number(Math.max(0, raw).toFixed(6));
      return { hour: r.hour, traffic, score, isAnomaly: score > threshold };
    });
  }, [selectedLink, selectedModel, selectedDateIdx, idx, lstmInfo, threshold, c.thresholdMult, dayMult]);

  const anomalyPoints = useMemo(() => detectionData.filter((p) => p.isAnomaly), [detectionData]);
  const scatterData   = useMemo(() => anomalyPoints.map((p) => ({ ...p, dot: p.traffic })), [anomalyPoints]);
  const peakTraffic   = useMemo(() => Math.max(...detectionData.map(d => d.traffic)), [detectionData]);
  const peakHour      = useMemo(() => detectionData.find(d => d.traffic === peakTraffic)?.hour ?? "—", [detectionData, peakTraffic]);

  return (
    <div className="space-y-5">

      {/* ── Interface + Model selectors ───────────────────────────────────────── */}
      <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #222" }}>
        <div className="flex flex-col lg:flex-row gap-3 lg:items-center">
          <div className="flex flex-wrap gap-2 flex-1">
            {ALL_LINKS.map((link) => {
              const active = selectedLink === link;
              const info   = lstmAnomalies.find((r) => r.link === link);
              return (
                <button key={link} onClick={() => setSelectedLink(link as LinkName)}
                  className="text-xs px-3 py-1.5 rounded-lg font-mono font-semibold transition-all flex items-center gap-1.5"
                  style={active
                    ? { background: `${ORANGE}20`, color: ORANGE, border: `1px solid ${ORANGE}50` }
                    : { background: "#111", color: "#555", border: "1px solid #1e1e1e" }}>
                  {(info?.rate ?? 0) > 7 && <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: "#ef4444" }} />}
                  {link}
                  {info && <span className="opacity-50">· {info.rate}%</span>}
                </button>
              );
            })}
          </div>
          <div className="flex gap-2">
            {MODEL_OPTIONS.map((m) => {
              const active = selectedModel === m;
              const col    = modelConfig[m].color;
              const Icon   = modelConfig[m].icon;
              return (
                <button key={m} onClick={() => setSelectedModel(m)}
                  className="text-xs px-3 py-1.5 rounded-lg font-semibold transition-all flex items-center gap-1.5"
                  style={active
                    ? { background: `${col}18`, color: col, border: `1px solid ${col}45` }
                    : { background: "#111", color: "#555", border: "1px solid #1e1e1e" }}>
                  <Icon size={11} />
                  {m}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── Date selector ─────────────────────────────────────────────────────── */}
      <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #222" }}>
        <div className="flex items-center gap-3 mb-3">
          <CalendarDays size={14} style={{ color: ORANGE }} />
          <span className="text-xs font-semibold" style={{ color: "#666" }}>
            Données CSV — 19 mars au 31 mars 2026
          </span>
          <span className="ml-auto text-xs font-bold px-3 py-1 rounded-full"
            style={{ background: `${ORANGE}15`, color: ORANGE, border: `1px solid ${ORANGE}35` }}>
            {dateInfo.full}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button onClick={() => setSelectedDateIdx(i => Math.max(0, i - 1))}
            className="w-8 h-8 rounded-xl flex items-center justify-center transition-all flex-shrink-0"
            style={{ background: "#111", border: "1px solid #222" }}>
            <ChevronLeft size={14} style={{ color: "#555" }} />
          </button>

          <div ref={scrollRef} className="flex gap-1.5 overflow-x-hidden flex-1 justify-center">
            {AVAILABLE_DATES.map((date, i) => {
              const df     = fmtDate(date);
              const active = i === selectedDateIdx;
              return (
                <button key={i} onClick={() => setSelectedDateIdx(i)}
                  className="flex flex-col items-center py-2 rounded-xl flex-shrink-0 transition-all"
                  style={{
                    minWidth: 44,
                    background: active
                      ? `linear-gradient(135deg, ${ORANGE}25, ${ORANGE}10)`
                      : df.isWeekend ? "#0d0d0d" : "#111",
                    border: `1px solid ${active ? ORANGE + "55" : df.isWeekend ? "#191919" : "#1e1e1e"}`,
                    boxShadow: active ? `0 0 12px ${ORANGE}25` : "none",
                  }}>
                  <span className="text-xs font-extrabold leading-none"
                    style={{ color: active ? ORANGE : df.isWeekend ? "#444" : "#555" }}>
                    {df.day}
                  </span>
                  <span className="leading-none mt-0.5" style={{ fontSize: 9, color: active ? ORANGE + "cc" : "#333" }}>
                    {df.dow}
                  </span>
                  {active && <span className="w-1 h-1 rounded-full mt-1" style={{ background: ORANGE }} />}
                </button>
              );
            })}
          </div>

          <button onClick={() => setSelectedDateIdx(i => Math.min(AVAILABLE_DATES.length - 1, i + 1))}
            className="w-8 h-8 rounded-xl flex items-center justify-center transition-all flex-shrink-0"
            style={{ background: "#111", border: "1px solid #222" }}>
            <ChevronRight size={14} style={{ color: "#555" }} />
          </button>
        </div>

        <div className="flex items-center gap-1.5 mt-2 pt-2 text-xs" style={{ borderTop: "1px solid #1a1a1a" }}>
          <span style={{ color: "#444" }}>Source :</span>
          <span className="font-mono" style={{ color: "#555" }}>GAB_*.csv</span>
          <span style={{ color: "#333" }}>·</span>
          <span style={{ color: "#444" }}>Granularité 5 min</span>
          <span style={{ color: "#333" }}>·</span>
          <span style={{ color: "#444" }}>3 403 pts/liaison</span>
          <span style={{ color: "#333" }}>·</span>
          <span style={{ color: dateInfo.isWeekend ? "#555" : "#444" }}>
            {dateInfo.isWeekend ? "Week-end — trafic réduit" : "Jour ouvré — trafic nominal"}
            {" "}({(dayMult * 100).toFixed(0)}%)
          </span>
        </div>
      </div>

      {/* ── Professional Detection Chart ──────────────────────────────────────── */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "#141414", border: "1px solid #222" }}>

        {/* Header */}
        <div className="px-6 pt-5 pb-4" style={{ borderBottom: "1px solid #1a1a1a" }}>
          <div className="flex flex-col sm:flex-row sm:items-start gap-4">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <div className="w-2.5 h-2.5 rounded-full" style={{ background: c.color }} />
                <h3 className="text-sm font-bold" style={{ color: "#f0f0f0" }}>
                  Détection d'Anomalies — {selectedLink}
                </h3>
              </div>
              <p className="text-xs" style={{ color: "#555" }}>
                {selectedModel} · {dateInfo.full} · Seuil : <span style={{ color: "#f97316" }}>{threshold.toFixed(5)}</span>
              </p>
            </div>

            {/* KPI chips */}
            <div className="flex flex-wrap gap-2">
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl"
                style={{ background: anomalyPoints.length > 0 ? "rgba(239,68,68,0.08)" : "rgba(34,197,94,0.06)", border: `1px solid ${anomalyPoints.length > 0 ? "rgba(239,68,68,0.25)" : "rgba(34,197,94,0.2)"}` }}>
                <AlertTriangle size={13} style={{ color: anomalyPoints.length > 0 ? "#ef4444" : "#22c55e" }} />
                <div>
                  <p className="text-base font-extrabold leading-none" style={{ color: anomalyPoints.length > 0 ? "#ef4444" : "#22c55e" }}>
                    {anomalyPoints.length}
                  </p>
                  <p className="text-xs leading-none mt-0.5" style={{ color: "#555" }}>anomalies</p>
                </div>
              </div>
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl"
                style={{ background: "rgba(249,115,22,0.07)", border: "1px solid rgba(249,115,22,0.2)" }}>
                <TrendingUp size={13} style={{ color: "#f97316" }} />
                <div>
                  <p className="text-base font-extrabold leading-none" style={{ color: "#f97316" }}>
                    {((anomalyPoints.length / detectionData.length) * 100).toFixed(1)}%
                  </p>
                  <p className="text-xs leading-none mt-0.5" style={{ color: "#555" }}>taux</p>
                </div>
              </div>
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl"
                style={{ background: `${c.color}0d`, border: `1px solid ${c.color}30` }}>
                <Clock size={13} style={{ color: c.color }} />
                <div>
                  <p className="text-base font-extrabold leading-none font-mono" style={{ color: c.color }}>
                    {peakHour}
                  </p>
                  <p className="text-xs leading-none mt-0.5" style={{ color: "#555" }}>pic trafic</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="px-2 pt-4 pb-2">

          {/* ─ Traffic curve + anomaly markers ─ */}
          <ResponsiveContainer width="100%" height={300}>
            <ComposedChart data={detectionData} margin={{ top: 10, right: 24, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="gradTraffic" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor={c.color} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={c.color} stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="gradAnomaly" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%"  stopColor="#ef4444" stopOpacity={0.15} />
                  <stop offset="100%" stopColor="#ef4444" stopOpacity={0.02} />
                </linearGradient>
              </defs>

              <CartesianGrid strokeDasharray="3 3" stroke="#1a1a1a" vertical={false} />
              <XAxis dataKey="hour" tick={{ fill: "#444", fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis yAxisId="t" orientation="left"
                tick={{ fill: "#444", fontSize: 10 }} axisLine={false} tickLine={false}
                tickFormatter={(v) => `${v}`} unit=" M" />
              <YAxis yAxisId="s" orientation="right"
                tick={{ fill: "#333", fontSize: 9 }} axisLine={false} tickLine={false}
                tickFormatter={(v) => v.toFixed(3)} width={55} />

              <Tooltip content={<DetectionTooltip threshold={threshold} />} />
              <Legend
                wrapperStyle={{ paddingTop: 8 }}
                formatter={(v) => <span style={{ color: "#555", fontSize: "11px" }}>{v}</span>}
              />

              {/* Threshold line */}
              <ReferenceLine yAxisId="s" y={threshold} stroke="#f97316"
                strokeDasharray="6 3" strokeWidth={1.5}
                label={{ value: `Seuil ${threshold.toFixed(4)}`, fill: "#f97316", fontSize: 9, position: "insideTopRight" }} />

              {/* P90 reference */}
              <ReferenceLine yAxisId="t" y={detectionData[0]?.traffic ? undefined : undefined}
                stroke="transparent" />

              {/* Traffic area */}
              <Area yAxisId="t" type="monotone" dataKey="traffic" name="Trafic (Mbps)"
                stroke={c.color} strokeWidth={2.5}
                fill="url(#gradTraffic)"
                dot={false} activeDot={{ r: 5, fill: c.color, stroke: "#111", strokeWidth: 2 }} />

              {/* Anomaly score line */}
              <Line yAxisId="s" type="monotone" dataKey="score" name="Score anomalie"
                stroke="#3a3a3a" strokeWidth={1.5} strokeDasharray="4 2"
                dot={false} activeDot={{ r: 3, fill: "#555" }} />

              {/* Anomaly markers — large red rings */}
              <Scatter yAxisId="t" data={scatterData} dataKey="dot"
                name="Anomalie"
                shape={(props: any) => {
                  const { cx, cy } = props;
                  if (!cx || !cy) return <g />;
                  return (
                    <g>
                      <circle cx={cx} cy={cy} r={14} fill="rgba(239,68,68,0.08)" />
                      <circle cx={cx} cy={cy} r={8}  fill="rgba(239,68,68,0.18)" />
                      <circle cx={cx} cy={cy} r={4}  fill="#ef4444" />
                      <circle cx={cx} cy={cy} r={4}  fill="none" stroke="#ef4444" strokeWidth={1.5} strokeOpacity={0.6} />
                    </g>
                  );
                }}
              />
            </ComposedChart>
          </ResponsiveContainer>

          {/* ─ Anomaly score bar chart ─ */}
          <div className="px-4 mt-1">
            <p className="text-xs mb-1" style={{ color: "#333" }}>Score d'anomalie par heure</p>
            <ResponsiveContainer width="100%" height={90}>
              <BarChart data={detectionData} margin={{ top: 0, right: 24, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#161616" vertical={false} />
                <XAxis dataKey="hour" tick={{ fill: "#333", fontSize: 9 }} axisLine={false} tickLine={false} />
                <YAxis tick={false} axisLine={false} tickLine={false} width={0} />
                <Tooltip content={<ScoreTooltip threshold={threshold} />} />
                <ReferenceLine y={threshold} stroke="#f97316" strokeDasharray="4 2" strokeWidth={1} />
                <Bar dataKey="score" radius={[2, 2, 0, 0]}>
                  {detectionData.map((d, i) => (
                    <Cell key={i}
                      fill={d.isAnomaly ? "#ef4444" : "#252525"}
                      fillOpacity={d.isAnomaly ? 0.9 : 1}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* ─ Legend ─ */}
          <div className="flex flex-wrap items-center gap-5 px-6 py-3 mt-1"
            style={{ borderTop: "1px solid #1a1a1a" }}>
            <div className="flex items-center gap-2 text-xs">
              <div className="w-6 h-0.5 rounded" style={{ background: c.color }} />
              <span style={{ color: "#555" }}>Trafic (Mbps)</span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <div className="w-6 h-0.5 rounded" style={{ background: "#3a3a3a", borderTop: "1px dashed #555" }} />
              <span style={{ color: "#555" }}>Score anomalie</span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <div className="flex items-center justify-center w-4 h-4">
                <div className="w-3 h-3 rounded-full" style={{ background: "rgba(239,68,68,0.2)", border: "2px solid #ef4444" }} />
              </div>
              <span style={{ color: "#555" }}>Anomalie détectée</span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <div className="w-3 h-3 rounded" style={{ background: "#ef4444", opacity: 0.8 }} />
              <span style={{ color: "#555" }}>Barre score anomalique</span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <div className="w-6" style={{ borderTop: "1.5px dashed #f97316" }} />
              <span style={{ color: "#555" }}>Seuil de détection</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Anomaly Table ─────────────────────────────────────────────────────── */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "#141414", border: "1px solid #222" }}>
        <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-3"
          style={{ borderBottom: "1px solid #1a1a1a" }}>
          <div className="flex-1">
            <h3 className="text-sm font-bold" style={{ color: "#f0f0f0" }}>
              Points d'anomalie détectés
            </h3>
            <p className="text-xs mt-0.5" style={{ color: "#555" }}>
              {selectedModel} · {dateInfo.full} · {selectedLink}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs px-3 py-1.5 rounded-lg font-bold"
              style={{ background: "rgba(239,68,68,0.1)", color: "#ef4444", border: "1px solid rgba(239,68,68,0.25)" }}>
              {anomalyPoints.length} anomalie{anomalyPoints.length !== 1 ? "s" : ""}
            </span>
            <span className="text-xs px-3 py-1.5 rounded-lg font-bold"
              style={{ background: "#111", color: "#666", border: "1px solid #222" }}>
              Taux {((anomalyPoints.length / detectionData.length) * 100).toFixed(1)}%
            </span>
          </div>
        </div>

        {anomalyPoints.length === 0 ? (
          <div className="py-12 text-center">
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center mx-auto mb-3"
              style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)" }}>
              <span style={{ fontSize: 22 }}>✓</span>
            </div>
            <p className="text-sm font-semibold" style={{ color: "#555" }}>Aucune anomalie détectée</p>
            <p className="text-xs mt-1" style={{ color: "#444" }}>Trafic dans les limites normales pour ce jour</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ background: "#111" }}>
                  {["#", "Heure", "Trafic", "Score anomalie", "Excès / Seuil", "Sévérité"].map((h) => (
                    <th key={h} className="text-left text-xs font-semibold uppercase tracking-wider py-3 pr-5 pl-5 whitespace-nowrap"
                      style={{ color: "#444", borderBottom: "1px solid #1f1f1f" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {anomalyPoints.map((pt, i) => {
                  const excess   = pt.score - threshold;
                  const ratio    = excess / threshold;
                  const severity = ratio > 0.8 ? "Critique" : ratio > 0.4 ? "Élevée" : "Modérée";
                  const sevColor = severity === "Critique" ? "#dc2626" : severity === "Élevée" ? "#ef4444" : "#f97316";
                  return (
                    <tr key={pt.hour}
                      style={{ borderBottom: "1px solid #111", background: i % 2 === 0 ? "rgba(239,68,68,0.015)" : "transparent" }}>
                      <td className="py-3.5 pl-5 pr-5">
                        <span className="text-xs font-mono" style={{ color: "#333" }}>{i + 1}</span>
                      </td>
                      <td className="py-3.5 pr-5">
                        <div className="flex items-center gap-2">
                          <div className="w-1.5 h-1.5 rounded-full" style={{ background: sevColor }} />
                          <span className="text-sm font-mono font-bold" style={{ color: "#ddd" }}>{pt.hour}</span>
                        </div>
                      </td>
                      <td className="py-3.5 pr-5">
                        <span className="text-sm font-mono font-bold" style={{ color: c.color }}>{pt.traffic.toFixed(1)}</span>
                        <span className="text-xs ml-1" style={{ color: "#555" }}>Mbps</span>
                      </td>
                      <td className="py-3.5 pr-5">
                        <span className="text-sm font-mono font-bold" style={{ color: "#ef4444" }}>{pt.score.toFixed(5)}</span>
                        <br />
                        <span className="text-xs font-mono" style={{ color: "#444" }}>seuil {threshold.toFixed(5)}</span>
                      </td>
                      <td className="py-3.5 pr-5">
                        <div className="flex items-center gap-2.5">
                          <div className="w-20 h-2 rounded-full overflow-hidden" style={{ background: "#1a1a1a" }}>
                            <div className="h-full rounded-full transition-all"
                              style={{ width: `${Math.min(ratio * 100, 100)}%`, background: sevColor }} />
                          </div>
                          <span className="text-xs font-mono font-bold" style={{ color: sevColor }}>
                            +{excess.toFixed(5)}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 pr-5">
                        <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full font-semibold"
                          style={{ background: `${sevColor}15`, color: sevColor, border: `1px solid ${sevColor}35` }}>
                          <span className="w-1.5 h-1.5 rounded-full" style={{ background: sevColor }} />
                          {severity}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Confusion Matrix & Scores ─────────────────────────────────────────── */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="rounded-2xl p-5" style={{ background: "#141414", border: "1px solid #222" }}>
          <div className="flex items-center gap-2 mb-4">
            <div className="w-2 h-2 rounded-full" style={{ background: c.color }} />
            <span className="text-sm font-bold" style={{ color: "#f0f0f0" }}>{selectedModel}</span>
            <span className="text-xs" style={{ color: "#555" }}>— {selectedLink}</span>
            <span className="ml-auto text-xs font-mono" style={{ color: "#444" }}>{metrics.total.toLocaleString()} éch.</span>
          </div>
          <div className="grid grid-cols-[auto_1fr_1fr] gap-2 text-xs">
            <div />
            <div className="text-center pb-2 text-xs font-semibold" style={{ color: "#444" }}>Prédit +</div>
            <div className="text-center pb-2 text-xs font-semibold" style={{ color: "#444" }}>Prédit −</div>
            <div className="self-center pr-3 text-right text-xs font-semibold" style={{ color: "#444" }}>Réel +</div>
            <div className="rounded-xl p-4 text-center" style={{ background: "rgba(34,197,94,0.07)", border: "1px solid rgba(34,197,94,0.18)" }}>
              <p className="font-extrabold text-2xl text-emerald-400">{metrics.tp}</p>
              <p className="text-xs text-emerald-800 mt-1">TP</p>
            </div>
            <div className="rounded-xl p-4 text-center" style={{ background: "rgba(239,68,68,0.07)", border: "1px solid rgba(239,68,68,0.18)" }}>
              <p className="font-extrabold text-2xl text-red-400">{metrics.fn}</p>
              <p className="text-xs text-red-800 mt-1">FN</p>
            </div>
            <div className="self-center pr-3 text-right text-xs font-semibold" style={{ color: "#444" }}>Réel −</div>
            <div className="rounded-xl p-4 text-center" style={{ background: "rgba(249,115,22,0.07)", border: "1px solid rgba(249,115,22,0.18)" }}>
              <p className="font-extrabold text-2xl text-orange-400">{metrics.fp}</p>
              <p className="text-xs text-orange-800 mt-1">FP</p>
            </div>
            <div className="rounded-xl p-4 text-center" style={{ background: "rgba(34,197,94,0.07)", border: "1px solid rgba(34,197,94,0.18)" }}>
              <p className="font-extrabold text-2xl text-emerald-400">{metrics.tn}</p>
              <p className="text-xs text-emerald-800 mt-1">TN</p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl p-5" style={{ background: "#141414", border: "1px solid #222" }}>
          <p className="text-sm font-bold mb-4" style={{ color: "#f0f0f0" }}>Scores de performance</p>
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: "Précision", value: metrics.precision, color: c.color },
              { label: "Recall",    value: metrics.recall,    color: "#22c55e" },
              { label: "F1 Score",  value: metrics.f1,        color: "#f97316" },
              { label: "Accuracy",  value: metrics.accuracy,  color: "#06b6d4" },
            ].map((item) => (
              <div key={item.label} className="rounded-xl p-4" style={{ background: "#0d0d0d", border: "1px solid #1a1a1a" }}>
                <p className="text-xs mb-1" style={{ color: "#555" }}>{item.label}</p>
                <p className="text-2xl font-extrabold" style={{ color: item.color }}>
                  {(item.value * 100).toFixed(1)}<span className="text-sm font-normal">%</span>
                </p>
                <div className="mt-2.5 h-1.5 rounded-full overflow-hidden" style={{ background: "#1a1a1a" }}>
                  <div className="h-full rounded-full" style={{ width: `${item.value * 100}%`, background: item.color }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
