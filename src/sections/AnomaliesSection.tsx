import { useState } from "react";
import { AlertTriangle, CheckCircle, Clock, Search, Filter, ChevronDown } from "lucide-react";
import { anomalies, anomalyScoreData, type AnomalyType, type AnomalySeverity } from "../data/mockData";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine, Legend,
} from "recharts";

const severityConfig = {
  critical: { label: "Critique", bg: "bg-red-500/10", text: "text-red-400", border: "border-red-500/30", dot: "bg-red-500" },
  high: { label: "Élevé", bg: "bg-orange-500/10", text: "text-orange-400", border: "border-orange-500/30", dot: "bg-orange-500" },
  medium: { label: "Moyen", bg: "bg-amber-500/10", text: "text-amber-400", border: "border-amber-500/30", dot: "bg-amber-500" },
  low: { label: "Faible", bg: "bg-blue-500/10", text: "text-blue-400", border: "border-blue-500/30", dot: "bg-blue-500" },
};

const statusConfig = {
  active: { label: "Actif", icon: AlertTriangle, color: "text-red-400 bg-red-500/10" },
  investigating: { label: "En cours", icon: Clock, color: "text-amber-400 bg-amber-500/10" },
  resolved: { label: "Résolu", icon: CheckCircle, color: "text-emerald-400 bg-emerald-500/10" },
};

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-gray-900 border border-gray-700 rounded-xl p-3 shadow-xl">
        <p className="text-gray-400 text-xs mb-2">{label}</p>
        {payload.map((e: any, i: number) => (
          <div key={i} className="flex items-center gap-2 text-xs">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: e.color }} />
            <span className="text-gray-400">{e.name}:</span>
            <span className="text-white font-bold">{e.value.toFixed(2)}</span>
            {e.value > 0.7 && <span className="text-red-400 font-bold">⚠ ANOMALIE</span>}
          </div>
        ))}
      </div>
    );
  }
  return null;
};

