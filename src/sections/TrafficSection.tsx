import { useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  Legend,
  AreaChart,
  Area,
  BarChart,
  Bar,
} from "recharts";
import { trafficData24h, trafficData7d } from "../data/mockData";
import { TrendingUp, TrendingDown, Zap } from "lucide-react";

type Period = "24h" | "7d";
type ChartType = "line" | "area";

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-gray-900 border border-gray-700 rounded-xl p-3 shadow-xl">
        <p className="text-gray-400 text-xs mb-2 font-medium">{label}</p>
        {payload.map((entry: any, i: number) => (
          <div key={i} className="flex items-center gap-2 text-xs">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }} />
            <span className="text-gray-400">{entry.name}:</span>
            <span className="text-white font-bold">{entry.value} Mbps</span>
          </div>
        ))}
      </div>
    );
  }
  return null;
};

export default function TrafficSection() {
  const [period, setPeriod] = useState<Period>("24h");
  const [chartType, setChartType] = useState<ChartType>("area");

  const data = period === "24h" ? trafficData24h : trafficData7d;
  const unit = period === "7d" ? "Gbps" : "Mbps";

  const maxIn = Math.max(...data.map(d => d.inbound));
  const maxOut = Math.max(...data.map(d => d.outbound));
  const avgIn = Math.round(data.reduce((s, d) => s + d.inbound, 0) / data.length);
  const avgOut = Math.round(data.reduce((s, d) => s + d.outbound, 0) / data.length);

  const anomalyPoints = trafficData24h.filter((d: any) => d.anomaly).map(d => d.time);

  return (
    <div className="space-y-6">
      {/* Quick stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: "Pic Inbound", value: `${maxIn} Mbps`, icon: TrendingUp, color: "text-indigo-400", bg: "bg-indigo-500/10" },
          { label: "Pic Outbound", value: `${maxOut} Mbps`, icon: TrendingDown, color: "text-cyan-400", bg: "bg-cyan-500/10" },
          { label: "Moy. Inbound", value: `${avgIn} Mbps`, icon: TrendingUp, color: "text-purple-400", bg: "bg-purple-500/10" },
          { label: "Moy. Outbound", value: `${avgOut} Mbps`, icon: Zap, color: "text-amber-400", bg: "bg-amber-500/10" },
        ].map((item) => (
          <div key={item.label} className="bg-gray-900 border border-gray-800 rounded-xl p-4">
            <div className={`w-8 h-8 rounded-lg ${item.bg} flex items-center justify-center mb-3`}>
              <item.icon size={16} className={item.color} />
            </div>
            <p className="text-gray-500 text-xs uppercase tracking-wide">{item.label}</p>
            <p className="text-white font-bold text-xl mt-1">{item.value}</p>
          </div>
        ))}
      </div>

      {/* Main Traffic Chart */}
      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <h3 className="text-white font-semibold text-base">Évolution du Trafic Réseau</h3>
            <p className="text-gray-500 text-xs mt-0.5">Trafic entrant et sortant {period === "24h" ? "— aujourd'hui" : "— 7 derniers jours"}</p>
          </div>
          <div className="flex items-center gap-2">
            {/* Period toggle */}
            <div className="flex bg-gray-800 rounded-lg p-0.5">
              {(["24h", "7d"] as Period[]).map(p => (
                <button
                  key={p}
                  onClick={() => setPeriod(p)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                    period === p ? "bg-indigo-600 text-white" : "text-gray-400 hover:text-white"
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
            {/* Chart type */}
            <div className="flex bg-gray-800 rounded-lg p-0.5">
              {(["area", "line"] as ChartType[]).map(t => (
                <button
                  key={t}
                  onClick={() => setChartType(t)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                    chartType === t ? "bg-indigo-600 text-white" : "text-gray-400 hover:text-white"
                  }`}
                >
                  {t === "area" ? "Aire" : "Ligne"}
                </button>
              ))}
            </div>
          </div>
        </div>

        <ResponsiveContainer width="100%" height={300}>
          {chartType === "area" ? (
            <AreaChart data={data} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
              <defs>
                <linearGradient id="colorIn" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="colorOut" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#06b6d4" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" vertical={false} />
              <XAxis dataKey="time" tick={{ fill: "#6b7280", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "#6b7280", fontSize: 11 }} axisLine={false} tickLine={false} unit={` ${unit}`} />
              <Tooltip content={<CustomTooltip />} />
              <Legend formatter={(v) => <span style={{ color: "#9ca3af", fontSize: "12px" }}>{v}</span>} />
              {period === "24h" && anomalyPoints.map(t => (
                <ReferenceLine key={t} x={t} stroke="#f43f5e" strokeDasharray="4 2" strokeWidth={2}
                  label={{ value: "⚠ Anomalie", fill: "#f43f5e", fontSize: 10, position: "top" }} />
              ))}
              <Area type="monotone" dataKey="inbound" name="Inbound" stroke="#6366f1" strokeWidth={2.5} fill="url(#colorIn)" dot={false} activeDot={{ r: 5, fill: "#6366f1" }} />
              <Area type="monotone" dataKey="outbound" name="Outbound" stroke="#06b6d4" strokeWidth={2.5} fill="url(#colorOut)" dot={false} activeDot={{ r: 5, fill: "#06b6d4" }} />
            </AreaChart>
          ) : (
            <LineChart data={data} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" vertical={false} />
              <XAxis dataKey="time" tick={{ fill: "#6b7280", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "#6b7280", fontSize: 11 }} axisLine={false} tickLine={false} unit={` ${unit}`} />
              <Tooltip content={<CustomTooltip />} />
              <Legend formatter={(v) => <span style={{ color: "#9ca3af", fontSize: "12px" }}>{v}</span>} />
              {period === "24h" && anomalyPoints.map(t => (
                <ReferenceLine key={t} x={t} stroke="#f43f5e" strokeDasharray="4 2" strokeWidth={2} />
              ))}
              <Line type="monotone" dataKey="inbound" name="Inbound" stroke="#6366f1" strokeWidth={2.5} dot={false} activeDot={{ r: 5 }} />
              <Line type="monotone" dataKey="outbound" name="Outbound" stroke="#06b6d4" strokeWidth={2.5} dot={false} activeDot={{ r: 5 }} />
            </LineChart>
          )}
        </ResponsiveContainer>

        {period === "24h" && (
          <div className="mt-3 flex items-center gap-2 text-xs text-red-400 bg-red-950/30 border border-red-800/40 rounded-lg px-3 py-2">
            <span className="text-red-500">⚠</span>
            <span>2 pics anormaux détectés à <strong>10:30</strong> et <strong>16:45</strong> — augmentation &gt; 100% de la moyenne</span>
          </div>
        )}
      </div>

      {/* Bandwidth per interface */}
      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
        <div className="mb-5">
          <h3 className="text-white font-semibold text-base">Utilisation Bande Passante par Interface</h3>
          <p className="text-gray-500 text-xs mt-0.5">Top 6 interfaces — moyenne heure de pointe</p>
        </div>
        <ResponsiveContainer width="100%" height={220}>
          <BarChart
            data={[
              { interface: "Gi0/1", utilisation: 85, seuil: 80 },
              { interface: "Gi0/2", utilisation: 78, seuil: 80 },
              { interface: "Te0/1", utilisation: 62, seuil: 80 },
              { interface: "Gi1/0", utilisation: 55, seuil: 80 },
              { interface: "Fa0/3", utilisation: 44, seuil: 80 },
              { interface: "Gi0/4", utilisation: 38, seuil: 80 },
            ]}
            margin={{ top: 5, right: 10, left: -10, bottom: 5 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" vertical={false} />
            <XAxis dataKey="interface" tick={{ fill: "#6b7280", fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: "#6b7280", fontSize: 11 }} axisLine={false} tickLine={false} unit="%" />
            <Tooltip
              contentStyle={{ background: "#111827", border: "1px solid #374151", borderRadius: "8px", color: "#f9fafb", fontSize: "12px" }}
              formatter={(v: any) => [`${v}%`]}
            />
            <ReferenceLine y={80} stroke="#f43f5e" strokeDasharray="4 2" label={{ value: "Seuil 80%", fill: "#f43f5e", fontSize: 10, position: "right" }} />
            <Bar dataKey="utilisation" name="Utilisation" radius={[6, 6, 0, 0]}
              fill="#6366f1"
              label={{ position: "top", fill: "#9ca3af", fontSize: 10, formatter: (v: any) => `${v}%` }}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
