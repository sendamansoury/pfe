import { useMemo } from "react";
import { AlertTriangle, TrendingUp, CheckCircle, Activity } from "lucide-react";
import { useData } from "../context/DataContext";

const ORANGE = "#FF6600";

const STATUT_CFG: Record<string, { color: string; bg: string; border: string; label: string }> = {
  Critique:  { color: "#dc2626", bg: "rgba(220,38,38,0.1)",  border: "rgba(220,38,38,0.25)",  label: "Critique"  },
  Alerte:    { color: "#ef4444", bg: "rgba(239,68,68,0.1)",  border: "rgba(239,68,68,0.22)",  label: "Alerte"    },
  Attention: { color: "#f97316", bg: "rgba(249,115,22,0.1)", border: "rgba(249,115,22,0.22)", label: "Attention" },
  Légère:    { color: "#eab308", bg: "rgba(234,179,8,0.1)",  border: "rgba(234,179,8,0.22)",  label: "Légère"    },
  Normal:    { color: "#22c55e", bg: "rgba(34,197,94,0.1)",  border: "rgba(34,197,94,0.22)",  label: "Normal"    },
};

function StatusBadge({ statut }: { statut: string }) {
  const cfg = STATUT_CFG[statut] ?? STATUT_CFG["Normal"];
  return (
    <span className="text-xs font-bold px-2 py-0.5 rounded-full"
      style={{ background: cfg.bg, border: `1px solid ${cfg.border}`, color: cfg.color }}>
      {cfg.label}
    </span>
  );
}

function AlertBadge({ alert }: { alert: string }) {
  const isCrit = alert.toLowerCase().includes("critique") || alert.toLowerCase().includes("critical");
  const isAlert = alert.toLowerCase().includes("alerte") || alert.toLowerCase().includes("alert");
  const color = isCrit ? "#dc2626" : isAlert ? "#ef4444" : "#22c55e";
  const bg    = isCrit ? "rgba(220,38,38,0.1)" : isAlert ? "rgba(239,68,68,0.1)" : "rgba(34,197,94,0.1)";
  const border = isCrit ? "rgba(220,38,38,0.25)" : isAlert ? "rgba(239,68,68,0.22)" : "rgba(34,197,94,0.22)";
  return (
    <span className="text-xs font-bold px-2 py-0.5 rounded-full"
      style={{ background: bg, border: `1px solid ${border}`, color }}>
      {alert}
    </span>
  );
}

function shortLink(lk: string): string {
  const m = lk.match(/GAB_?(\d{4}).*GAB_?(\d{4})/);
  return m ? `${m[1]}→${m[2]}` : lk;
}

