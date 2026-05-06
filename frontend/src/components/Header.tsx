import { useEffect, useMemo, useRef, useState } from "react";
import { RefreshCw, Download, Search, Bell, AlertTriangle, TrendingUp, Brain, Sigma, ShieldAlert, Activity, BarChart2, Waves } from "lucide-react";
import { useData, type LSTMForecastPredictionRow } from "../context/DataContext";
import { ALL_LINKS } from "../data/realData";

interface HeaderProps {
  title: string;
  subtitle: string;
}

// ── Model configs (mirroring AnomaliesSection) ────────────────────────────────

const DET_MODELS = [
  { id: "Z-Score",          color: "#22c55e", Icon: Sigma       },
  { id: "Isolation Forest", color: "#06b6d4", Icon: ShieldAlert },
  { id: "Autoencoder",      color: "#FF6600", Icon: Activity    },
  { id: "LSTM Autoencoder", color: "#8b5cf6", Icon: Brain       },
] as const;

const PRED_MODELS = [
  { id: "ARIMA",            color: "#22c55e", Icon: BarChart2   },
  { id: "SARIMA",           color: "#06b6d4", Icon: Waves       },
  { id: "Prophet",          color: "#f97316", Icon: TrendingUp  },
  { id: "LSTM Forecasting", color: "#8b5cf6", Icon: Activity    },
] as const;

type DetId  = typeof DET_MODELS[number]["id"]  | null;
type PredId = typeof PRED_MODELS[number]["id"] | null;

function sameLink(a: string, b: string) {
  const norm = (s: string) => {
    const n = (s.match(/GAB_?\d{4}/g) ?? []).map(x => x.replace(/^GAB_?/, "GAB_"));
    return n.length >= 2 ? `${n[0]}→${n[1]}` : s.trim();
  };
  return norm(a) === norm(b);
}

function classifyPct(v: number, p90: number) {
  if (p90 <= 0) return "Normal";
  const r = v / p90;
  if (r < 1.00) return "Normal";
  if (r < 1.10) return "Attention";
  if (r < 1.25) return "Alerte";
  return "Critique";
}

const CONG_COLOR: Record<string, string> = {
  Normal: "#22c55e", Attention: "#f97316", Alerte: "#ef4444", Critique: "#dc2626",
};

// ── Main component ────────────────────────────────────────────────────────────

