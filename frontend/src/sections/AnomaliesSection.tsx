import { useMemo, useState } from "react";
import {
  AlertTriangle, TrendingUp, BarChart2, Waves, Activity,
  Brain, Sigma, ShieldAlert, ChevronDown, ChevronUp,
} from "lucide-react";
import { ALL_LINKS } from "../data/realData";
import { useData, type LSTMForecastPredictionRow } from "../context/DataContext";

// ── Model configs ─────────────────────────────────────────────────────────────

const DETECTION_MODELS = [
  { id: "Z-Score",          color: "#22c55e", Icon: Sigma,       label: "Z-Score"          },
  { id: "Isolation Forest", color: "#06b6d4", Icon: ShieldAlert, label: "Isolation Forest" },
  { id: "Autoencoder",      color: "#FF6600", Icon: Activity,    label: "Autoencoder"      },
  { id: "LSTM Autoencoder", color: "#8b5cf6", Icon: Brain,       label: "LSTM Autoencoder" },
] as const;

const PREDICTION_MODELS = [
  { id: "ARIMA",            color: "#22c55e", Icon: BarChart2,   label: "ARIMA"            },
  { id: "SARIMA",           color: "#06b6d4", Icon: Waves,       label: "SARIMA"           },
  { id: "Prophet",          color: "#f97316", Icon: TrendingUp,  label: "Prophet"          },
  { id: "LSTM Forecasting", color: "#8b5cf6", Icon: Activity,    label: "LSTM Forecasting" },
] as const;

// ── Helpers ───────────────────────────────────────────────────────────────────

function sameLink(a: string, b: string): boolean {
  const norm = (s: string) => {
    const n = (s.match(/GAB_?\d{4}/g) ?? []).map(x => x.replace(/^GAB_?/, "GAB_"));
    return n.length >= 2 ? `${n[0]}→${n[1]}` : s.trim();
  };
  return norm(a) === norm(b);
}

function classifyPct(v: number, p90: number): string {
  if (p90 <= 0) return "Normal";
  const r = v / p90;
  if (r < 1.00) return "Normal";
  if (r < 1.10) return "Attention";
  if (r < 1.25) return "Alerte";
  return "Critique";
}

const CONG_COLOR: Record<string, string> = {
  Alerte: "#ef4444", Critique: "#dc2626",
};

// ── Short link label ──────────────────────────────────────────────────────────

function shortLink(lk: string): string {
  const m = lk.match(/GAB_?(\d{4}).*GAB_?(\d{4})/);
  return m ? `${m[1]}→${m[2]}` : lk;
}

// ── Expandable prediction detail card ────────────────────────────────────────

