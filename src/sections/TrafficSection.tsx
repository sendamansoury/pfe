import { useState } from "react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine, BarChart, Bar, Cell,
} from "recharts";
import { TrendingUp, Clock, Activity, AlertTriangle } from "lucide-react";
import {
  prophetPredictions, prophetAlertReport, ALL_LINKS, LINK_STATUS,
} from "../data/realData";

const ORANGE = "#FF6600";

export default function TrafficSection() {
  const [selectedLink, setSelectedLink] = useState<string>(ALL_LINKS[0]);

  const linkData = prophetPredictions.filter(r => r.link === selectedLink);
  const report   = prophetAlertReport.find(r => r.liaison === selectedLink)!;
  const status   = LINK_STATUS[selectedLink];

  const chartData = linkData.map(r => ({
    hour:   r.hour,
    réel:   Math.round(r.real),
    prédit: Math.round(r.yhat),
    bande_sup: Math.round(r.yhat_upper),
    bande_inf: Math.round(r.yhat_lower),
    p90:    Math.round(r.p90),
  }));

  const maxReal  = Math.max(...linkData.map(r => r.real));
  const avgPred  = Math.round(linkData.reduce((s, r) => s + r.yhat, 0) / linkData.length);
  const alerteH  = report.h_alerte + report.h_critique;

  // Per-link max utilization for the bottom bar chart
  const perLinkMax = prophetAlertReport.map(r => ({
    link:  r.liaison.replace("GAB_00", "").replace("→", "→"),
    pct:   r.max_pct,
    color: LINK_STATUS[r.liaison].color,
  }));

  return (
    <div className="space-y-4">

      {/* Link selector */}
      <div className="flex flex-wrap gap-2">
        {ALL_LINKS.map(l => {
          const st = LINK_STATUS[l];
          const active = l === selectedLink;
          return (
            <button key={l} onClick={() => setSelectedLink(l)}
              className="text-xs px-3 py-1.5 rounded-lg font-mono font-semibold transition-all"
              style={active
                ? { background: st.color, color: "#fff", boxShadow: `0 3px 10px ${st.color}55` }
                : { background: "#1a1a1a", color: "#666", border: "1px solid #222" }
              }>
              {l}
            </button>
          );
        })}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Statut Prophet",   value: report.statut,              icon: Activity,       color: status.color },
          { label: "Pic utilisation",  value: `${report.max_pct}%`,       icon: TrendingUp,     color: status.color },
          { label: "Heure pic",        value: report.heure_max,            icon: Clock,          color: "#8b5cf6" },
          { label: "Heures alerte",    value: `${alerteH}h / 24h`,        icon: AlertTriangle,  color: alerteH > 0 ? "#ef4444" : "#22c55e" },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="rounded-xl p-3" style={{ background: "#141414", border: "1px solid #1f1f1f" }}>
            <div className="flex items-center gap-2 mb-1">
              <Icon size={12} style={{ color }} />
              <span className="text-xs" style={{ color: "#444" }}>{label}</span>
            </div>
            <p className="font-bold text-lg" style={{ color }}>{value}</p>
          </div>
        ))}
      </div>

      {/* Main chart */}
      <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #1f1f1f" }}>
        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="text-xs font-semibold" style={{ color: "#888" }}>Trafic 24h — {selectedLink}</p>
            <p className="text-xs mt-0.5" style={{ color: "#444" }}>
              Valeurs réelles vs prédites Prophet · MAE {report.mae} Mbps · MAPE {report.mape}%
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs" style={{ color: "#555" }}>
            <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-indigo-400 inline-block rounded" /> Réel</span>
            <span className="flex items-center gap-1"><span className="w-3 h-0.5 inline-block rounded" style={{ background: ORANGE }} /> Prédit</span>
            <span className="flex items-center gap-1"><span className="w-3 h-0.5 bg-cyan-600 inline-block rounded opacity-50" /> P90</span>
          </div>
        </div>
        <ResponsiveContainer width="100%" height={260}>
          <AreaChart data={chartData} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
            <defs>
              <linearGradient id="gradReal" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor="#6366f1" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="gradPred" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor={ORANGE} stopOpacity={0.2} />
                <stop offset="95%" stopColor={ORANGE} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#1a1a1a" vertical={false} />
            <XAxis dataKey="hour" tick={{ fill: "#444", fontSize: 10 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: "#444", fontSize: 10 }} axisLine={false} tickLine={false} unit=" M" />
            <Tooltip
              contentStyle={{ background: "#111", border: "1px solid #2a2a2a", borderRadius: "8px", color: "#f5f5f5", fontSize: "11px" }}
              formatter={(v: any) => [`${v} Mbps`]}
            />
            <ReferenceLine y={chartData[0]?.p90} stroke="#06b6d4" strokeDasharray="4 2" strokeWidth={1.5}
              label={{ value: `P90 ${chartData[0]?.p90}M`, fill: "#06b6d4", fontSize: 9, position: "right" }} />
            <Area type="monotone" dataKey="réel"   stroke="#6366f1" strokeWidth={2} fill="url(#gradReal)" dot={false} />
            <Area type="monotone" dataKey="prédit" stroke={ORANGE}  strokeWidth={1.5} fill="url(#gradPred)" strokeDasharray="5 3" dot={false} />
          </AreaChart>
        </ResponsiveContainer>

        {/* Distribution hours */}
        <div className="mt-3 grid grid-cols-5 gap-2 pt-3" style={{ borderTop: "1px solid #1a1a1a" }}>
          {[
            { label: "Normal",    h: report.h_normal,    color: "#22c55e" },
            { label: "Légère",    h: report.h_legere,    color: "#84cc16" },
            { label: "Attention", h: report.h_attention, color: "#f97316" },
            { label: "Alerte",    h: report.h_alerte,    color: "#ef4444" },
            { label: "Critique",  h: report.h_critique,  color: "#dc2626" },
          ].map(({ label, h, color }) => (
            <div key={label} className="text-center">
              <p className="font-bold text-base" style={{ color }}>{h}h</p>
              <p className="text-xs mt-0.5" style={{ color: "#444" }}>{label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Max utilization per link */}
      <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #1f1f1f" }}>
        <p className="text-xs font-semibold mb-3" style={{ color: "#888" }}>Pic utilisation bande passante — toutes liaisons</p>
        <ResponsiveContainer width="100%" height={160}>
          <BarChart data={perLinkMax} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1a1a1a" vertical={false} />
            <XAxis dataKey="link" tick={{ fill: "#555", fontSize: 9 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: "#444", fontSize: 10 }} axisLine={false} tickLine={false} unit="%" domain={[0, 100]} />
            <Tooltip
              contentStyle={{ background: "#111", border: "1px solid #2a2a2a", borderRadius: "8px", color: "#f5f5f5", fontSize: "11px" }}
              formatter={(v: any) => [`${v}%`, "Pic P90"]}
            />
            <ReferenceLine y={85} stroke="#ef4444" strokeDasharray="4 2"
              label={{ value: "Seuil alerte 85%", fill: "#ef4444", fontSize: 9, position: "right" }} />
            <Bar dataKey="pct" radius={[4, 4, 0, 0]}
              label={{ position: "top", fill: "#555", fontSize: 9, formatter: (v: any) => `${v}%` }}>
              {perLinkMax.map((e, i) => <Cell key={i} fill={e.color} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        <div className="mt-2 flex items-center gap-2 text-xs" style={{ color: "#444" }}>
          <span>Max réel: <strong style={{ color: "#ccc" }}>{Math.round(maxReal)} Mbps</strong></span>
          <span style={{ color: "#222" }}>·</span>
          <span>Moy. prédit: <strong style={{ color: "#ccc" }}>{avgPred} Mbps</strong></span>
          <span style={{ color: "#222" }}>·</span>
          <span>Résolution: <strong style={{ color: "#ccc" }}>1h</strong></span>
        </div>
      </div>
    </div>
  );
}
