import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, ReferenceLine,
} from "recharts";
import { AlertTriangle, Shield, Activity } from "lucide-react";
import { lstmAnomaliesPerLink, autoencoderResults, LINK_STATUS } from "../data/realData";

const totalLSTM = lstmAnomaliesPerLink.reduce((s, r) => s + r.n_anomalies, 0);
const totalAE   = autoencoderResults.reduce((s, r) => s + r.anomalies, 0);
const totalPts  = autoencoderResults.reduce((s, r) => s + r.total, 0);
const avgLSTMRate = (lstmAnomaliesPerLink.reduce((s, r) => s + r.rate, 0) / lstmAnomaliesPerLink.length).toFixed(2);

export default function AnomaliesSection() {
  const lstmBarData = lstmAnomaliesPerLink.map(r => ({
    link:  r.link.replace("GAB_00", "").replace("→", "→"),
    full:  r.link,
    taux:  r.rate,
    color: LINK_STATUS[r.link]?.color ?? "#6366f1",
  }));

  return (
    <div className="space-y-4">

      {/* KPI cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Anomalies LSTM AE",   value: String(totalLSTM),       sub: "Seq2Seq détection",        icon: AlertTriangle, color: "#ef4444" },
          { label: "Taux moyen LSTM",     value: `${avgLSTMRate}%`,        sub: "Sur 676 pts test/liaison", icon: Activity,      color: "#f97316" },
          { label: "Anomalies Autoenc.",  value: String(totalAE),          sub: `/ ${totalPts.toLocaleString()} pts`, icon: Shield, color: "#06b6d4" },
          { label: "Détectabilité",       value: "HIGH",                   sub: "Toutes liaisons",           icon: Shield,        color: "#22c55e" },
        ].map(({ label, value, sub, icon: Icon, color }) => (
          <div key={label} className="rounded-xl p-3" style={{ background: "#141414", border: "1px solid #1f1f1f" }}>
            <div className="flex items-center gap-2 mb-1">
              <Icon size={12} style={{ color }} />
              <span className="text-xs" style={{ color: "#444" }}>{label}</span>
            </div>
            <p className="font-bold text-xl leading-none" style={{ color }}>{value}</p>
            <p className="text-xs mt-1" style={{ color: "#333" }}>{sub}</p>
          </div>
        ))}
      </div>

      {/* LSTM rate per link */}
      <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #1f1f1f" }}>
        <p className="text-xs font-semibold mb-1" style={{ color: "#888" }}>Taux d'anomalies LSTM Autoencoder par liaison</p>
        <p className="text-xs mb-3" style={{ color: "#444" }}>676 points de test par liaison · seuil p95</p>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={lstmBarData} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1a1a1a" vertical={false} />
            <XAxis dataKey="link" tick={{ fill: "#555", fontSize: 9 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: "#444", fontSize: 10 }} axisLine={false} tickLine={false} unit="%" domain={[0, 10]} />
            <Tooltip
              contentStyle={{ background: "#111", border: "1px solid #2a2a2a", borderRadius: "8px", color: "#f5f5f5", fontSize: "11px" }}
              formatter={(v: any) => [`${v}%`, "Taux anomalies"]}
            />
            <ReferenceLine y={parseFloat(avgLSTMRate)} stroke="#f97316" strokeDasharray="4 2"
              label={{ value: `Moy. ${avgLSTMRate}%`, fill: "#f97316", fontSize: 9, position: "right" }} />
            <Bar dataKey="taux" radius={[4, 4, 0, 0]}
              label={{ position: "top", fill: "#555", fontSize: 9, formatter: (v: any) => `${v}%` }}>
              {lstmBarData.map((e, i) => <Cell key={i} fill={e.color} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Per-link detail table */}
      <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #1f1f1f" }}>
        <p className="text-xs font-semibold mb-3" style={{ color: "#888" }}>Résultats détaillés — LSTM Autoencoder & MSE Autoencoder</p>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr style={{ borderBottom: "1px solid #1f1f1f" }}>
                {["Liaison", "LSTM Anom.", "Taux LSTM", "Seuil LSTM", "AE Anom.", "Taux AE", "MSE max", "Détect."].map(h => (
                  <th key={h} className="text-left pb-2 pr-4 text-xs font-semibold uppercase tracking-wide whitespace-nowrap"
                    style={{ color: "#444" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {lstmAnomaliesPerLink.map(r => {
                const ae  = autoencoderResults.find(a => a.link === r.link)!;
                const st  = LINK_STATUS[r.link];
                return (
                  <tr key={r.link} style={{ borderBottom: "1px solid #111" }}>
                    <td className="py-2 pr-4">
                      <span className="text-xs font-mono font-bold" style={{ color: "#ccc" }}>{r.link}</span>
                    </td>
                    <td className="py-2 pr-4">
                      <span className="text-xs font-mono" style={{ color: st.color }}>{r.n_anomalies}/{r.n_test}</span>
                    </td>
                    <td className="py-2 pr-4">
                      <div className="flex items-center gap-2">
                        <div className="w-14 h-1.5 rounded-full overflow-hidden" style={{ background: "#1a1a1a" }}>
                          <div className="h-full rounded-full" style={{ width: `${(r.rate / 10) * 100}%`, background: st.color }} />
                        </div>
                        <span className="text-xs font-bold font-mono" style={{ color: st.color }}>{r.rate}%</span>
                      </div>
                    </td>
                    <td className="py-2 pr-4">
                      <span className="text-xs font-mono" style={{ color: "#555" }}>{r.threshold.toFixed(4)}</span>
                    </td>
                    <td className="py-2 pr-4">
                      <span className="text-xs font-mono" style={{ color: "#06b6d4" }}>{ae?.anomalies}/{ae?.total}</span>
                    </td>
                    <td className="py-2 pr-4">
                      <span className="text-xs font-bold font-mono" style={{ color: "#06b6d4" }}>{ae?.rate}%</span>
                    </td>
                    <td className="py-2 pr-4">
                      <span className="text-xs font-mono" style={{ color: "#555" }}>
                        {ae ? (ae.mse_max * 10000).toFixed(2) : "—"}×10⁻⁴
                      </span>
                    </td>
                    <td className="py-2">
                      <span className="text-xs font-bold px-2 py-0.5 rounded"
                        style={{ background: "#22c55e22", color: "#22c55e" }}>{r.detectability}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="mt-3 pt-3 grid grid-cols-3 gap-3 text-xs" style={{ borderTop: "1px solid #1a1a1a", color: "#444" }}>
          <div><span style={{ color: "#888" }}>LSTM AE:</span> Séquences 72h, horizon 24h</div>
          <div><span style={{ color: "#888" }}>MSE AE:</span> Architecture 64→32→16→32→64</div>
          <div><span style={{ color: "#888" }}>Seuil:</span> Percentile 95 des erreurs MSE</div>
        </div>
      </div>
    </div>
  );
}