function PredDetailCard({ row, color }: { row: any; color: string }) {
  const [open, setOpen] = useState(false);
  const value = row.forecast_mbps ?? row.yhat ?? row.predicted_mbps ?? 0;
  const p90   = row.p90 ?? 0;
  const pct   = row.pct_p90 ?? (p90 > 0 ? (value / p90) * 100 : 0);
  const dir   = row.direction ?? "—";
  const date  = row.date ?? (row.timestamp ? row.timestamp.slice(0, 10) : "—");
  const hour  = row.hour ?? (row.timestamp ? row.timestamp.slice(11, 16) : "—");

  return (
    <div className="rounded-lg overflow-hidden mt-1"
      style={{ background: `${color}07`, border: `1px solid ${color}22` }}>
      <div className="px-3 py-2 flex items-center gap-2 cursor-pointer"
        onClick={() => setOpen(v => !v)}>
        <span className="text-xs px-1.5 py-0.5 rounded font-bold flex-shrink-0"
          style={{ background: `${color}20`, color, border: `1px solid ${color}40` }}>
          {row.congestion}
        </span>
        <span className="text-xs font-mono flex-1 truncate" style={{ color: "#888" }}>
          {date} {hour}
          {dir !== "—" && <span style={{ color: "#555" }}> · {dir === "Inbound" ? "↓" : "↑"} {dir}</span>}
        </span>
        <span className="text-xs font-mono font-bold flex-shrink-0" style={{ color }}>
          {Number(value).toFixed(2)} Mbps
        </span>
        <button style={{ color: "#444", flexShrink: 0 }}>
          {open ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
        </button>
      </div>
      {open && (
        <div className="px-3 pb-3">
          <div className="rounded px-3 py-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs"
            style={{ background: "#0f0f0f", border: "1px solid #1a1a1a" }}>
            <div>
              <span style={{ color: "#555" }}>Trafic prédit</span>
              <p className="font-mono font-bold mt-0.5" style={{ color }}>{Number(value).toFixed(4)} Mbps</p>
            </div>
            <div>
              <span style={{ color: "#555" }}>Seuil P90</span>
              <p className="font-mono font-bold mt-0.5" style={{ color: "#f97316" }}>{Number(p90).toFixed(4)} Mbps</p>
            </div>
            <div>
              <span style={{ color: "#555" }}>% P90</span>
              <p className="font-mono font-bold mt-0.5" style={{ color }}>{pct.toFixed(2)}%</p>
            </div>
            <div>
              <span style={{ color: "#555" }}>Direction</span>
              <p className="font-bold mt-0.5" style={{ color: "#ccc" }}>{dir}</p>
            </div>
            {(row.yhat_lower != null || row.ci_lower != null) && (
              <div className="col-span-2">
                <span style={{ color: "#555" }}>Intervalle de confiance</span>
                <p className="font-mono mt-0.5" style={{ color: "#666" }}>
                  [{Number(row.yhat_lower ?? row.ci_lower ?? 0).toFixed(3)} — {Number(row.yhat_upper ?? row.ci_upper ?? 0).toFixed(3)}]
                </p>
              </div>
            )}
            <div className="col-span-2">
              <span style={{ color: "#555" }}>Action recommandée</span>
              <p className="mt-0.5" style={{ color: "#aaa" }}>
                {row.congestion === "Critique"
                  ? "Redistribuer le trafic immédiatement. Alerter l'équipe NOC."
                  : "Surveiller avant l'heure de pointe."}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Expandable detection detail card ─────────────────────────────────────────

function DetDetailCard({ a }: { a: any }) {
  const [open, setOpen] = useState(false);
  const inMatch  = a.description?.match(/IN ([\d.]+) Mbps/);
  const outMatch = a.description?.match(/OUT ([\d.]+) Mbps/);
  return (
    <div className="rounded-lg overflow-hidden mt-1"
      style={{ background: "rgba(220,38,38,0.06)", border: "1px solid rgba(220,38,38,0.18)" }}>
      <div className="px-3 py-2 flex items-center gap-2 cursor-pointer" onClick={() => setOpen(v => !v)}>
        <span className="text-xs px-1.5 py-0.5 rounded font-bold flex-shrink-0"
          style={{ background: "rgba(220,38,38,0.15)", color: "#dc2626", border: "1px solid rgba(220,38,38,0.3)" }}>
          Critique
        </span>
        <span className="text-xs font-mono flex-1 truncate" style={{ color: "#888" }}>
          {a.timestamp}
        </span>
        <span className="text-xs font-mono font-bold flex-shrink-0" style={{ color: "#ef4444" }}>
          {Number(a.score).toFixed(3)}
        </span>
        <button style={{ color: "#444", flexShrink: 0 }}>
          {open ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
        </button>
      </div>
      {open && (
        <div className="px-3 pb-3">
          <div className="rounded px-3 py-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs"
            style={{ background: "#0f0f0f", border: "1px solid #1a1a1a" }}>
            <div>
              <span style={{ color: "#555" }}>Interface</span>
              <p className="font-mono font-bold mt-0.5" style={{ color: "#ccc" }}>{a.interface}</p>
            </div>
            <div>
              <span style={{ color: "#555" }}>Score anomalie</span>
              <p className="font-mono font-bold mt-0.5" style={{ color: "#ef4444" }}>{Number(a.score).toFixed(6)}</p>
            </div>
            {inMatch && (
              <div>
                <span style={{ color: "#555" }}>Trafic IN</span>
                <p className="font-mono font-bold mt-0.5" style={{ color: "#6366f1" }}>{parseFloat(inMatch[1]).toFixed(4)} Mbps</p>
              </div>
            )}
            {outMatch && (
              <div>
                <span style={{ color: "#555" }}>Trafic OUT</span>
                <p className="font-mono font-bold mt-0.5" style={{ color: "#22c55e" }}>{parseFloat(outMatch[1]).toFixed(4)} Mbps</p>
              </div>
            )}
            {a.device && (
              <div>
                <span style={{ color: "#555" }}>Équipement</span>
                <p className="font-mono font-bold mt-0.5" style={{ color: "#aaa" }}>{a.device}</p>
              </div>
            )}
            {a.type && (
              <div>
                <span style={{ color: "#555" }}>Type</span>
                <p className="font-bold mt-0.5" style={{ color: "#888" }}>{a.type}</p>
              </div>
            )}
            {a.status && (
              <div>
                <span style={{ color: "#555" }}>Statut</span>
                <p className="font-bold mt-0.5" style={{ color: a.status === "active" ? "#ef4444" : "#f97316" }}>{a.status}</p>
              </div>
            )}
            <div className="col-span-2">
              <span style={{ color: "#555" }}>Action requise</span>
              <p className="mt-0.5" style={{ color: "#aaa" }}>Anomalie critique — action immédiate requise.</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export default function AnomaliesSection() {
  const { anomalies, predictions, forecastSeries, lstmForecastAlerts, lstmForecastPredictions, trafficHourly } = useData();

  // expanded state for both columns
  const [expandedDet,  setExpandedDet]  = useState<Record<string, boolean>>({});
  const [expandedPred, setExpandedPred] = useState<Record<string, boolean>>({});
  const toggleDet  = (key: string) => setExpandedDet(p  => ({ ...p, [key]: !p[key] }));
  const togglePred = (key: string) => setExpandedPred(p => ({ ...p, [key]: !p[key] }));

  // ── P90 fallback from traffic history ─────────────────────────────────────
  const trafficP90 = useMemo(() => {
    const p = (arr: number[]) => arr.length ? [...arr].sort((a, b) => a - b)[Math.floor(arr.length * 0.9)] : 0;
    const map: Record<string, { in: number; out: number }> = {};
    ALL_LINKS.forEach(lk => {
      const rows = trafficHourly.filter(r => sameLink(r.link, lk));
      map[lk] = { in: p(rows.map(r => r.inbound_mbps)), out: p(rows.map(r => r.outbound_mbps)) };
    });
    return map;
  }, [trafficHourly]);

  // ── DETECTION: critical anomalies per model × link (count + rows) ────────
  const detectionData = useMemo(() => {
    const result: Record<string, Record<string, { count: number; rows: any[] }>> = {};
    DETECTION_MODELS.forEach(m => {
      result[m.id] = {};
      ALL_LINKS.forEach(lk => {
        const rows = (anomalies as any[]).filter(a =>
          a.model === m.id &&
          a.severity === "Critique" &&
          sameLink(a.interface ?? "", lk)
        ).sort((a: any, b: any) => Number(b.score) - Number(a.score));
        result[m.id][lk] = { count: rows.length, rows };
      });
    });
    return result;
  }, [anomalies]);

  // ── PREDICTION: Alerte/Critique rows per model × link ────────────────────
  const predictionData = useMemo(() => {
    const result: Record<string, Record<string, { alerte: number; critique: number; rows: any[] }>> = {};

    PREDICTION_MODELS.forEach(m => {
      result[m.id] = {};
      ALL_LINKS.forEach(lk => {
        result[m.id][lk] = { alerte: 0, critique: 0, rows: [] };
      });
    });

    // Prophet — last 24 per link/direction (same slice as prediction page)
    ALL_LINKS.forEach(lk => {
      (["Inbound", "Outbound"] as const).forEach(dir => {
        const rows = predictions
          .filter(p => sameLink(p.link ?? "", lk) && (p.direction === dir || (!p.direction && dir === "Inbound")))
          .sort((a, b) => (a.date ?? "").localeCompare(b.date ?? "") || (a.hour ?? "").localeCompare(b.hour ?? ""));
        rows.slice(-24).forEach(p => {
          if (p.congestion !== "Alerte" && p.congestion !== "Critique") return;
          const cell = result["Prophet"][lk];
          if (p.congestion === "Critique") cell.critique++; else cell.alerte++;
          cell.rows.push({ ...p, predModel: "Prophet", direction: dir });
        });
      });
    });

    // ARIMA + SARIMA — last 24 unique forecast timestamps only
    (["ARIMA", "SARIMA"] as const).forEach(modelName => {
      ALL_LINKS.forEach(lk => {
        const rows = forecastSeries.filter(r => r.model_name === modelName && sameLink(r.link, lk));
        if (!rows.length) return;
        const tsKey = (r: any) => `${String(r.date ?? "").trim()}|${String(r.hour ?? "").trim()}`;
        const sortedTimes = [...new Set(rows.map(tsKey))].sort();
        const last24Set = new Set(sortedTimes.slice(-24));
        const fb    = trafficP90[lk] ?? { in: 0, out: 0 };
        const fbIn  = rows.find(r => r.p90 != null && (r.direction === "Inbound" || !r.direction))?.p90 ?? fb.in;
        const fbOut = rows.find(r => r.p90 != null && r.direction === "Outbound")?.p90 ?? fb.out;
        rows.filter(r => last24Set.has(tsKey(r))).forEach(r => {
          const p90Val = r.p90 ?? (r.direction === "Outbound" ? fbOut : fbIn);
          const cong   = classifyPct(r.forecast_mbps, p90Val);
          if (cong !== "Alerte" && cong !== "Critique") return;
          const cell = result[modelName][lk];
          if (cong === "Critique") cell.critique++; else cell.alerte++;
          cell.rows.push({ ...r, congestion: cong, pct_p90: p90Val > 0 ? (r.forecast_mbps / p90Val) * 100 : 0, p90: p90Val, predModel: modelName });
        });
      });
    });

    // LSTM Forecasting — last 24 unique forecast timestamps only
    ALL_LINKS.forEach(lk => {
      const preds = (lstmForecastPredictions as LSTMForecastPredictionRow[]).filter(r => sameLink(r.link, lk));
      if (!preds.length) return;
      const tsKey = (r: any) => `${String(r.date ?? "").trim()}|${String(r.hour ?? "").trim()}`;
      const sortedTimes = [...new Set(preds.map(tsKey))].sort();
      const last24Set = new Set(sortedTimes.slice(-24));
      const fb    = trafficP90[lk] ?? { in: 0, out: 0 };
      const thrIn  = lstmForecastAlerts.find(r => sameLink(r.link, lk) && r.direction === "Inbound")?.threshold_mbps  ?? fb.in;
      const thrOut = lstmForecastAlerts.find(r => sameLink(r.link, lk) && r.direction === "Outbound")?.threshold_mbps ?? fb.out;
      preds.filter(r => last24Set.has(tsKey(r))).forEach(r => {
        const thr  = r.direction === "Inbound" ? thrIn : thrOut;
        const cong = classifyPct(r.predicted_mbps, thr);
        if (cong !== "Alerte" && cong !== "Critique") return;
        const cell = result["LSTM Forecasting"][lk];
        if (cong === "Critique") cell.critique++; else cell.alerte++;
        cell.rows.push({ ...r, congestion: cong, pct_p90: thr > 0 ? (r.predicted_mbps / thr) * 100 : 0, p90: thr, predModel: "LSTM Forecasting" });
      });
    });

    // Sort rows inside each cell: Critique first, then pct_p90 desc
    Object.values(result).forEach(byLink =>
      Object.values(byLink).forEach(cell =>
        cell.rows.sort((a, b) => {
          if (a.congestion !== b.congestion) return a.congestion === "Critique" ? -1 : 1;
          return (b.pct_p90 ?? 0) - (a.pct_p90 ?? 0);
        })
      )
    );

    return result;
  }, [predictions, forecastSeries, lstmForecastAlerts, lstmForecastPredictions, trafficP90]);

  // ── Totals for summary bar ────────────────────────────────────────────────
  const totalDetCritique = useMemo(() =>
    DETECTION_MODELS.reduce((s, m) =>
      s + ALL_LINKS.reduce((ss, lk) => ss + (detectionData[m.id]?.[lk]?.count ?? 0), 0), 0),
    [detectionData]);

  const { totalPredAlerte, totalPredCritique } = useMemo(() => {
    let a = 0, c = 0;
    PREDICTION_MODELS.forEach(m =>
      ALL_LINKS.forEach(lk => {
        a += predictionData[m.id]?.[lk]?.alerte ?? 0;
        c += predictionData[m.id]?.[lk]?.critique ?? 0;
      })
    );
    return { totalPredAlerte: a, totalPredCritique: c };
  }, [predictionData]);

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-5">

      {/* ── Summary bar ──────────────────────────────────────────────────── */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl px-4 py-3 flex items-center gap-3"
          style={{ background: "rgba(220,38,38,0.08)", border: "1px solid rgba(220,38,38,0.22)" }}>
          <AlertTriangle size={18} style={{ color: "#dc2626" }} />
          <div>
            <p className="text-2xl font-extrabold leading-none" style={{ color: "#dc2626" }}>{totalDetCritique}</p>
            <p className="text-xs mt-0.5" style={{ color: "#666" }}>Anomalies critiques</p>
          </div>
        </div>
        <div className="rounded-xl px-4 py-3 flex items-center gap-3"
          style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)" }}>
          <TrendingUp size={18} style={{ color: "#ef4444" }} />
          <div>
            <p className="text-2xl font-extrabold leading-none" style={{ color: "#ef4444" }}>{totalPredAlerte}</p>
            <p className="text-xs mt-0.5" style={{ color: "#666" }}>Congestion Alerte</p>
          </div>
        </div>
        <div className="rounded-xl px-4 py-3 flex items-center gap-3"
          style={{ background: "rgba(220,38,38,0.1)", border: "1px solid rgba(220,38,38,0.28)" }}>
          <TrendingUp size={18} style={{ color: "#dc2626" }} />
          <div>
            <p className="text-2xl font-extrabold leading-none" style={{ color: "#dc2626" }}>{totalPredCritique}</p>
            <p className="text-xs mt-0.5" style={{ color: "#666" }}>Congestion Critique</p>
          </div>
        </div>
      </div>

      {/* ── Two-column layout ─────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">

        {/* ══════════════ LEFT — DÉTECTION ══════════════ */}
        <div className="rounded-2xl overflow-hidden" style={{ background: "#141414", border: "1px solid #222" }}>
          {/* Header */}
          <div className="px-5 py-4" style={{ borderBottom: "1px solid #1a1a1a" }}>
            <div className="flex items-center gap-2">
              <AlertTriangle size={15} style={{ color: "#dc2626" }} />
              <p className="text-sm font-bold" style={{ color: "#f0f0f0" }}>Détection — Anomalies Critiques</p>
            </div>
            <p className="text-xs mt-1" style={{ color: "#444" }}>
              Nombre d'anomalies de sévérité <span style={{ color: "#dc2626" }}>Critique</span> par modèle et par liaison
            </p>
          </div>

          <div className="p-4 space-y-4 max-h-[760px] overflow-y-auto">
            {DETECTION_MODELS.map(m => {
              const byLink = detectionData[m.id] ?? {};
              const total  = ALL_LINKS.reduce((s, lk) => s + (byLink[lk]?.count ?? 0), 0);
              const maxCnt = ALL_LINKS.reduce((mx, lk) => Math.max(mx, byLink[lk]?.count ?? 0), 1);
              return (
                <div key={m.id} className="rounded-xl overflow-hidden"
                  style={{ background: "#0d0d0d", border: `1px solid ${total > 0 ? m.color + "30" : "#1e1e1e"}` }}>

                  {/* Model header */}
                  <div className="px-4 py-2.5 flex items-center justify-between"
                    style={{ borderBottom: `1px solid ${total > 0 ? m.color + "18" : "#111"}` }}>
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-lg flex items-center justify-center"
                        style={{ background: `${m.color}18` }}>
                        <m.Icon size={13} style={{ color: m.color }} />
                      </div>
                      <span className="text-xs font-bold" style={{ color: total > 0 ? m.color : "#555" }}>{m.label}</span>
                    </div>
                    <span className="text-xs font-extrabold px-2 py-0.5 rounded-full"
                      style={{
                        background: total > 0 ? "rgba(220,38,38,0.12)" : "#111",
                        color: total > 0 ? "#dc2626" : "#444",
                        border: `1px solid ${total > 0 ? "rgba(220,38,38,0.25)" : "#1e1e1e"}`,
                      }}>
                      {total} critique{total !== 1 ? "s" : ""}
                    </span>
                  </div>

                  {/* Per-link rows with expand */}
                  <div className="px-2 py-1.5 space-y-1">
                    {ALL_LINKS.map(lk => {
                      const cell     = byLink[lk] ?? { count: 0, rows: [] };
                      const cnt      = cell.count;
                      const key      = `${m.id}||${lk}`;
                      const expanded = expandedDet[key] ?? false;
                      return (
                        <div key={lk}>
                          <div
                            className="flex items-center justify-between px-2 py-1.5 rounded-lg transition-all"
                            style={{ background: cnt > 0 ? `${m.color}08` : "transparent", cursor: cnt > 0 ? "pointer" : "default" }}
                            onClick={() => cnt > 0 && toggleDet(key)}
                          >
                            <span className="text-xs font-mono" style={{ color: cnt > 0 ? "#aaa" : "#444" }}>
                              {shortLink(lk)}
                            </span>
                            {cnt > 0 ? (
                              <div className="flex items-center gap-2">
                                <div className="h-1.5 rounded-full" style={{ width: 50, background: "#1a1a1a" }}>
                                  <div className="h-1.5 rounded-full"
                                    style={{ width: `${Math.min(100, (cnt / maxCnt) * 100)}%`, background: m.color }} />
                                </div>
                                <span className="text-xs font-bold font-mono w-5 text-right" style={{ color: "#dc2626" }}>{cnt}</span>
                                <button style={{ color: "#444" }}>
                                  {expanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs" style={{ color: "#333" }}>—</span>
                            )}
                          </div>

                          {/* Expanded detection details */}
                          {expanded && cnt > 0 && (
                            <div className="ml-2 mr-1 mb-1 space-y-0.5">
                              {cell.rows.map((a: any) => (
                                <DetDetailCard key={a.id ?? a.timestamp} a={a} />
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ══════════════ RIGHT — PRÉDICTION ══════════════ */}
        <div className="rounded-2xl overflow-hidden" style={{ background: "#141414", border: "1px solid #222" }}>
          {/* Header */}
          <div className="px-5 py-4" style={{ borderBottom: "1px solid #1a1a1a" }}>
            <div className="flex items-center gap-2">
              <TrendingUp size={15} style={{ color: "#ef4444" }} />
              <p className="text-sm font-bold" style={{ color: "#f0f0f0" }}>Prédiction — Congestion Alerte / Critique</p>
            </div>
            <p className="text-xs mt-1" style={{ color: "#444" }}>
              Heures en dépassement seuil par modèle et par liaison — cliquer pour voir les détails
            </p>
          </div>

          <div className="p-4 space-y-4 max-h-[760px] overflow-y-auto">
            {PREDICTION_MODELS.map(m => {
              const byLink = predictionData[m.id] ?? {};
              const totalA = ALL_LINKS.reduce((s, lk) => s + (byLink[lk]?.alerte ?? 0), 0);
              const totalC = ALL_LINKS.reduce((s, lk) => s + (byLink[lk]?.critique ?? 0), 0);
              const total  = totalA + totalC;
              return (
                <div key={m.id} className="rounded-xl overflow-hidden"
                  style={{ background: "#0d0d0d", border: `1px solid ${total > 0 ? m.color + "30" : "#1e1e1e"}` }}>

                  {/* Model header */}
                  <div className="px-4 py-2.5 flex items-center justify-between"
                    style={{ borderBottom: `1px solid ${total > 0 ? m.color + "18" : "#111"}` }}>
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-lg flex items-center justify-center"
                        style={{ background: `${m.color}18` }}>
                        <m.Icon size={13} style={{ color: m.color }} />
                      </div>
                      <span className="text-xs font-bold" style={{ color: total > 0 ? m.color : "#555" }}>{m.label}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {totalC > 0 && (
                        <span className="text-xs font-bold px-2 py-0.5 rounded-full"
                          style={{ background: "rgba(220,38,38,0.12)", color: "#dc2626", border: "1px solid rgba(220,38,38,0.25)" }}>
                          {totalC} Critique
                        </span>
                      )}
                      {totalA > 0 && (
                        <span className="text-xs font-bold px-2 py-0.5 rounded-full"
                          style={{ background: "rgba(239,68,68,0.1)", color: "#ef4444", border: "1px solid rgba(239,68,68,0.22)" }}>
                          {totalA} Alerte
                        </span>
                      )}
                      {total === 0 && (
                        <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: "#111", color: "#333", border: "1px solid #1e1e1e" }}>
                          0
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Per-link rows */}
                  <div className="px-2 py-1.5 space-y-1">
                    {ALL_LINKS.map(lk => {
                      const cell    = byLink[lk] ?? { alerte: 0, critique: 0, rows: [] };
                      const hasData = cell.alerte + cell.critique > 0;
                      const key     = `${m.id}||${lk}`;
                      const expanded = expandedPred[key] ?? false;

                      return (
                        <div key={lk}>
                          <div
                            className="flex items-center justify-between px-2 py-1.5 rounded-lg transition-all"
                            style={{
                              background: hasData ? `${m.color}08` : "transparent",
                              cursor: hasData ? "pointer" : "default",
                            }}
                            onClick={() => hasData && togglePred(key)}
                          >
                            <span className="text-xs font-mono" style={{ color: hasData ? "#aaa" : "#444" }}>
                              {shortLink(lk)}
                            </span>

                            {hasData ? (
                              <div className="flex items-center gap-2">
                                {cell.critique > 0 && (
                                  <span className="text-xs font-bold px-1.5 py-0.5 rounded"
                                    style={{ background: "rgba(220,38,38,0.15)", color: "#dc2626" }}>
                                    {cell.critique} Critique
                                  </span>
                                )}
                                {cell.alerte > 0 && (
                                  <span className="text-xs font-bold px-1.5 py-0.5 rounded"
                                    style={{ background: "rgba(239,68,68,0.12)", color: "#ef4444" }}>
                                    {cell.alerte} Alerte
                                  </span>
                                )}
                                <button style={{ color: "#444" }}>
                                  {expanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs" style={{ color: "#333" }}>—</span>
                            )}
                          </div>

                          {/* Expanded detail cards */}
                          {expanded && hasData && (
                            <div className="ml-2 mr-1 mb-1 space-y-0.5">
                              {cell.rows.map((row: any, i: number) => (
                                <PredDetailCard
                                  key={`${row.date ?? ""}-${row.hour ?? ""}-${row.direction ?? ""}-${i}`}
                                  row={row}
                                  color={CONG_COLOR[row.congestion] ?? "#ef4444"}
                                />
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

      </div>
    </div>
  );
}
