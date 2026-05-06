import { useState } from "react";
import { Calendar, Download, Filter, BarChart2 } from "lucide-react";
import { useData } from "../context/DataContext";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine, AreaChart, Area,
} from "recharts";

export default function HistorySection() {
  const { anomalies, historicalAnomalies } = useData();
  const historicalAnomaliesPerDay = historicalAnomalies;
  const [dateFrom, setDateFrom] = useState("2025-05-15");
  const [dateTo, setDateTo] = useState("2025-06-14");
  const [selectedType, setSelectedType] = useState("all");

  const totalAnomalies30d = historicalAnomaliesPerDay.reduce((s: number, d: any) => s + d.count, 0);
  const avgPerDay = (totalAnomalies30d / (historicalAnomaliesPerDay.length || 1)).toFixed(1);
  const maxDay = historicalAnomaliesPerDay.reduce((max: any, d: any) => d.count > max.count ? d : max, { count: 0, date: "—" });

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-gray-900 border border-gray-700 rounded-xl p-3 shadow-xl">
          <p className="text-gray-400 text-xs mb-1">{label}</p>
          <p className="text-white font-bold text-sm">{payload[0].value} anomalie(s)</p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6">
      {/* Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: "Total 30 jours", value: totalAnomalies30d, color: "text-indigo-400", bg: "bg-indigo-500/10", icon: BarChart2 },
          { label: "Moyenne / jour", value: avgPerDay, color: "text-cyan-400", bg: "bg-cyan-500/10", icon: Calendar },
          { label: "Pic — " + maxDay.date, value: maxDay.count, color: "text-red-400", bg: "bg-red-500/10", icon: Filter },
        ].map(({ label, value, color, bg, icon: Icon }) => (
          <div key={label} className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
            <div className={`w-9 h-9 rounded-xl ${bg} flex items-center justify-center mb-3`}>
              <Icon size={18} className={color} />
            </div>
            <p className="text-gray-500 text-xs uppercase tracking-wide">{label}</p>
            <p className={`text-3xl font-bold ${color} mt-1`}>{value}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-5">
          <h3 className="text-white font-semibold text-base flex-1">Historique des Anomalies — 30 Jours</h3>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-2 bg-gray-800 rounded-lg px-3 py-2">
              <Calendar size={13} className="text-gray-500" />
              <input
                type="date"
                value={dateFrom}
                onChange={e => setDateFrom(e.target.value)}
                className="bg-transparent text-gray-300 text-xs focus:outline-none"
              />
              <span className="text-gray-600 text-xs">→</span>
              <input
                type="date"
                value={dateTo}
                onChange={e => setDateTo(e.target.value)}
                className="bg-transparent text-gray-300 text-xs focus:outline-none"
              />
            </div>
            <button className="flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs px-3 py-2 rounded-lg font-medium transition-all">
              <Download size={12} />
              Exporter CSV
            </button>
          </div>
        </div>

        {/* Bar chart */}
        <ResponsiveContainer width="100%" height={260}>
          <BarChart data={historicalAnomaliesPerDay} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" vertical={false} />
            <XAxis
              dataKey="date"
              tick={{ fill: "#6b7280", fontSize: 9 }}
              axisLine={false}
              tickLine={false}
              interval={4}
            />
            <YAxis tick={{ fill: "#6b7280", fontSize: 11 }} axisLine={false} tickLine={false} />
            <Tooltip content={<CustomTooltip />} />
            <ReferenceLine y={Math.round(Number(avgPerDay))} stroke="#6366f1" strokeDasharray="4 2"
              label={{ value: `Moy. ${avgPerDay}`, fill: "#6366f1", fontSize: 10, position: "right" }} />
            <Bar
              dataKey="count"
              name="Anomalies"
              radius={[4, 4, 0, 0]}
              fill="#6366f1"
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Trend area */}
      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
        <div className="mb-5">
          <h3 className="text-white font-semibold text-base">Tendance Cumulative</h3>
          <p className="text-gray-500 text-xs mt-0.5">Accumulation des anomalies sur 30 jours</p>
        </div>
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart
            data={historicalAnomaliesPerDay.map((d, i) => ({
              ...d,
              cumul: historicalAnomaliesPerDay.slice(0, i + 1).reduce((s, x) => s + x.count, 0),
            }))}
            margin={{ top: 5, right: 10, left: -10, bottom: 5 }}
          >
            <defs>
              <linearGradient id="cumulGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#6366f1" stopOpacity={0.35} />
                <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" vertical={false} />
            <XAxis dataKey="date" tick={{ fill: "#6b7280", fontSize: 9 }} axisLine={false} tickLine={false} interval={4} />
            <YAxis tick={{ fill: "#6b7280", fontSize: 11 }} axisLine={false} tickLine={false} />
            <Tooltip content={<CustomTooltip />} />
            <Area type="monotone" dataKey="cumul" name="Total cumulé" stroke="#6366f1" strokeWidth={2.5} fill="url(#cumulGrad)" dot={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Full Table */}
      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-white font-semibold text-base">Toutes les Anomalies Enregistrées</h3>
            <p className="text-gray-500 text-xs mt-0.5">{anomalies.length} entrées dans la base</p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={selectedType}
              onChange={e => setSelectedType(e.target.value)}
              className="bg-gray-800 border border-gray-700 text-gray-300 text-xs rounded-lg px-3 py-2 focus:outline-none focus:border-indigo-500"
            >
              <option value="all">Tous types</option>
              <option value="Traffic Spike">Traffic Spike</option>
              <option value="DDoS">DDoS</option>
              <option value="Port Scan">Port Scan</option>
              <option value="Latence élevée">Latence élevée</option>
              <option value="Packet Loss">Packet Loss</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-800">
                {["Date / Heure", "Interface", "Équipement", "Type", "Score", "Sévérité", "Modèle ML", "Statut", "Description"].map(h => (
                  <th key={h} className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wide pb-3 pr-4 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/50">
              {anomalies
                .filter(a => selectedType === "all" || a.type === selectedType)
                .map((ano) => (
                  <tr key={ano.id} className="hover:bg-gray-800/30 transition-colors">
                    <td className="py-3.5 pr-4">
                      <span className="text-gray-400 text-xs font-mono whitespace-nowrap">{ano.timestamp}</span>
                    </td>
                    <td className="py-3.5 pr-4">
                      <span className="text-white text-xs font-mono font-semibold bg-gray-800 px-2 py-0.5 rounded">{ano.interface}</span>
                    </td>
                    <td className="py-3.5 pr-4">
                      <span className="text-gray-300 text-xs whitespace-nowrap">{ano.device}</span>
                    </td>
                    <td className="py-3.5 pr-4">
                      <span className="text-gray-300 text-xs whitespace-nowrap">{ano.type}</span>
                    </td>
                    <td className="py-3.5 pr-4">
                      <span className={`text-xs font-bold font-mono ${ano.score > 0.85 ? "text-red-400" : ano.score > 0.65 ? "text-orange-400" : "text-amber-400"}`}>
                        {ano.score.toFixed(2)}
                      </span>
                    </td>
                    <td className="py-3.5 pr-4">
                      <span className={`text-xs font-medium ${
                        ano.severity === "Critique" ? "text-red-400" :
                        ano.severity === "Modere"   ? "text-orange-400" :
                        ano.severity === "Faible"   ? "text-amber-400" : "text-blue-400"
                      }`}>
                        {ano.severity === "Critique" ? "Critique" : ano.severity === "Modere" ? "Modéré" : ano.severity === "Faible" ? "Faible" : (ano.severity ?? "Normal")}
                      </span>
                    </td>
                    <td className="py-3.5 pr-4">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                        ano.model === "LSTM Autoencoder" ? "bg-cyan-500/10 text-cyan-400" : "bg-indigo-500/10 text-indigo-400"
                      }`}>
                        {ano.model === "LSTM Autoencoder" ? "LSTM" : "Iso. Forest"}
                      </span>
                    </td>
                    <td className="py-3.5 pr-4">
                      <span className={`text-xs font-medium ${
                        ano.status === "active" ? "text-red-400" :
                        ano.status === "investigating" ? "text-amber-400" : "text-emerald-400"
                      }`}>
                        {ano.status === "active" ? "Actif" : ano.status === "investigating" ? "En cours" : "Résolu"}
                      </span>
                    </td>
                    <td className="py-3.5">
                      <p className="text-gray-500 text-xs max-w-xs truncate">{ano.description}</p>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