export default function Header({ title, subtitle }: HeaderProps) {
  const { anomalies, predictions, forecastSeries, lstmForecastAlerts, lstmForecastPredictions } = useData();

  const [open,         setOpen]         = useState(false);
  const [selDetModel,  setSelDetModel]  = useState<DetId>(null);
  const [selPredModel, setSelPredModel] = useState<PredId>(null);
  const [selLink,      setSelLink]      = useState<string | null>(null);
  const notifRef = useRef<HTMLDivElement | null>(null);

  const bothSelected = selDetModel !== null && selPredModel !== null;

  // ── Critical anomalies ────────────────────────────────────────────────────────
  const criticalAnomalies = useMemo(() => {
    if (!selDetModel) return [];
    return (anomalies as any[]).filter(a => {
      if (a.model !== selDetModel || a.severity !== "Critique") return false;
      if (selLink && !sameLink(a.interface ?? "", selLink)) return false;
      return true;
    });
  }, [anomalies, selDetModel, selLink]);

  // ── Congestion Alerte/Critique ────────────────────────────────────────────────
  const congestionAlerts = useMemo(() => {
    if (!selPredModel) return [];

    if (selPredModel === "Prophet") {
      return predictions.filter(p => {
        if (p.congestion !== "Alerte" && p.congestion !== "Critique") return false;
        if (selLink && !sameLink(p.link ?? "", selLink)) return false;
        return true;
      });
    }
    if (selPredModel === "ARIMA" || selPredModel === "SARIMA") {
      const allModelRows = forecastSeries.filter(r => r.model_name === selPredModel);
      const baseRows = allModelRows.filter(r => !selLink || sameLink(r.link ?? "", selLink));
      return baseRows
        .map(r => {
          // Look up p90 for this specific link+direction (handles multi-link and null p90 rows)
          const p90Val = allModelRows.find(
            x => x.link === r.link && x.direction === r.direction && x.p90 != null
          )?.p90 ?? 0;
          return { ...r, congestion: classifyPct(r.forecast_mbps, p90Val), p90: p90Val };
        })
        .filter(r => r.congestion === "Alerte" || r.congestion === "Critique");
    }
    if (selPredModel === "LSTM Forecasting") {
      return (lstmForecastPredictions as LSTMForecastPredictionRow[])
        .filter(r => !selLink || sameLink(r.link ?? "", selLink))
        .map(r => {
          const a   = lstmForecastAlerts.find(x => sameLink(x.link, r.link) && x.direction === r.direction);
          const thr = a?.threshold_mbps ?? 0;
          return { ...r, congestion: classifyPct(r.predicted_mbps, thr), p90: thr };
        })
        .filter(r => r.congestion === "Alerte" || r.congestion === "Critique");
    }
    return [];
  }, [selPredModel, selLink, predictions, forecastSeries, lstmForecastAlerts, lstmForecastPredictions]);

  const totalBadge = bothSelected ? criticalAnomalies.length + congestionAlerts.length : 0;

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node))
        setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  return (
    <header className="sticky top-0 z-40 px-6 py-4"
      style={{ background: "rgba(18,18,18,0.97)", backdropFilter: "blur(12px)", borderBottom: "1px solid #2a2a2a" }}>
      <div className="flex items-center justify-between">

        {/* Left */}
        <div className="flex items-center gap-4">
          <div className="w-1 h-10 rounded-full" style={{ background: "linear-gradient(180deg,#FF6600,#FF8C00)" }} />
          <div>
            <h1 className="font-bold text-xl leading-tight" style={{ color: "#f5f5f5" }}>{title}</h1>
            <p className="text-xs mt-0.5" style={{ color: "#666" }}>{subtitle}</p>
          </div>
        </div>

        {/* Right */}
        <div className="flex items-center gap-3">

          {/* Search */}
          <div className="relative hidden md:flex items-center">
            <Search size={14} className="absolute left-3" style={{ color: "#555" }} />
            <input
              type="text"
              placeholder="Rechercher..."
              className="text-sm rounded-lg pl-9 pr-4 py-2 w-52 focus:outline-none"
              style={{ background: "#222", border: "1px solid #333", color: "#ccc" }}
            />
          </div>

          {/* Live */}
          <div className="flex items-center gap-2 rounded-lg px-3 py-2"
            style={{ background: "#111", border: "1px solid #333" }}>
            <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
            <span className="text-xs font-medium" style={{ color: "#ccc" }}>Live</span>
          </div>

          {/* Refresh */}
          <button className="p-2 rounded-lg transition-all"
            style={{ background: "#222", border: "1px solid #333", color: "#888" }}
            onMouseEnter={e => (e.currentTarget.style.color = "#FF6600")}
            onMouseLeave={e => (e.currentTarget.style.color = "#888")}>
            <RefreshCw size={15} />
          </button>

          {/* Export */}
          <button className="p-2 rounded-lg transition-all"
            style={{ background: "#222", border: "1px solid #333", color: "#888" }}
            onMouseEnter={e => (e.currentTarget.style.color = "#FF6600")}
            onMouseLeave={e => (e.currentTarget.style.color = "#888")}>
            <Download size={15} />
          </button>

          {/* ── Notifications bell ─────────────────────────────────────────── */}
          <div ref={notifRef} className="relative">
            <button
              type="button"
              onClick={() => setOpen(v => !v)}
              className="relative p-2 rounded-lg transition-all"
              style={{ background: "#222", border: "1px solid #333", color: "#888" }}
              onMouseEnter={e => (e.currentTarget.style.color = "#FF6600")}
              onMouseLeave={e => (e.currentTarget.style.color = "#888")}
            >
              <Bell size={15} />
              {totalBadge > 0 && (
                <span
                  className="absolute -top-1 -right-1 min-w-4 h-4 px-1 text-white rounded-full flex items-center justify-center font-bold animate-pulse"
                  style={{ background: "#dc2626", fontSize: "9px", lineHeight: 1 }}>
                  {totalBadge}
                </span>
              )}
            </button>

            {open && (
              <div
                className="absolute right-0 top-12 rounded-xl shadow-2xl"
                style={{
                  width: 400,
                  background: "#141414",
                  border: "1px solid #2a2a2a",
                  boxShadow: "0 12px 40px rgba(0,0,0,0.55)",
                  zIndex: 100,
                }}
              >
                {/* Header popup */}
                <div className="px-4 py-3" style={{ borderBottom: "1px solid #1f1f1f" }}>
                  <p className="text-xs font-bold uppercase tracking-wide" style={{ color: "#FF8C00" }}>
                    Notifications alertes
                  </p>
                  <p className="text-xs mt-0.5" style={{ color: "#555" }}>
                    Sélectionnez les modèles pour afficher les alertes
                  </p>
                </div>

                <div className="p-3 space-y-3">

                  {/* Detection model selector */}
                  <div>
                    <p className="text-xs font-semibold mb-1.5" style={{ color: "#666" }}>Modèle de détection</p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {DET_MODELS.map(m => {
                        const active = selDetModel === m.id;
                        return (
                          <button key={m.id}
                            onClick={() => setSelDetModel(active ? null : m.id)}
                            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-left transition-all"
                            style={active
                              ? { background: `${m.color}18`, border: `1px solid ${m.color}50`, color: m.color }
                              : { background: "#0d0d0d", border: "1px solid #1e1e1e", color: "#555" }}>
                            <m.Icon size={11} />
                            <span className="text-xs font-semibold">{m.id}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Prediction model selector */}
                  <div>
                    <p className="text-xs font-semibold mb-1.5" style={{ color: "#666" }}>Modèle de prédiction</p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {PRED_MODELS.map(m => {
                        const active = selPredModel === m.id;
                        return (
                          <button key={m.id}
                            onClick={() => setSelPredModel(active ? null : m.id)}
                            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-left transition-all"
                            style={active
                              ? { background: `${m.color}18`, border: `1px solid ${m.color}50`, color: m.color }
                              : { background: "#0d0d0d", border: "1px solid #1e1e1e", color: "#555" }}>
                            <m.Icon size={11} />
                            <span className="text-xs font-semibold">{m.id}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Liaison selector */}
                  <div>
                    <p className="text-xs font-semibold mb-1.5" style={{ color: "#666" }}>Liaison</p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {ALL_LINKS.map(lk => {
                        const active = selLink === lk;
                        return (
                          <button key={lk}
                            onClick={() => setSelLink(active ? null : lk)}
                            className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-left transition-all"
                            style={active
                              ? { background: "#FF660018", border: "1px solid #FF660050", color: "#FF8C00" }
                              : { background: "#0d0d0d", border: "1px solid #1e1e1e", color: "#555" }}>
                            <span className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                              style={{ background: active ? "#FF6600" : "#333" }} />
                            <span className="text-xs font-mono truncate">{lk}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Alert results */}
                  {!bothSelected ? (
                    <div className="rounded-lg px-3 py-4 text-center"
                      style={{ background: "#0d0d0d", border: "1px solid #1a1a1a" }}>
                      <Bell size={20} className="mx-auto mb-2" style={{ color: "#333" }} />
                      <p className="text-xs" style={{ color: "#444" }}>
                        Choisissez un modèle de détection<br />et un modèle de prédiction
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-80 overflow-y-auto">

                      {/* Summary badges */}
                      <div className="flex gap-2">
                        <div className="flex-1 rounded-lg px-3 py-2 text-center"
                          style={{ background: "rgba(220,38,38,0.08)", border: "1px solid rgba(220,38,38,0.25)" }}>
                          <p className="text-base font-bold" style={{ color: "#dc2626" }}>{criticalAnomalies.length}</p>
                          <p className="text-xs" style={{ color: "#555" }}>Anomalies critiques</p>
                        </div>
                        <div className="flex-1 rounded-lg px-3 py-2 text-center"
                          style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.25)" }}>
                          <p className="text-base font-bold" style={{ color: "#ef4444" }}>{congestionAlerts.length}</p>
                          <p className="text-xs" style={{ color: "#555" }}>Congestion alerte/critique</p>
                        </div>
                      </div>

                      {/* Critical anomalies list */}
                      {criticalAnomalies.length > 0 && (
                        <div>
                          <p className="text-xs font-semibold mb-1" style={{ color: "#dc2626" }}>
                            <AlertTriangle size={10} className="inline mr-1" />
                            Anomalies critiques — {selDetModel}
                          </p>
                          <div className="space-y-1">
                            {criticalAnomalies.slice(0, 5).map((a: any, i: number) => {
                              const inMatch  = a.description?.match(/IN ([\d.]+) Mbps/);
                              const outMatch = a.description?.match(/OUT ([\d.]+) Mbps/);
                              const inVal    = inMatch  ? parseFloat(inMatch[1])  : null;
                              const outVal   = outMatch ? parseFloat(outMatch[1]) : null;
                              return (
                                <div key={a.id ?? i} className="rounded-lg px-3 py-2"
                                  style={{ background: "#111", border: "1px solid rgba(220,38,38,0.2)" }}>
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-mono font-bold" style={{ color: "#fca5a5" }}>
                                      {a.interface}
                                    </span>
                                    <span className="text-xs px-1.5 py-0.5 rounded font-bold"
                                      style={{ background: "rgba(220,38,38,0.15)", color: "#dc2626" }}>
                                      Score {Number(a.score).toFixed(3)}
                                    </span>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-x-2 mt-1">
                                    {a.type && (
                                      <span className="text-xs px-1.5 py-0.5 rounded"
                                        style={{ background: "#1a1a1a", color: "#888", border: "1px solid #222" }}>
                                        {a.type}
                                      </span>
                                    )}
                                    {a.device && (
                                      <span className="text-xs" style={{ color: "#555" }}>{a.device}</span>
                                    )}
                                  </div>
                                  {(inVal !== null || outVal !== null) && (
                                    <div className="flex gap-3 mt-1.5 pt-1.5" style={{ borderTop: "1px solid #1a1a1a" }}>
                                      {inVal !== null && (
                                        <span className="text-xs font-mono" style={{ color: "#60a5fa" }}>
                                          ↓ {inVal.toFixed(2)} Mbps
                                        </span>
                                      )}
                                      {outVal !== null && (
                                        <span className="text-xs font-mono" style={{ color: "#34d399" }}>
                                          ↑ {outVal.toFixed(2)} Mbps
                                        </span>
                                      )}
                                    </div>
                                  )}
                                  <p className="text-xs mt-1" style={{ color: "#444" }}>{a.timestamp}</p>
                                </div>
                              );
                            })}
                            {criticalAnomalies.length > 5 && (
                              <p className="text-xs text-center" style={{ color: "#444" }}>
                                + {criticalAnomalies.length - 5} autres anomalies critiques
                              </p>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Congestion alerts list */}
                      {congestionAlerts.length > 0 && (
                        <div>
                          <p className="text-xs font-semibold mb-1" style={{ color: "#ef4444" }}>
                            <TrendingUp size={10} className="inline mr-1" />
                            Congestion — {selPredModel}
                          </p>
                          <div className="space-y-1">
                            {(congestionAlerts as any[]).slice(0, 5).map((r, i) => {
                              const color     = CONG_COLOR[r.congestion] ?? "#ef4444";
                              const link      = r.link ?? r.interface ?? "—";
                              const date      = r.date ?? "";
                              const hour      = r.hour ?? "—";
                              const value     = r.forecast_mbps ?? r.yhat ?? r.predicted_mbps ?? 0;
                              const direction = r.direction as string | undefined;
                              const p90       = r.p90 ?? 0;
                              const pct       = p90 > 0 ? (value / p90 * 100).toFixed(1) : null;
                              const isIn      = direction === "inbound";
                              const isOut     = direction === "outbound";
                              return (
                                <div key={i} className="rounded-lg px-3 py-2"
                                  style={{ background: "#111", border: `1px solid ${color}30` }}>
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-mono font-bold" style={{ color: "#ccc" }}>{link}</span>
                                    <span className="text-xs font-bold px-1.5 py-0.5 rounded"
                                      style={{ background: `${color}20`, color }}>
                                      {r.congestion}
                                    </span>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1.5 pt-1.5"
                                    style={{ borderTop: "1px solid #1a1a1a" }}>
                                    {isIn && (
                                      <span className="text-xs font-mono" style={{ color: "#60a5fa" }}>
                                        ↓ Inbound {Number(value).toFixed(2)} Mbps
                                      </span>
                                    )}
                                    {isOut && (
                                      <span className="text-xs font-mono" style={{ color: "#34d399" }}>
                                        ↑ Outbound {Number(value).toFixed(2)} Mbps
                                      </span>
                                    )}
                                    {!direction && (
                                      <span className="text-xs font-mono" style={{ color: "#aaa" }}>
                                        {Number(value).toFixed(2)} Mbps
                                      </span>
                                    )}
                                    {p90 > 0 && (
                                      <span className="text-xs" style={{ color: "#555" }}>
                                        P90: {p90.toFixed(2)}
                                      </span>
                                    )}
                                    {pct && (
                                      <span className="text-xs font-bold" style={{ color }}>
                                        {pct}%
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-xs mt-1" style={{ color: "#444" }}>
                                    {date}{date && hour ? " · " : ""}{hour}
                                  </p>
                                </div>
                              );
                            })}
                            {congestionAlerts.length > 5 && (
                              <p className="text-xs text-center" style={{ color: "#444" }}>
                                + {congestionAlerts.length - 5} autres congestions
                              </p>
                            )}
                          </div>
                        </div>
                      )}

                      {criticalAnomalies.length === 0 && congestionAlerts.length === 0 && (
                        <div className="rounded-lg px-3 py-4 text-center"
                          style={{ background: "#0d0d0d", border: "1px solid #1a1a1a" }}>
                          <p className="text-xs" style={{ color: "#22c55e" }}>
                            ✓ Aucune alerte critique détectée
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Orange Tunisie badge */}
          <div className="hidden lg:flex items-center gap-2 rounded-lg px-3 py-1.5"
            style={{ background: "#FF660015", border: "1px solid #FF660040" }}>
            <div className="w-2 h-2 rounded-full" style={{ background: "#FF6600" }} />
            <span className="text-xs font-bold" style={{ color: "#FF8C00" }}>Orange Tunisie</span>
          </div>

        </div>
      </div>
    </header>
  );
}