export default function MonitorDashboardSection() {
  const { prophetAlerts, lstmForecastAlerts } = useData();

  const stats = useMemo(() => {
    const critique  = prophetAlerts.filter((r: any) => r.statut === "Critique").length;
    const alerte    = prophetAlerts.filter((r: any) => r.statut === "Alerte").length;
    const lstmAlerts = lstmForecastAlerts.filter((r: any) =>
      r.alert?.toLowerCase().includes("alerte") || r.alert?.toLowerCase().includes("critique")
    ).length;
    return { critique, alerte, lstmAlerts, total: prophetAlerts.length };
  }, [prophetAlerts, lstmForecastAlerts]);

  return (
    <div className="space-y-5">

      {/* ── Summary cards ─────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="rounded-xl px-4 py-3 flex items-center gap-3"
          style={{ background: "rgba(220,38,38,0.08)", border: "1px solid rgba(220,38,38,0.22)" }}>
          <AlertTriangle size={18} style={{ color: "#dc2626" }} />
          <div>
            <p className="text-2xl font-extrabold leading-none" style={{ color: "#dc2626" }}>{stats.critique}</p>
            <p className="text-xs mt-0.5" style={{ color: "#666" }}>Liaisons Critiques</p>
          </div>
        </div>
        <div className="rounded-xl px-4 py-3 flex items-center gap-3"
          style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)" }}>
          <TrendingUp size={18} style={{ color: "#ef4444" }} />
          <div>
            <p className="text-2xl font-extrabold leading-none" style={{ color: "#ef4444" }}>{stats.alerte}</p>
            <p className="text-xs mt-0.5" style={{ color: "#666" }}>Liaisons en Alerte</p>
          </div>
        </div>
        <div className="rounded-xl px-4 py-3 flex items-center gap-3"
          style={{ background: "rgba(255,102,0,0.08)", border: "1px solid rgba(255,102,0,0.2)" }}>
          <Activity size={18} style={{ color: ORANGE }} />
          <div>
            <p className="text-2xl font-extrabold leading-none" style={{ color: ORANGE }}>{stats.lstmAlerts}</p>
            <p className="text-xs mt-0.5" style={{ color: "#666" }}>Alertes LSTM</p>
          </div>
        </div>
        <div className="rounded-xl px-4 py-3 flex items-center gap-3"
          style={{ background: "rgba(34,197,94,0.06)", border: "1px solid rgba(34,197,94,0.18)" }}>
          <CheckCircle size={18} style={{ color: "#22c55e" }} />
          <div>
            <p className="text-2xl font-extrabold leading-none" style={{ color: "#22c55e" }}>{stats.total}</p>
            <p className="text-xs mt-0.5" style={{ color: "#666" }}>Liaisons surveillées</p>
          </div>
        </div>
      </div>

      {/* ── Two-column layout ─────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">

        {/* ── Prophet alerts table ─────────────────────────────────────────── */}
        <div className="rounded-2xl overflow-hidden" style={{ background: "#141414", border: "1px solid #222" }}>
          <div className="px-5 py-4" style={{ borderBottom: "1px solid #1a1a1a" }}>
            <div className="flex items-center gap-2">
              <TrendingUp size={15} style={{ color: "#f97316" }} />
              <p className="text-sm font-bold" style={{ color: "#f0f0f0" }}>Prévisions Prophet — État congestion</p>
            </div>
            <p className="text-xs mt-1" style={{ color: "#444" }}>
              Statut de congestion par liaison sur les dernières 24h
            </p>
          </div>

          <div className="overflow-x-auto">
            {prophetAlerts.length === 0 ? (
              <p className="px-5 py-6 text-xs text-center" style={{ color: "#444" }}>Aucune donnée disponible.</p>
            ) : (
              <table className="w-full">
                <thead>
                  <tr style={{ borderBottom: "1px solid #1f1f1f" }}>
                    {["Liaison", "Statut", "Critique", "Alerte", "Normal", "Max %", "Heure Max"].map(h => (
                      <th key={h} className="text-left px-4 py-2.5 text-xs font-semibold uppercase tracking-wide"
                        style={{ color: "#444" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(prophetAlerts as any[])
                    .slice()
                    .sort((a, b) => {
                      const order: Record<string, number> = { Critique: 0, Alerte: 1, Attention: 2, Légère: 3, Normal: 4 };
                      return (order[a.statut] ?? 5) - (order[b.statut] ?? 5);
                    })
                    .map((row: any, i: number) => (
                      <tr key={i}
                        style={{ borderBottom: "1px solid #111" }}
                        onMouseEnter={e => (e.currentTarget.style.background = "#181818")}
                        onMouseLeave={e => (e.currentTarget.style.background = "transparent")}>
                        <td className="px-4 py-2.5">
                          <span className="text-xs font-mono font-semibold" style={{ color: "#ccc" }}>
                            {shortLink(row.liaison ?? "")}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <StatusBadge statut={row.statut ?? "Normal"} />
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="text-xs font-bold" style={{ color: row.h_critique > 0 ? "#dc2626" : "#444" }}>
                            {row.h_critique ?? 0}h
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="text-xs font-bold" style={{ color: row.h_alerte > 0 ? "#ef4444" : "#444" }}>
                            {row.h_alerte ?? 0}h
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="text-xs" style={{ color: "#555" }}>{row.h_normal ?? 0}h</span>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="text-xs font-mono font-bold"
                            style={{ color: (row.max_pct ?? 0) >= 100 ? "#ef4444" : "#888" }}>
                            {Number(row.max_pct ?? 0).toFixed(1)}%
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="text-xs font-mono" style={{ color: "#555" }}>
                            {row.heure_max ?? "—"}
                          </span>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* ── LSTM Forecast alerts table ────────────────────────────────────── */}
        <div className="rounded-2xl overflow-hidden" style={{ background: "#141414", border: "1px solid #222" }}>
          <div className="px-5 py-4" style={{ borderBottom: "1px solid #1a1a1a" }}>
            <div className="flex items-center gap-2">
              <Activity size={15} style={{ color: ORANGE }} />
              <p className="text-sm font-bold" style={{ color: "#f0f0f0" }}>LSTM Forecasting — Alertes congestion</p>
            </div>
            <p className="text-xs mt-1" style={{ color: "#444" }}>
              Liaisons avec heures de congestion prévues par le modèle LSTM
            </p>
          </div>

          <div className="overflow-x-auto">
            {lstmForecastAlerts.length === 0 ? (
              <p className="px-5 py-6 text-xs text-center" style={{ color: "#444" }}>Aucune alerte détectée.</p>
            ) : (
              <table className="w-full">
                <thead>
                  <tr style={{ borderBottom: "1px solid #1f1f1f" }}>
                    {["Liaison", "Direction", "Alerte", "Heures", "% Seuil", "Seuil Mbps"].map(h => (
                      <th key={h} className="text-left px-4 py-2.5 text-xs font-semibold uppercase tracking-wide"
                        style={{ color: "#444" }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(lstmForecastAlerts as any[])
                    .slice()
                    .sort((a, b) => (b.n_hours_congested ?? 0) - (a.n_hours_congested ?? 0))
                    .map((row: any, i: number) => (
                      <tr key={i}
                        style={{ borderBottom: "1px solid #111" }}
                        onMouseEnter={e => (e.currentTarget.style.background = "#181818")}
                        onMouseLeave={e => (e.currentTarget.style.background = "transparent")}>
                        <td className="px-4 py-2.5">
                          <span className="text-xs font-mono font-semibold" style={{ color: "#ccc" }}>
                            {shortLink(row.link ?? "")}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="text-xs px-1.5 py-0.5 rounded font-semibold"
                            style={{
                              background: row.direction === "Inbound" ? "rgba(99,102,241,0.1)" : "rgba(34,197,94,0.1)",
                              color: row.direction === "Inbound" ? "#6366f1" : "#22c55e",
                              border: `1px solid ${row.direction === "Inbound" ? "rgba(99,102,241,0.2)" : "rgba(34,197,94,0.2)"}`,
                            }}>
                            {row.direction === "Inbound" ? "↓ IN" : "↑ OUT"}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <AlertBadge alert={row.alert ?? "Normal"} />
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="text-xs font-bold font-mono"
                            style={{ color: (row.n_hours_congested ?? 0) > 0 ? "#ef4444" : "#555" }}>
                            {row.n_hours_congested ?? 0}h
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="text-xs font-mono font-bold"
                            style={{ color: (row.pct ?? 0) >= 100 ? "#ef4444" : "#888" }}>
                            {Number(row.pct ?? 0).toFixed(1)}%
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="text-xs font-mono" style={{ color: "#666" }}>
                            {Number(row.threshold_mbps ?? 0).toFixed(2)} Mbps
                          </span>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
