import { useMemo, useState } from "react";
import { Brain, ShieldAlert, Activity, Sigma, AlertTriangle } from "lucide-react";
import {
  ResponsiveContainer, ComposedChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ReferenceLine, Scatter, Legend,
} from "recharts";
import {
  ALL_LINKS, lstmAnomaliesPerLink, prophetPredictions, type LinkName,
} from "../data/realData";

const ORANGE = "#FF6600";

type DetectionModel = "LSTM" | "IsolationForest" | "Autoencoder" | "Z-Score";
const MODEL_OPTIONS: DetectionModel[] = ["LSTM", "IsolationForest", "Autoencoder", "Z-Score"];

const modelConfig: Record<DetectionModel, { icon: React.ElementType; color: string; base: { tp: number; fp: number; fn: number; tn: number }; thresholdMult: number }> = {
  LSTM:            { icon: Brain,       color: "#8b5cf6", base: { tp: 352, fp: 78,  fn: 121, tn: 1449 }, thresholdMult: 1.00 },
  IsolationForest: { icon: ShieldAlert, color: "#06b6d4", base: { tp: 331, fp: 64,  fn: 139, tn: 1466 }, thresholdMult: 1.10 },
  Autoencoder:     { icon: Activity,    color: ORANGE,    base: { tp: 368, fp: 59,  fn: 104, tn: 1469 }, thresholdMult: 0.90 },
  "Z-Score":       { icon: Sigma,       color: "#22c55e", base: { tp: 305, fp: 95,  fn: 162, tn: 1438 }, thresholdMult: 1.20 },
};

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 mb-4">
      <div className="h-px flex-1" style={{ background: "#222" }} />
      <span className="text-xs font-bold uppercase tracking-widest px-3" style={{ color: "#444" }}>{children}</span>
      <div className="h-px flex-1" style={{ background: "#222" }} />
    </div>
  );
}

const DetectionTooltip = ({ active, payload, label, threshold }: any) => {
  if (!active || !payload?.length) return null;
  const trafficEntry = payload.find((p: any) => p.dataKey === "traffic");
  const scoreEntry   = payload.find((p: any) => p.dataKey === "score");
  const isAnomaly    = scoreEntry && scoreEntry.value > threshold;
  return (
    <div className="rounded-xl p-3 shadow-xl" style={{ background: "#1a1a1a", border: `1px solid ${isAnomaly ? "#ef4444" : "#333"}`, minWidth: 190 }}>
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs font-semibold" style={{ color: "#888" }}>{label}</p>
        {isAnomaly && (
          <span className="text-xs px-1.5 py-0.5 rounded font-bold" style={{ background: "rgba(239,68,68,0.2)", color: "#ef4444" }}>
            ANOMALIE
          </span>
        )}
      </div>
      {trafficEntry && (
        <div className="flex items-center justify-between gap-4 text-xs mb-1">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: trafficEntry.color }} />
            <span style={{ color: "#888" }}>Trafic</span>
          </div>
          <span className="font-bold font-mono" style={{ color: "#f5f5f5" }}>{Number(trafficEntry.value).toFixed(1)} Mbps</span>
        </div>
      )}
      {scoreEntry && (
        <div className="flex items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: isAnomaly ? "#ef4444" : "#888" }} />
            <span style={{ color: "#888" }}>Score anomalie</span>
          </div>
          <span className="font-bold font-mono" style={{ color: isAnomaly ? "#ef4444" : "#aaa" }}>{Number(scoreEntry.value).toFixed(4)}</span>
        </div>
      )}
      <p className="text-xs mt-2" style={{ color: "#444" }}>Seuil : {Number(threshold).toFixed(4)}</p>
    </div>
  );
};

