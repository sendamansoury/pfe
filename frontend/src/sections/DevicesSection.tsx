import { useState } from "react";
import { Router, Server, ShieldCheck, Monitor, Search, Wifi, WifiOff, AlertTriangle, Clock } from "lucide-react";
import { type DeviceStatus } from "../data/mockData";
import { useData } from "../context/DataContext";

const statusConfig: Record<DeviceStatus, { label: string; color: string; dot: string; bg: string; icon: any }> = {
  normal: { label: "Normal", color: "text-emerald-400", dot: "bg-emerald-400", bg: "bg-emerald-500/10 border-emerald-500/20", icon: Wifi },
  anomalie: { label: "Anomalie", color: "text-red-400", dot: "bg-red-500 animate-pulse", bg: "bg-red-500/10 border-red-500/20", icon: AlertTriangle },
  warning: { label: "Warning", color: "text-amber-400", dot: "bg-amber-400 animate-pulse", bg: "bg-amber-500/10 border-amber-500/20", icon: Clock },
  offline: { label: "Hors ligne", color: "text-gray-500", dot: "bg-gray-600", bg: "bg-gray-800/50 border-gray-700", icon: WifiOff },
};

const typeIconMap: Record<string, any> = {
  Router: Router,
  Switch: Monitor,
  Firewall: ShieldCheck,
  Server: Server,
};

const typeColorMap: Record<string, string> = {
  Router: "text-indigo-400 bg-indigo-500/10",
  Switch: "text-cyan-400 bg-cyan-500/10",
  Firewall: "text-purple-400 bg-purple-500/10",
  Server: "text-emerald-400 bg-emerald-500/10",
};

