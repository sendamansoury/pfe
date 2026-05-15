import { useEffect, useMemo, useRef, useState } from "react";
import { Bell, TrendingUp, BarChart2, Waves, Activity, Wifi, WifiOff, AlertTriangle, ShieldAlert } from "lucide-react";
import { useData, type LSTMForecastPredictionRow } from "../context/DataContext";
import { ALL_LINKS } from "../data/realData";

interface HeaderProps {
  title: string;
  subtitle: string;
}

const MODEL_META: Record<string, { color: string; Icon: any }> = {
  "Prophet":          { color: "#f97316", Icon: TrendingUp },
  "ARIMA":            { color: "#22c55e", Icon: BarChart2  },
  "SARIMA":           { color: "#06b6d4", Icon: Waves      },
  "LSTM Forecasting": { color: "#8b5cf6", Icon: Activity   },
};

const CONG_COLOR: Record<string, string> = {
  Alerte: "#ef4444", Critique: "#dc2626",
};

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

export default function Header({ title, subtitle }: HeaderProps) {
  const { predictions, forecastSeries, lstmForecastAlerts, lstmForecastPredictions, trafficHourly, anomalies } = useData();
  const [open, setOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement | null>(null);

  // P90 fallbacks
  const trafficP90 = useMemo(() => {
    const p = (arr: number[]) => arr.length ? [...arr].sort((a, b) => a - b)[Math.floor(arr.length * 0.9)] : 0;
    const map: Record<string, { in: number; out: number }> = {};
    ALL_LINKS.forEach(lk => {
      const rows = trafficHourly.filter(r => sameLink(r.link, lk));
      map[lk] = { in: p(rows.map(r => r.inbound_mbps)), out: p(rows.map(r => r.outbound_mbps)) };
    });
    return map;
  }, [trafficHourly]);

  // All congestion alerts from all prediction models
  const allCongestion = useMemo(() => {
    const alerts: any[] = [];

    // Prophet — last 24 per link/direction (matches AnomaliesSection logic)
    ALL_LINKS.forEach(lk => {
      (["Inbound", "Outbound"] as const).forEach(dir => {
        const rows = predictions
          .filter(p => sameLink(p.link ?? "", lk) && (p.direction === dir || (!p.direction && dir === "Inbound")))
          .sort((a, b) => (a.date ?? "").localeCompare(b.date ?? "") || (a.hour ?? "").localeCompare(b.hour ?? ""));
        rows.slice(-24).forEach(p => {
          if (p.congestion === "Alerte" || p.congestion === "Critique")
            alerts.push({ ...p, predModel: "Prophet", value: p.yhat });
        });
      });
    });

    // ARIMA + SARIMA
    (["ARIMA", "SARIMA"] as const).forEach(modelName => {
      ALL_LINKS.forEach(lk => {
        const rows = forecastSeries.filter(r => r.model_name === modelName && sameLink(r.link, lk));
        if (!rows.length) return;
        const sortedTimes = [...new Set(rows.map(r => `${r.date}_${r.hour}`))].sort();
        const last24 = new Set(sortedTimes.slice(-24));
        const fb   = trafficP90[lk] ?? { in: 0, out: 0 };
        const fbIn = rows.find(r => r.p90 != null && (r.direction === "Inbound" || !r.direction))?.p90 ?? fb.in;
        const fbOut = rows.find(r => r.p90 != null && r.direction === "Outbound")?.p90 ?? fb.out;
        rows.filter(r => last24.has(`${r.date}_${r.hour}`)).forEach(r => {
          const p90Val = r.p90 ?? (r.direction === "Outbound" ? fbOut : fbIn);
          const cong   = classifyPct(r.forecast_mbps, p90Val);
          if (cong === "Alerte" || cong === "Critique") {
            alerts.push({ ...r, congestion: cong, pct_p90: p90Val > 0 ? (r.forecast_mbps / p90Val) * 100 : 0, p90: p90Val, predModel: modelName, value: r.forecast_mbps });
          }
        });
      });
    });

    // LSTM Forecasting
    ALL_LINKS.forEach(lk => {
      const preds = (lstmForecastPredictions as LSTMForecastPredictionRow[]).filter(r => sameLink(r.link, lk));
      if (!preds.length) return;
      const sortedTimes = [...new Set(preds.map(r => `${r.date}_${r.hour}`))].sort();
      const last24 = new Set(sortedTimes.slice(-24));
      const fb   = trafficP90[lk] ?? { in: 0, out: 0 };
      const thrIn  = lstmForecastAlerts.find(r => sameLink(r.link, lk) && r.direction === "Inbound")?.threshold_mbps ?? fb.in;
      const thrOut = lstmForecastAlerts.find(r => sameLink(r.link, lk) && r.direction === "Outbound")?.threshold_mbps ?? fb.out;
      preds.filter(r => last24.has(`${r.date}_${r.hour}`)).forEach(r => {
        const thr  = r.direction === "Inbound" ? thrIn : thrOut;
        const cong = classifyPct(r.predicted_mbps, thr);
        if (cong === "Alerte" || cong === "Critique") {
          alerts.push({ ...r, congestion: cong, pct_p90: thr > 0 ? (r.predicted_mbps / thr) * 100 : 0, p90: thr, predModel: "LSTM Forecasting", value: r.predicted_mbps });
        }
      });
    });

    return alerts.sort((a, b) => {
      if (a.congestion !== b.congestion) return a.congestion === "Critique" ? -1 : 1;
      return (b.pct_p90 ?? 0) - (a.pct_p90 ?? 0);
    });
  }, [predictions, forecastSeries, lstmForecastAlerts, lstmForecastPredictions, trafficP90]);

  // Interface UP / WARNING / DOWN based on availability from trafficHourly
  const interfaceNotifs = useMemo(() =>
    ALL_LINKS.map(lk => {
      const rows = trafficHourly.filter(r => sameLink(r.link, lk));
      const latest = [...rows].sort((a, b) =>
        (b.date + b.hour).localeCompare(a.date + a.hour)
      )[0];
      const avail = latest?.availability ?? 100;
      // 100% → UP | 99–100% → WARNING | <99% → DOWN
      const status: "UP" | "WARNING" | "DOWN" =
        avail >= 100 ? "UP" : avail >= 99 ? "WARNING" : "DOWN";
      return { link: lk, status, availability: avail };
    })
  , [trafficHourly]);

  const CRITICAL_TYPES = new Set([
    "Congestion", "Pic Critique", "Chute Critique", "Anomalie Critique", "Perte Paquets",
  ]);

  const ANOMALY_MODELS = [
    { id: "Z-Score",          color: "#22c55e" },
    { id: "Isolation Forest", color: "#06b6d4" },
    { id: "Autoencoder",      color: "#FF6600" },
    { id: "LSTM Autoencoder", color: "#8b5cf6" },
  ] as const;

  // Anomalies critiques par modèle (depuis données API)
  const anomalyModels = useMemo(() => {
    const rows = anomalies as any[];
    return ANOMALY_MODELS.map(m => {
      const crit = rows.filter(a =>
        a.model === m.id &&
        (a.severity === "critical" || CRITICAL_TYPES.has(a.type))
      );
      return { model: m.id, color: m.color, count: crit.length };
    });
  }, [anomalies]);

  const totalAnomalies = anomalyModels.reduce((s, m) => s + m.count, 0);

  const CONG_MODELS = [
    { id: "ARIMA",            color: "#22c55e" },
    { id: "SARIMA",           color: "#06b6d4" },
    { id: "Prophet",          color: "#f97316" },
    { id: "LSTM Forecasting", color: "#8b5cf6" },
  ] as const;

  const congCritique   = allCongestion.filter(a => a.congestion === "Critique");
  const congAlerte     = allCongestion.filter(a => a.congestion === "Alerte");

  const congByModel = useMemo(() =>
    CONG_MODELS.map(m => ({
      ...m,
      critique: allCongestion.filter(a => a.predModel === m.id && a.congestion === "Critique").length,
      alerte:   allCongestion.filter(a => a.predModel === m.id && a.congestion === "Alerte").length,
    }))
  , [allCongestion]);
  const downCount    = interfaceNotifs.filter(i => i.status === "DOWN").length;
  const warnCount    = interfaceNotifs.filter(i => i.status === "WARNING").length;
  const totalBadge   = downCount + warnCount + congCritique.length + congAlerte.length + totalAnomalies;

  // Live clock
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  const timeStr = now.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const dateStr = now.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  return (
    <header className="sticky top-0 z-[9999] px-6 py-4"
      style={{ background: "rgba(18,18,18,0.97)", backdropFilter: "blur(12px)", borderBottom: "1px solid #2a2a2a" }}>
      <div className="flex items-center justify-between">

        {/* Left */}
        <div className="flex items-center gap-4">
          <div className="w-1 h-10 rounded-full" style={{ background: "linear-gradient(180deg,#FF6600,#FF8C00)" }} />
          <div>
            <h1 className="font-semibold text-sm leading-tight" style={{ color: "#f5f5f5" }}>{title}</h1>
          </div>
        </div>

        {/* Right */}
        <div className="flex items-center gap-3">

          {/* Live */}
          <div className="flex items-center gap-2 rounded-lg px-3 py-1.5"
            style={{ background: "#111", border: "1px solid #1f1f1f" }}>
            <span className="w-2 h-2 rounded-full animate-pulse flex-shrink-0" style={{ background: "#22c55e" }} />
            <span className="text-xs font-bold" style={{ color: "#22c55e" }}>LIVE</span>
          </div>

          {/* Clock */}
          <div className="flex flex-col items-end rounded-lg px-3 py-1.5"
            style={{ background: "#111", border: "1px solid #1f1f1f" }}>
            <span className="text-xs font-mono font-semibold leading-none" style={{ color: "#f0f0f0" }}>{timeStr}</span>
            <span className="text-xs font-mono leading-none mt-0.5" style={{ color: "#444" }}>{dateStr}</span>
          </div>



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
                  style={{ background: downCount > 0 || congCritique.length > 0 ? "#dc2626" : "#ef4444", fontSize: "9px", lineHeight: 1 }}>
                  {totalBadge}
                </span>
              )}
            </button>

            {open && (
              <div className="absolute right-0 top-12 rounded-xl shadow-2xl overflow-hidden"
                style={{ width: 390, background: "#141414", border: "1px solid #2a2a2a", boxShadow: "0 12px 40px rgba(0,0,0,0.6)", zIndex: 9999 }}>

                {/* Header */}
                <div className="px-4 py-2.5 flex items-center justify-between" style={{ borderBottom: "1px solid #1f1f1f", background: "#111" }}>
                  <span className="text-xs font-bold uppercase tracking-widest" style={{ color: "#FF8C00" }}>Notifications</span>
                  <div className="flex gap-1.5 flex-wrap">
                    {downCount > 0    && <span className="text-xs px-2 py-0.5 rounded-full font-bold" style={{ background: "rgba(239,68,68,0.12)", color: "#ef4444" }}>{downCount} DOWN</span>}
                    {warnCount > 0    && <span className="text-xs px-2 py-0.5 rounded-full font-bold" style={{ background: "rgba(245,158,11,0.12)", color: "#f59e0b" }}>{warnCount} WARNING</span>}
                    {congCritique.length > 0 && <span className="text-xs px-2 py-0.5 rounded-full font-bold" style={{ background: "rgba(220,38,38,0.12)", color: "#dc2626" }}>{congCritique.length} Critique</span>}
                    <span className="text-xs px-2 py-0.5 rounded-full font-bold" style={{ background: "#1f1f1f", color: "#555" }}>{totalBadge} total</span>
                  </div>
                </div>

                <div className="overflow-y-auto" style={{ maxHeight: "72vh" }}>

                  {/* ── Section 1 : Interfaces UP/DOWN ── */}
                  <div className="px-3 pt-3 pb-1">
                    <div className="flex items-center gap-1.5 mb-2">
                      <Wifi size={11} style={{ color: "#22c55e" }} />
                      <span className="text-xs font-bold uppercase tracking-widest" style={{ color: "#444" }}>Interfaces réseau</span>
                    </div>
                    <div className="space-y-1">
                      {interfaceNotifs.map(n => {
                        const isUp   = n.status === "UP";
                        const isWarn = n.status === "WARNING";
                        const clr    = isUp ? "#22c55e" : isWarn ? "#f59e0b" : "#ef4444";
                        return (
                          <div key={n.link} className="flex items-center justify-between rounded-lg px-3 py-2"
                            style={{ background: "#111", border: `1px solid ${clr}28` }}>
                            <div className="flex items-center gap-2 min-w-0">
                              {isUp || isWarn
                                ? <Wifi    size={12} style={{ color: clr, flexShrink: 0 }} />
                                : <WifiOff size={12} style={{ color: clr, flexShrink: 0 }} />}
                              <span className="text-xs font-mono truncate" style={{ color: "#bbb" }}>{n.link}</span>
                              <span className="text-xs ml-1 flex-shrink-0" style={{ color: "#444" }}>
                                {n.availability.toFixed(2)}%
                              </span>
                            </div>
                            <span className="text-xs font-bold px-2 py-0.5 rounded-full ml-2 flex-shrink-0"
                              style={{ background: `${clr}18`, color: clr }}>
                              {isUp ? "▲ UP" : isWarn ? "⚠ WARNING" : "▼ DOWN"}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div style={{ height: "1px", background: "#1f1f1f", margin: "10px 0" }} />

                  {/* ── Section 2 : Congestion Critique ── */}
                  <div className="px-3 pb-1">
                    <div className="flex items-center gap-1.5 mb-2">
                      <ShieldAlert size={11} style={{ color: "#dc2626" }} />
                      <span className="text-xs font-bold uppercase tracking-widest" style={{ color: "#444" }}>Congestion Critique</span>
                      {congCritique.length > 0 && (
                        <span className="text-xs px-1.5 py-0.5 rounded-full font-bold ml-auto"
                          style={{ background: "rgba(220,38,38,0.12)", color: "#dc2626" }}>
                          {congCritique.length} total
                        </span>
                      )}
                    </div>
                    <div className="space-y-1">
                      {congByModel.map(m => (
                        <div key={m.id} className="flex items-center justify-between rounded-lg px-3 py-2"
                          style={{ background: "#111", border: `1px solid ${m.color}22` }}>
                          <span className="text-xs font-semibold" style={{ color: m.color }}>{m.id}</span>
                          {m.critique > 0
                            ? <span className="text-xs font-bold px-2 py-0.5 rounded-full"
                                style={{ background: "rgba(220,38,38,0.13)", color: "#dc2626" }}>
                                {m.critique} critique{m.critique > 1 ? "s" : ""}
                              </span>
                            : <span className="text-xs" style={{ color: "#333" }}>—</span>
                          }
                        </div>
                      ))}
                    </div>
                  </div>

                  <div style={{ height: "1px", background: "#1f1f1f", margin: "10px 0" }} />

                  {/* ── Section 3 : Congestion Alerte ── */}
                  <div className="px-3 pb-1">
                    <div className="flex items-center gap-1.5 mb-2">
                      <AlertTriangle size={11} style={{ color: "#ef4444" }} />
                      <span className="text-xs font-bold uppercase tracking-widest" style={{ color: "#444" }}>Congestion Alerte</span>
                      {congAlerte.length > 0 && (
                        <span className="text-xs px-1.5 py-0.5 rounded-full font-bold ml-auto"
                          style={{ background: "rgba(239,68,68,0.1)", color: "#ef4444" }}>
                          {congAlerte.length} total
                        </span>
                      )}
                    </div>
                    <div className="space-y-1">
                      {congByModel.map(m => (
                        <div key={m.id} className="flex items-center justify-between rounded-lg px-3 py-2"
                          style={{ background: "#111", border: `1px solid ${m.color}22` }}>
                          <span className="text-xs font-semibold" style={{ color: m.color }}>{m.id}</span>
                          {m.alerte > 0
                            ? <span className="text-xs font-bold px-2 py-0.5 rounded-full"
                                style={{ background: "rgba(239,68,68,0.1)", color: "#ef4444" }}>
                                {m.alerte} alerte{m.alerte > 1 ? "s" : ""}
                              </span>
                            : <span className="text-xs" style={{ color: "#333" }}>—</span>
                          }
                        </div>
                      ))}
                    </div>
                  </div>

                  <div style={{ height: "1px", background: "#1f1f1f", margin: "10px 0" }} />

                  {/* ── Section 4 : Anomalies critiques ── */}
                  <div className="px-3 pb-3">
                    <div className="flex items-center gap-1.5 mb-2">
                      <AlertTriangle size={11} style={{ color: "#f97316" }} />
                      <span className="text-xs font-bold uppercase tracking-widest" style={{ color: "#444" }}>Anomalies critiques</span>
                      {totalAnomalies > 0 && (
                        <span className="text-xs px-1.5 py-0.5 rounded-full font-bold ml-auto"
                          style={{ background: "rgba(249,115,22,0.12)", color: "#f97316" }}>
                          {totalAnomalies} total
                        </span>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      {totalAnomalies === 0
                        ? <p className="text-xs px-3 py-2 rounded-lg" style={{ color: "#22c55e", background: "#111" }}>✓ Aucune anomalie critique</p>
                        : anomalyModels.map(m => (
                          <div key={m.model} className="flex items-center justify-between rounded-lg px-3 py-2.5"
                            style={{ background: "#111", border: `1px solid ${m.color}22` }}>
                            <span className="text-xs font-semibold" style={{ color: m.color }}>{m.model}</span>
                            {m.count > 0
                              ? <span className="text-xs font-bold px-2 py-0.5 rounded-full"
                                  style={{ background: `${m.color}18`, color: m.color }}>
                                  {m.count} critique{m.count > 1 ? "s" : ""}
                                </span>
                              : <span className="text-xs" style={{ color: "#333" }}>—</span>
                            }
                          </div>
                        ))
                      }
                    </div>
                  </div>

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
