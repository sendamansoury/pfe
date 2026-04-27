import { Activity, AlertTriangle, Database, Network, TrendingUp, Cpu } from "lucide-react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import {
  prophetAlertReport, lstmAnomaliesPerLink, autoencoderResults,
  lstmForecastingInfo, LINK_STATUS,
} from "../data/realData";

const ORANGE = "#FF6600";

const totalAEAno = autoencoderResults.reduce((s, r) => s + r.anomalies, 0);
const totalPts   = autoencoderResults.reduce((s, r) => s + r.total, 0);
const alerteN    = prophetAlertReport.filter(r => r.statut === "ALERTE").length;
const attentionN = prophetAlertReport.filter(r => r.statut === "ATTENTION").length;

const statusDist = [
  { name: "ALERTE",    value: alerteN,    color: "#ef4444" },
  { name: "ATTENTION", value: attentionN, color: "#f97316" },
  { name: "NORMAL",    value: prophetAlertReport.length - alerteN - attentionN, color: "#22c55e" },
];

export default function OverviewSection() {
  return (
    <div className="space-y-4">

      {/* Banner */}
      <div className="rounded-2xl px-5 py-3 flex items-center gap-4"
        style={{ background: "linear-gradient(135deg,rgba(255,102,0,0.10),rgba(255,140,0,0.04))", border: "1px solid rgba(255,102,0,0.2)" }}>
        <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ background: "linear-gradient(135deg,#FF6600,#FF8C00)", boxShadow: "0 4px 12px rgba(255,102,0,0.35)" }}>
          <span className="text-white font-black text-xs">OT</span>
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-sm" style={{ color: "#FF8C00" }}>Orange Tunisie — Network Operations Center</p>
          <p className="text-xs mt-0.5" style={{ color: "#555" }}>
            Réseau Backhaul/Backbone · 3 nœuds · 6 liaisons GAB · Période {lstmForecastingInfo.period}
          </p>
        </div>
        <div className="hidden md:flex items-center gap-2 flex-shrink-0">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-xs font-semibold text-emerald-400">Surveillance active</span>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
        {[
          { label: "Nœuds réseau",       value: "3",                    sub: "GAB_0012 · 0016 · 0027", icon: Network,      color: ORANGE },
          { label: "Liaisons actives",    value: "6",                    sub: "Bidirectionnelles",       icon: Activity,     color: "#6366f1" },
          { label: "Points collectés",    value: totalPts.toLocaleString(), sub: "Mesures 5min (12 jours)", icon: Database,  color: "#06b6d4" },
          { label: "Anomalies Autoenc.",  value: String(totalAEAno),     sub: `${(totalAEAno/totalPts*100).toFixed(2)}% du total`, icon: AlertTriangle, color: "#ef4444" },
          { label: "Liaisons ALERTE",     value: String(alerteN),        sub: "Congestion Prophet",       icon: TrendingUp,   color: "#ef4444" },
          { label: "Paramètres LSTM",     value: "54 768",               sub: "Seq2Seq · Horizon 24h",    icon: Cpu,         color: "#8b5cf6" },
        ].map(({ label, value, sub, icon: Icon, color }) => (
          <div key={label} className="rounded-xl p-3" style={{ background: "#141414", border: "1px solid #1f1f1f" }}>
            <div className="flex items-center gap-2 mb-2">
              <Icon size={13} style={{ color }} />
              <p className="text-xs" style={{ color: "#444" }}>{label}</p>
            </div>
            <p className="font-bold text-xl leading-none" style={{ color }}>{value}</p>
            <p className="text-xs mt-1 truncate" style={{ color: "#333" }}>{sub}</p>
          </div>
        ))}
      </div>

      {/* Middle: alert status + per-link table */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

        {/* Pie statut Prophet */}
        <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #1f1f1f" }}>
          <p className="text-xs font-semibold mb-1" style={{ color: "#888" }}>Statut Congestion — Prophet</p>
          <p className="text-xs mb-3" style={{ color: "#444" }}>6 liaisons · prévisions 24h</p>
          <ResponsiveContainer width="100%" height={130}>
            <PieChart>
              <Pie data={statusDist} cx="50%" cy="50%" innerRadius={40} outerRadius={60}
                paddingAngle={4} dataKey="value">
                {statusDist.map((e, i) => <Cell key={i} fill={e.color} stroke="transparent" />)}
              </Pie>
              <Tooltip contentStyle={{ background: "#111", border: "1px solid #2a2a2a", borderRadius: "8px", color: "#f5f5f5", fontSize: "11px" }} />
            </PieChart>
          </ResponsiveContainer>
          <div className="flex justify-around mt-1">
            {statusDist.map(s => (
              <div key={s.name} className="text-center">
                <p className="font-bold text-lg" style={{ color: s.color }}>{s.value}</p>
                <p className="text-xs" style={{ color: "#444" }}>{s.name}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Per-link status table */}
        <div className="lg:col-span-2 rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #1f1f1f" }}>
          <p className="text-xs font-semibold mb-3" style={{ color: "#888" }}>État des liaisons — Vue consolidée</p>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ borderBottom: "1px solid #1f1f1f" }}>
                  {["Liaison", "Statut Prophet", "Max P90", "Heure pic", "AE Anomalies", "Taux AE"].map(h => (
                    <th key={h} className="text-left pb-2 pr-4 text-xs font-semibold uppercase tracking-wide"
                      style={{ color: "#444" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {prophetAlertReport.map((r) => {
                  const ae = autoencoderResults.find(a => a.link === r.liaison);
                  const st = LINK_STATUS[r.liaison];
                  return (
                    <tr key={r.liaison} style={{ borderBottom: "1px solid #111" }}>
                      <td className="py-2 pr-4">
                        <span className="text-xs font-mono font-bold" style={{ color: "#ccc" }}>{r.liaison}</span>
                      </td>
                      <td className="py-2 pr-4">
                        <span className="text-xs font-bold px-2 py-0.5 rounded"
                          style={{ background: `${st.color}15`, color: st.color }}>{r.statut}</span>
                      </td>
                      <td className="py-2 pr-4">
                        <span className="text-xs font-bold font-mono" style={{ color: st.color }}>{r.max_pct}%</span>
                      </td>
                      <td className="py-2 pr-4">
                        <span className="text-xs font-mono" style={{ color: "#666" }}>{r.heure_max}</span>
                      </td>
                      <td className="py-2 pr-4">
                        <span className="text-xs font-mono" style={{ color: "#06b6d4" }}>
                          {ae?.anomalies}/{ae?.total}
                        </span>
                      </td>
                      <td className="py-2">
                        <span className="text-xs font-bold" style={{ color: "#06b6d4" }}>{ae?.rate}%</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Bottom: LSTM per-link anomaly rates + models status */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

        {/* LSTM anomaly rate per link */}
        <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #1f1f1f" }}>
          <p className="text-xs font-semibold mb-3" style={{ color: "#888" }}>Taux anomalies LSTM Autoencoder par liaison</p>
          <div className="space-y-2">
            {lstmAnomaliesPerLink.map(r => {
              const maxRate = 8;
              return (
                <div key={r.link} className="flex items-center gap-3">
                  <span className="text-xs font-mono flex-shrink-0 w-40" style={{ color: "#666" }}>{r.link}</span>
                  <div className="flex-1 h-4 rounded-full overflow-hidden" style={{ background: "#111" }}>
                    <div className="h-full rounded-full flex items-center justify-end pr-2"
                      style={{ width: `${(r.rate / maxRate) * 100}%`, background: "linear-gradient(90deg,#6366f188,#6366f1)" }}>
                      <span className="text-white font-bold" style={{ fontSize: "8px" }}>{r.rate}%</span>
                    </div>
                  </div>
                  <span className="text-xs font-mono w-16 text-right" style={{ color: "#555" }}>
                    {r.n_anomalies}/{r.n_test}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Models status */}
        <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #1f1f1f" }}>
          <p className="text-xs font-semibold mb-3" style={{ color: "#888" }}>État des modèles ML</p>
          <div className="space-y-2">
            {[
              { name: "Autoencoder MSE",      color: "#06b6d4", detail: `Seuil p95 · ${totalAEAno} anomalies / ${totalPts.toLocaleString()} pts`,   status: "Actif" },
              { name: "LSTM Forecasting",     color: "#8b5cf6", detail: `54 768 params · SEQ 72h → 24h · 14 features`,                              status: "Actif" },
              { name: "Prophet Congestion",   color: ORANGE,    detail: `MAE moy. 4.2 Mbps · MAPE 18.1% · 6 liaisons`,                             status: "Actif" },
            ].map(({ name, color, detail, status }) => (
              <div key={name} className="flex items-center gap-3 rounded-xl p-3" style={{ background: "#111" }}>
                <span className="w-2 h-2 rounded-full flex-shrink-0 animate-pulse" style={{ background: "#22c55e" }} />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold" style={{ color }}>{name}</p>
                  <p className="text-xs mt-0.5 truncate" style={{ color: "#444" }}>{detail}</p>
                </div>
                <span className="text-xs font-semibold text-emerald-400 flex-shrink-0">{status}</span>
              </div>
            ))}
          </div>

          {/* Data info */}
          <div className="mt-3 pt-3 grid grid-cols-2 gap-2" style={{ borderTop: "1px solid #1a1a1a" }}>
            {[
              { label: "Période données",  value: "2026-03-19 → 31" },
              { label: "Résolution raw",   value: "5 min (→ 1h)" },
              { label: "Nb liaisons",      value: "6 bidirectionnelles" },
              { label: "Nœuds",            value: "Gabès · Sfax · Médenine" },
            ].map(({ label, value }) => (
              <div key={label} className="rounded-lg p-2" style={{ background: "#0d0d0d" }}>
                <p className="text-xs" style={{ color: "#333" }}>{label}</p>
                <p className="text-xs font-semibold mt-0.5" style={{ color: "#666" }}>{value}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