export default function DevicesSection() {
  const { devices } = useData();
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<DeviceStatus | "all">("all");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");

  const filtered = devices.filter((d: any) => {
    const matchSearch = !search || d.name.toLowerCase().includes(search.toLowerCase()) ||
      d.ip.includes(search) || d.type.toLowerCase().includes(search.toLowerCase());
    const matchStatus = filterStatus === "all" || d.status === filterStatus;
    return matchSearch && matchStatus;
  });

  const counts = {
    normal:   devices.filter((d: any) => d.status === "normal").length,
    anomalie: devices.filter((d: any) => d.status === "anomalie").length,
    warning:  devices.filter((d: any) => d.status === "warning").length,
    offline:  devices.filter((d: any) => d.status === "offline").length,
  };

  return (
    <div className="space-y-6">
      {/* Status Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {(["normal", "anomalie", "warning", "offline"] as DeviceStatus[]).map((status) => {
          const cfg = statusConfig[status];
          return (
            <button
              key={status}
              onClick={() => setFilterStatus(filterStatus === status ? "all" : status)}
              className={`rounded-xl border p-4 text-left transition-all hover:scale-[1.02] ${
                filterStatus === status ? `${cfg.bg} ring-1` : "bg-gray-900 border-gray-800 hover:border-gray-700"
              }`}
            >
              <div className={`w-2 h-2 rounded-full ${cfg.dot} mb-2`} />
              <p className={`text-2xl font-bold ${cfg.color}`}>{counts[status]}</p>
              <p className={`text-xs font-medium mt-0.5 ${cfg.color} opacity-80`}>{cfg.label}</p>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Nom, IP, type..."
            className="bg-gray-900 border border-gray-800 text-gray-300 text-xs rounded-lg pl-8 pr-3 py-2 w-56 focus:outline-none focus:border-indigo-500"
          />
        </div>
        <div className="flex bg-gray-900 border border-gray-800 rounded-lg p-0.5">
          {(["grid", "table"] as const).map(v => (
            <button
              key={v}
              onClick={() => setViewMode(v)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-all ${
                viewMode === v ? "bg-indigo-600 text-white" : "text-gray-400 hover:text-white"
              }`}
            >
              {v === "grid" ? "🔲 Grille" : "📋 Tableau"}
            </button>
          ))}
        </div>
      </div>

      {/* Grid View */}
      {viewMode === "grid" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((device) => {
            const statCfg = statusConfig[device.status];
            const TypeIcon = typeIconMap[device.type] || Monitor;
            const typeColor = typeColorMap[device.type];

            return (
              <div
                key={device.id}
                className={`bg-gray-900 rounded-2xl border p-4 hover:border-gray-700 transition-all hover:scale-[1.02] cursor-pointer ${
                  device.status === "anomalie" ? "border-red-800/50 shadow-red-900/20 shadow-lg" :
                  device.status === "warning" ? "border-amber-800/50" : "border-gray-800"
                }`}
              >
                {/* Header */}
                <div className="flex items-start justify-between mb-3">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${typeColor}`}>
                    <TypeIcon size={18} />
                  </div>
                  <span className={`flex items-center gap-1.5 text-xs px-2 py-1 rounded-full border font-medium ${statCfg.bg} ${statCfg.color}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${statCfg.dot}`} />
                    {statCfg.label}
                  </span>
                </div>

                {/* Info */}
                <div className="mb-3">
                  <p className="text-white font-semibold text-sm leading-tight">{device.name}</p>
                  <p className="text-gray-600 text-xs font-mono mt-0.5">{device.ip}</p>
                </div>

                {/* Stats */}
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-gray-600">Interfaces</span>
                    <span className="text-gray-400 font-medium">{device.interfaces}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-gray-600">Trafic</span>
                    <span className={`font-medium ${device.status === "anomalie" ? "text-red-400" : "text-gray-400"}`}>{device.traffic}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-gray-600">Uptime</span>
                    <span className="text-emerald-400 font-medium">{device.uptime}</span>
                  </div>
                </div>

                {/* Footer */}
                <div className="mt-3 pt-3 border-t border-gray-800 flex items-center justify-between">
                  <span className="text-gray-600 text-xs">{device.type}</span>
                  <span className="text-gray-600 text-xs">{device.lastSeen}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Table View */}
      {viewMode === "table" && (
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-800">
                {["Équipement", "Type", "IP", "Interfaces", "Trafic", "Uptime", "Statut", "Vu"].map(h => (
                  <th key={h} className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wide pb-3 pr-4 whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/50">
              {filtered.map((device) => {
                const statCfg = statusConfig[device.status];
                const TypeIcon = typeIconMap[device.type] || Monitor;
                const typeColor = typeColorMap[device.type];
                return (
                  <tr key={device.id} className="hover:bg-gray-800/30 transition-colors">
                    <td className="py-3.5 pr-4">
                      <div className="flex items-center gap-2">
                        <div className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${typeColor}`}>
                          <TypeIcon size={13} />
                        </div>
                        <span className="text-white text-sm font-medium">{device.name}</span>
                      </div>
                    </td>
                    <td className="py-3.5 pr-4">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${typeColor}`}>{device.type}</span>
                    </td>
                    <td className="py-3.5 pr-4">
                      <span className="text-gray-400 font-mono text-xs">{device.ip}</span>
                    </td>
                    <td className="py-3.5 pr-4">
                      <span className="text-gray-400 text-sm">{device.interfaces}</span>
                    </td>
                    <td className="py-3.5 pr-4">
                      <span className={`text-sm font-medium ${device.status === "anomalie" ? "text-red-400" : "text-gray-300"}`}>{device.traffic}</span>
                    </td>
                    <td className="py-3.5 pr-4">
                      <span className="text-emerald-400 text-sm font-medium">{device.uptime}</span>
                    </td>
                    <td className="py-3.5 pr-4">
                      <span className={`inline-flex items-center gap-1.5 text-xs px-2 py-0.5 rounded-full border font-medium ${statCfg.bg} ${statCfg.color}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${statCfg.dot}`} />
                        {statCfg.label}
                      </span>
                    </td>
                    <td className="py-3.5">
                      <span className="text-gray-600 text-xs">{device.lastSeen}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