export default function AnomaliesSection() {
  const [search, setSearch] = useState("");
  const [filterSeverity, setFilterSeverity] = useState<AnomalySeverity | "all">("all");
  const [_filterType, _setFilterType] = useState<AnomalyType | "all">("all");
  const [filterStatus, setFilterStatus] = useState<"all" | "active" | "resolved" | "investigating">("all");

  const filtered = anomalies.filter(a => {
    const matchSearch = !search || a.interface.toLowerCase().includes(search.toLowerCase()) ||
      a.device.toLowerCase().includes(search.toLowerCase()) || a.id.toLowerCase().includes(search.toLowerCase());
    const matchSeverity = filterSeverity === "all" || a.severity === filterSeverity;
    const matchType = _filterType === "all" || a.type === _filterType;
    const matchStatus = filterStatus === "all" || a.status === filterStatus;
    return matchSearch && matchSeverity && matchType && matchStatus;
  });

  const countBySeverity = {
    critical: anomalies.filter(a => a.severity === "critical").length,
    high: anomalies.filter(a => a.severity === "high").length,
    medium: anomalies.filter(a => a.severity === "medium").length,
    low: anomalies.filter(a => a.severity === "low").length,
  };

  return (
    <div className="space-y-6">
      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {(["critical", "high", "medium", "low"] as AnomalySeverity[]).map((sev) => {
          const cfg = severityConfig[sev];
          return (
            <button
              key={sev}
              onClick={() => setFilterSeverity(filterSeverity === sev ? "all" : sev)}
              className={`rounded-xl border p-4 text-left transition-all hover:scale-[1.02] ${cfg.bg} ${cfg.border} ${
                filterSeverity === sev ? "ring-2 ring-offset-2 ring-offset-gray-900" : ""
              }`}
            >
              <div className={`w-2 h-2 rounded-full ${cfg.dot} mb-2`} />
              <p className={`text-2xl font-bold ${cfg.text}`}>{countBySeverity[sev]}</p>
              <p className={`text-xs font-medium ${cfg.text} opacity-80`}>{cfg.label}</p>
            </button>
          );
        })}
      </div>

      {/* Anomaly Score Chart */}
      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-white font-semibold text-base">Score d'Anomalie dans le Temps</h3>
            <p className="text-gray-500 text-xs mt-0.5">Score &gt; 0.7 = anomalie détectée</p>
          </div>
          <div className="flex items-center gap-3 text-xs text-gray-500">
            <span className="flex items-center gap-1.5"><span className="w-3 h-0.5 bg-indigo-500 inline-block rounded" /> Isolation Forest</span>
            <span className="flex items-center gap-1.5"><span className="w-3 h-0.5 bg-cyan-500 inline-block rounded" /> LSTM Autoencoder</span>
          </div>
        </div>
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={anomalyScoreData} margin={{ top: 5, right: 10, left: -15, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" vertical={false} />
            <XAxis dataKey="time" tick={{ fill: "#6b7280", fontSize: 10 }} axisLine={false} tickLine={false} />
            <YAxis domain={[0, 1]} tick={{ fill: "#6b7280", fontSize: 11 }} axisLine={false} tickLine={false} />
            <Tooltip content={<CustomTooltip />} />
            <ReferenceLine y={0.7} stroke="#f43f5e" strokeDasharray="5 3" strokeWidth={2}
              label={{ value: "Seuil 0.7", fill: "#f43f5e", fontSize: 10, position: "right" }} />
            <Legend formatter={(v) => <span style={{ color: "#9ca3af", fontSize: "12px" }}>{v}</span>} />
            <Line type="monotone" dataKey="isolation" name="Isolation Forest" stroke="#6366f1" strokeWidth={2.5} dot={false} activeDot={{ r: 5, fill: "#6366f1" }} />
            <Line type="monotone" dataKey="lstm" name="LSTM Autoencoder" stroke="#06b6d4" strokeWidth={2.5} dot={false} activeDot={{ r: 5, fill: "#06b6d4" }} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Filters + Table */}
      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-white font-semibold text-base">Liste des Anomalies Détectées</h3>
            <p className="text-gray-500 text-xs mt-0.5">{filtered.length} anomalie(s) affichée(s)</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {/* Search */}
            <div className="relative">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Interface, device..."
                className="bg-gray-800 border border-gray-700 text-gray-300 text-xs rounded-lg pl-8 pr-3 py-2 w-44 focus:outline-none focus:border-indigo-500"
              />
            </div>
            {/* Status filter */}
            <div className="relative">
              <select
                value={filterStatus}
                onChange={e => setFilterStatus(e.target.value as any)}
                className="appearance-none bg-gray-800 border border-gray-700 text-gray-300 text-xs rounded-lg px-3 py-2 pr-7 focus:outline-none focus:border-indigo-500"
              >
                <option value="all">Tous statuts</option>
                <option value="active">Actif</option>
                <option value="investigating">En cours</option>
                <option value="resolved">Résolu</option>
              </select>
              <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
            </div>
            {/* Severity filter */}
            <div className="relative">
              <select
                value={filterSeverity}
                onChange={e => setFilterSeverity(e.target.value as any)}
                className="appearance-none bg-gray-800 border border-gray-700 text-gray-300 text-xs rounded-lg px-3 py-2 pr-7 focus:outline-none focus:border-indigo-500"
              >
                <option value="all">Toute sévérité</option>
                <option value="critical">Critique</option>
                <option value="high">Élevé</option>
                <option value="medium">Moyen</option>
                <option value="low">Faible</option>
              </select>
              <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-800">
                {["ID", "Timestamp", "Interface", "Équipement", "Score", "Type", "Modèle", "Sévérité", "Statut"].map(h => (
                  <th key={h} className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wide pb-3 pr-4 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/50">
              {filtered.map((ano) => {
                const sev = severityConfig[ano.severity];
                const stat = statusConfig[ano.status];
                const StatIcon = stat.icon;
                return (
                  <tr key={ano.id} className="hover:bg-gray-800/30 transition-colors group">
                    <td className="py-3.5 pr-4">
                      <span className="text-indigo-400 font-mono text-xs font-medium">{ano.id}</span>
                    </td>
                    <td className="py-3.5 pr-4 whitespace-nowrap">
                      <span className="text-gray-400 text-xs font-mono">{ano.timestamp}</span>
                    </td>
                    <td className="py-3.5 pr-4">
                      <span className="text-white text-xs font-mono font-semibold bg-gray-800 px-2 py-0.5 rounded">{ano.interface}</span>
                    </td>
                    <td className="py-3.5 pr-4">
                      <span className="text-gray-300 text-xs">{ano.device}</span>
                    </td>
                    <td className="py-3.5 pr-4">
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-1.5 bg-gray-800 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${ano.score * 100}%`,
                              backgroundColor: ano.score > 0.85 ? "#f43f5e" : ano.score > 0.65 ? "#f97316" : "#eab308"
                            }}
                          />
                        </div>
                        <span className={`text-xs font-bold font-mono ${ano.score > 0.85 ? "text-red-400" : ano.score > 0.65 ? "text-orange-400" : "text-amber-400"}`}>
                          {ano.score.toFixed(2)}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 pr-4">
                      <span className="text-gray-300 text-xs whitespace-nowrap">{ano.type}</span>
                    </td>
                    <td className="py-3.5 pr-4">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                        ano.model === "LSTM Autoencoder" ? "bg-cyan-500/10 text-cyan-400" : "bg-indigo-500/10 text-indigo-400"
                      }`}>{ano.model === "LSTM Autoencoder" ? "LSTM" : "Iso. Forest"}</span>
                    </td>
                    <td className="py-3.5 pr-4">
                      <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-medium border ${sev.bg} ${sev.text} ${sev.border}`}>
                        <span className={`w-1 h-1 rounded-full ${sev.dot}`} />
                        {sev.label}
                      </span>
                    </td>
                    <td className="py-3.5">
                      <span className={`inline-flex items-center gap-1.5 text-xs px-2 py-0.5 rounded-full font-medium ${stat.color}`}>
                        <StatIcon size={11} />
                        {stat.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <div className="text-center py-10 text-gray-600">
              <Filter size={24} className="mx-auto mb-2 opacity-50" />
              <p className="text-sm">Aucune anomalie trouvée</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