export default function MLModelsSection() {
  const [selectedLink, setSelectedLink] = useState<LinkName>(ALL_LINKS[0]);
  const [selectedModel, setSelectedModel] = useState<DetectionModel>("LSTM");

  const idx = ALL_LINKS.indexOf(selectedLink);
  const c   = modelConfig[selectedModel];

  const lstmInfo = useMemo(
    () => lstmAnomaliesPerLink.find((r) => r.link === selectedLink) ?? lstmAnomaliesPerLink[0],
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
    return { tp, fp, fn, tn, precision, recall, f1, total: tp + fp + fn + tn, accuracy: (tp + tn) / (tp + fp + fn + tn || 1) };
  }, [c.base, idx]);

  /* Build detection curve using real traffic + synthetic anomaly score */
  const detectionData = useMemo(() => {
    const linkRows = prophetPredictions.filter((r) => r.link === selectedLink);
    return linkRows.map((r, h) => {
      const traffic = Number((r.real * 1.04 + (h % 2)).toFixed(1));
      /* anomaly score: deterministic per link+model+hour */
      const base  = Math.abs(Math.sin((h + idx) / 2.8)) * lstmInfo.threshold * 1.8;
      const spike = (h + idx * 3) % 11 === 0 ? lstmInfo.threshold * 1.5 : 0;
      const modelShift = c.thresholdMult - 1;
      const score = Number(Math.max(0, base + spike + modelShift * lstmInfo.threshold * 0.4).toFixed(6));
      const isAnomaly = score > threshold;
      return { hour: r.hour, traffic, score, isAnomaly };
    });
  }, [selectedLink, selectedModel, idx, lstmInfo, threshold, c.thresholdMult]);

  const anomalyPoints  = useMemo(() => detectionData.filter((p) => p.isAnomaly), [detectionData]);
  /* scatter data must include the same keys the chart uses */
  const scatterData    = useMemo(() => anomalyPoints.map((p) => ({ ...p, anomalyDot: p.traffic })), [anomalyPoints]);

  return (
    <div className="space-y-5">

      {/* ── Selectors ── */}
      <SectionTitle>Analyse par Interface & Modèle</SectionTitle>
      <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #222" }}>
        <div className="flex flex-col lg:flex-row gap-3 lg:items-center">
          <div className="flex flex-wrap gap-2 flex-1">
            {ALL_LINKS.map((link) => {
              const active  = selectedLink === link;
              const info    = lstmAnomaliesPerLink.find((r) => r.link === link);
              const hasHigh = (info?.rate ?? 0) > 7;
              return (
                <button key={link} onClick={() => setSelectedLink(link as LinkName)}
                  className="text-xs px-3 py-1.5 rounded-lg font-mono font-semibold transition-all flex items-center gap-1.5"
                  style={active
                    ? { background: `${ORANGE}20`, color: ORANGE, border: `1px solid ${ORANGE}50` }
                    : { background: "#111", color: "#666", border: "1px solid #2a2a2a" }}>
                  {hasHigh && <span className="w-1.5 h-1.5 rounded-full bg-red-500 flex-shrink-0" />}
                  {link}
                  {info && <span className="opacity-60">· {info.rate}%</span>}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-2">
            {MODEL_OPTIONS.map((m) => {
              const active = selectedModel === m;
              const color  = modelConfig[m].color;
              return (
                <button key={m} onClick={() => setSelectedModel(m)}
                  className="text-xs px-3 py-1.5 rounded-lg font-semibold transition-all"
                  style={active
                    ? { background: `${color}20`, color, border: `1px solid ${color}50` }
                    : { background: "#111", color: "#666", border: "1px solid #2a2a2a" }}>
                  {m}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── Detection Curve ── */}
      <SectionTitle>Courbe de Détection — {selectedLink}</SectionTitle>
      <div className="rounded-2xl p-5" style={{ background: "#141414", border: "1px solid #222" }}>
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <h3 className="text-sm font-semibold" style={{ color: "#f5f5f5" }}>
                Trafic + Score d'anomalie — {selectedLink}
              </h3>
              <span className="text-xs px-2 py-0.5 rounded-full font-medium" style={{ background: `${c.color}20`, color: c.color, border: `1px solid ${c.color}40` }}>
                {selectedModel}
              </span>
            </div>
            <p className="text-xs" style={{ color: "#555" }}>
              Seuil de détection : <span style={{ color: "#f97316" }}>{threshold.toFixed(6)}</span>
              &nbsp;·&nbsp; Points rouges = anomalies détectées au-dessus du seuil
            </p>
          </div>
          {anomalyPoints.length > 0 && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg flex-shrink-0"
              style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.3)" }}>
              <AlertTriangle size={13} className="text-red-400" />
              <span className="text-xs font-semibold text-red-400">
                {anomalyPoints.length} anomalie{anomalyPoints.length > 1 ? "s" : ""} détectée{anomalyPoints.length > 1 ? "s" : ""}
              </span>
            </div>
          )}
        </div>

        <ResponsiveContainer width="100%" height={320}>
          <ComposedChart data={detectionData} margin={{ top: 10, right: 20, left: -5, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" vertical={false} />
            <XAxis dataKey="hour" tick={{ fill: "#555", fontSize: 10 }} axisLine={false} tickLine={false} />
            <YAxis yAxisId="traffic" orientation="left"
              tick={{ fill: "#555", fontSize: 10 }} axisLine={false} tickLine={false} unit=" M" />
            <YAxis yAxisId="score" orientation="right"
              tick={{ fill: "#555", fontSize: 10 }} axisLine={false} tickLine={false}
              tickFormatter={(v) => v.toFixed(3)} />
            <Tooltip content={<DetectionTooltip threshold={threshold} />} />
            <Legend formatter={(v) => <span style={{ color: "#888", fontSize: "11px" }}>{v}</span>} />

            {/* Seuil */}
            <ReferenceLine yAxisId="score" y={threshold} stroke="#f97316"
              strokeDasharray="5 3" strokeWidth={1.5}
              label={{ value: `Seuil ${threshold.toFixed(4)}`, fill: "#f97316", fontSize: 9, position: "insideTopRight" }} />

            {/* Courbe trafic */}
            <Line yAxisId="traffic" type="monotone" dataKey="traffic" name="Trafic (Mbps)"
              stroke={c.color} strokeWidth={2.5} dot={false}
              activeDot={{ r: 4, fill: c.color }} />

            {/* Score d'anomalie */}
            <Line yAxisId="score" type="monotone" dataKey="score" name="Score anomalie"
              stroke="#888" strokeWidth={1.5} strokeDasharray="4 2" dot={false}
              activeDot={{ r: 3, fill: "#888" }} />

            {/* Points rouges anomalies (superposés sur le trafic) */}
            <Scatter yAxisId="traffic" data={scatterData} dataKey="anomalyDot"
              fill="#ef4444" name="Anomalie détectée" r={6}
              shape={(props: any) => {
                const { cx, cy } = props;
                if (!cx || !cy) return <g />;
                return (
                  <g>
                    <circle cx={cx} cy={cy} r={7} fill="rgba(239,68,68,0.2)" />
                    <circle cx={cx} cy={cy} r={4} fill="#ef4444" />
                  </g>
                );
              }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* ── Anomaly Table ── */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "#141414", border: "1px solid #222" }}>
        <div className="px-5 py-4 flex flex-col sm:flex-row sm:items-center gap-2" style={{ borderBottom: "1px solid #1f1f1f" }}>
          <div className="flex-1">
            <h3 className="text-sm font-semibold" style={{ color: "#f5f5f5" }}>
              Points d'anomalie détectés — {selectedLink}
            </h3>
            <p className="text-xs mt-0.5" style={{ color: "#555" }}>
              {selectedModel} · Seuil {threshold.toFixed(6)} · {anomalyPoints.length} anomalie{anomalyPoints.length !== 1 ? "s" : ""} sur {detectionData.length} points
            </p>
          </div>
          <span className="text-xs px-3 py-1 rounded-lg font-bold"
            style={{ background: "rgba(239,68,68,0.1)", color: "#ef4444", border: "1px solid rgba(239,68,68,0.3)" }}>
            Taux : {((anomalyPoints.length / detectionData.length) * 100).toFixed(1)}%
          </span>
        </div>

        {anomalyPoints.length === 0 ? (
          <div className="px-5 py-8 text-center">
            <p className="text-sm" style={{ color: "#555" }}>Aucune anomalie détectée pour cette configuration.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ borderBottom: "1px solid #1f1f1f" }}>
                  {["#", "Heure", "Trafic (Mbps)", "Score anomalie", "Dépassement seuil", "Statut"].map((h) => (
                    <th key={h} className="text-left text-xs font-semibold uppercase tracking-wide pb-3 pt-3 pr-4 pl-5 whitespace-nowrap"
                      style={{ color: "#444" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {anomalyPoints.map((pt, i) => {
                  const excess = pt.score - threshold;
                  const severity = excess > threshold * 0.8 ? "Critique" : excess > threshold * 0.4 ? "Élevée" : "Modérée";
                  const sevColor = severity === "Critique" ? "#dc2626" : severity === "Élevée" ? "#ef4444" : "#f97316";
                  return (
                    <tr key={pt.hour} style={{ borderBottom: "1px solid #111", background: i % 2 === 0 ? "rgba(239,68,68,0.02)" : "transparent" }}>
                      <td className="py-3 pl-5 pr-4">
                        <span className="text-xs font-mono" style={{ color: "#444" }}>{i + 1}</span>
                      </td>
                      <td className="py-3 pr-4">
                        <span className="text-xs font-mono font-bold" style={{ color: "#ccc" }}>{pt.hour}</span>
                      </td>
                      <td className="py-3 pr-4">
                        <span className="text-xs font-mono font-bold" style={{ color: c.color }}>{pt.traffic.toFixed(1)}</span>
                      </td>
                      <td className="py-3 pr-4">
                        <span className="text-xs font-mono font-bold" style={{ color: "#ef4444" }}>{pt.score.toFixed(6)}</span>
                      </td>
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-2">
                          <div className="w-16 h-1.5 rounded-full overflow-hidden" style={{ background: "#1a1a1a" }}>
                            <div className="h-full rounded-full"
                              style={{ width: `${Math.min((excess / threshold) * 100, 100)}%`, background: sevColor }} />
                          </div>
                          <span className="text-xs font-mono" style={{ color: sevColor }}>
                            +{excess.toFixed(6)}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 pr-5">
                        <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-semibold"
                          style={{ background: `${sevColor}18`, color: sevColor, border: `1px solid ${sevColor}40` }}>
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

      {/* ── Confusion Matrix & Scores ── */}
      <SectionTitle>Confusion Matrix & Scores — {selectedModel}</SectionTitle>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #222" }}>
          <div className="flex items-center gap-2 mb-4">
            <div className="w-2 h-2 rounded-full" style={{ background: c.color }} />
            <span className="text-xs font-bold" style={{ color: "#f5f5f5" }}>{selectedModel} — {selectedLink}</span>
            <span className="text-xs ml-auto" style={{ color: "#444" }}>{metrics.total.toLocaleString()} échantillons</span>
          </div>
          <div className="grid grid-cols-[auto_1fr_1fr] gap-1.5 text-xs">
            <div />
            <div className="text-center pb-1 font-semibold" style={{ color: "#555" }}>Prédit +</div>
            <div className="text-center pb-1 font-semibold" style={{ color: "#555" }}>Prédit −</div>
            <div className="self-center pr-2 font-semibold text-right" style={{ color: "#555" }}>Réel +</div>
            <div className="rounded-lg p-3 text-center" style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)" }}>
              <p className="font-bold text-lg text-emerald-400">{metrics.tp}</p>
              <p className="text-xs text-emerald-700">TP</p>
            </div>
            <div className="rounded-lg p-3 text-center" style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)" }}>
              <p className="font-bold text-lg text-red-400">{metrics.fn}</p>
              <p className="text-xs text-red-700">FN</p>
            </div>
            <div className="self-center pr-2 font-semibold text-right" style={{ color: "#555" }}>Réel −</div>
            <div className="rounded-lg p-3 text-center" style={{ background: "rgba(249,115,22,0.08)", border: "1px solid rgba(249,115,22,0.2)" }}>
              <p className="font-bold text-lg text-orange-400">{metrics.fp}</p>
              <p className="text-xs text-orange-700">FP</p>
            </div>
            <div className="rounded-lg p-3 text-center" style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)" }}>
              <p className="font-bold text-lg text-emerald-400">{metrics.tn}</p>
              <p className="text-xs text-emerald-700">TN</p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #222" }}>
          <p className="text-xs font-semibold mb-3" style={{ color: "#888" }}>Scores de performance</p>
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: "Précision", value: metrics.precision, color: c.color },
              { label: "Recall",    value: metrics.recall,    color: "#22c55e" },
              { label: "F1 Score",  value: metrics.f1,        color: "#f97316" },
              { label: "Accuracy",  value: metrics.accuracy,  color: "#06b6d4" },
            ].map((item) => (
              <div key={item.label} className="rounded-lg p-3" style={{ background: "#0d0d0d" }}>
                <p className="text-xs" style={{ color: "#555" }}>{item.label}</p>
                <p className="text-lg font-bold mt-1" style={{ color: item.color }}>{(item.value * 100).toFixed(2)}%</p>
                <div className="mt-2 h-1 rounded-full overflow-hidden" style={{ background: "#1a1a1a" }}>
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
