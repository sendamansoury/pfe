import {
  Network,
  AlertTriangle,
  Database,
  Wifi,
  ShieldCheck,
  Activity,
  TrendingUp,
} from "lucide-react";
import StatCard from "../components/StatCard";
import { networkStats, anomalyTypeData, realtimeAlerts } from "../data/mockData";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from "recharts";

const orange = "#FF6600";

export default function OverviewSection() {
  return (
    <div className="space-y-6">
      {/* Orange Tunisie banner */}
      <div className="rounded-2xl px-5 py-4 flex items-center gap-4"
        style={{ background: "linear-gradient(135deg, rgba(255,102,0,0.12) 0%, rgba(255,140,0,0.06) 100%)", border: "1px solid rgba(255,102,0,0.25)" }}>
        <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ background: "linear-gradient(135deg, #FF6600, #FF8C00)", boxShadow: "0 4px 12px rgba(255,102,0,0.4)" }}>
          <span className="text-white font-black text-sm">OT</span>
        </div>
        <div className="flex-1">
          <p className="font-bold text-sm" style={{ color: "#FF8C00" }}>
            Orange Tunisie — Network Operations Center (NOC)
          </p>
          <p className="text-xs mt-0.5" style={{ color: "#666" }}>
            Système de Détection d'Anomalies &amp; Prédiction de Congestion Réseau — PFE 2025
          </p>
        </div>
        <div className="flex items-center gap-2 hidden md:flex">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-xs font-semibold text-emerald-400">Système Opérationnel</span>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <StatCard
          title="Interfaces Surveillées"
          value={networkStats.totalInterfaces}
          subtitle="Actives sur 128 configurées"
          icon={Network}
          color="#FF6600"
          bgColor="rgba(255,102,0,0.1)"
          trend={{ value: 3.2, label: "vs semaine dernière", positive: true }}
        />
        <StatCard
          title="Anomalies Détectées"
          value={networkStats.anomaliesDetected}
          subtitle="2 critiques, 1 en investigation"
          icon={AlertTriangle}
          color="#f43f5e"
          bgColor="rgba(244,63,94,0.1)"
          trend={{ value: -28, label: "vs hier", positive: false }}
          highlight
          pulse
        />
        <StatCard
          title="Trafic Total (24h)"
          value={networkStats.totalTraffic}
          subtitle="Inbound + Outbound cumulé"
          icon={Database}
          color="#06b6d4"
          bgColor="rgba(6,182,212,0.1)"
          trend={{ value: 12.5, label: "vs hier", positive: true }}
        />
        <StatCard
          title="Disponibilité Réseau"
          value={`${networkStats.availability}%`}
          subtitle="SLA cible: 99.9%"
          icon={Wifi}
          color="#22c55e"
          bgColor="rgba(34,197,94,0.1)"
          trend={{ value: -0.3, label: "vs semaine dernière", positive: false }}
        />
        <StatCard
          title="Équipements Actifs"
          value={`${networkStats.monitoredDevices}/30`}
          subtitle="2 en anomalie, 1 warning"
          icon={ShieldCheck}
          color="#8b5cf6"
          bgColor="rgba(139,92,246,0.1)"
        />
        <StatCard
          title="Prédiction Congestion"
          value="14h–16h"
          subtitle="Gi0/1 — risque 87%"
          icon={TrendingUp}
          color={orange}
          bgColor="rgba(255,102,0,0.1)"
          pulse
        />
      </div>

      {/* Bottom Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Anomaly Type Distribution */}
        <div className="rounded-2xl p-5" style={{ background: "#1a1a1a", border: "1px solid #2a2a2a" }}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-semibold text-base" style={{ color: "#f5f5f5" }}>Distribution des Anomalies</h3>
              <p className="text-xs mt-0.5" style={{ color: "#555" }}>Par type — 30 derniers jours</p>
            </div>
            <span className="text-xs px-2.5 py-1 rounded-full font-medium"
              style={{ background: "rgba(255,102,0,0.1)", color: orange, border: "1px solid rgba(255,102,0,0.25)" }}>
              Total: 68
            </span>
          </div>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie
                data={anomalyTypeData}
                cx="50%"
                cy="50%"
                innerRadius={55}
                outerRadius={85}
                paddingAngle={3}
                dataKey="value"
              >
                {anomalyTypeData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} stroke="transparent" />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{ background: "#1a1a1a", border: "1px solid #333", borderRadius: "8px", color: "#f5f5f5", fontSize: "12px" }}
                formatter={(value) => [`${value} cas`, ""]}
              />
              <Legend
                formatter={(value) => <span style={{ color: "#888", fontSize: "12px" }}>{value}</span>}
                iconType="circle"
                iconSize={8}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Active Alerts Panel */}
        <div className="rounded-2xl p-5" style={{ background: "#1a1a1a", border: "1px solid #2a2a2a" }}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-semibold text-base" style={{ color: "#f5f5f5" }}>Alertes en Temps Réel</h3>
              <p className="text-xs mt-0.5" style={{ color: "#555" }}>Nécessitant une attention immédiate</p>
            </div>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
              <span className="text-red-400 text-xs font-medium">Live</span>
            </span>
          </div>
          <div className="space-y-3">
            {realtimeAlerts.map((alert) => (
              <div
                key={alert.id}
                className="rounded-xl border p-3.5 flex items-start gap-3"
                style={{
                  background: alert.severity === "critical" ? "rgba(255,102,0,0.07)" : "rgba(251,191,36,0.07)",
                  border: `1px solid ${alert.severity === "critical" ? "rgba(255,102,0,0.3)" : "rgba(251,191,36,0.3)"}`,
                }}
              >
                <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5"
                  style={{ background: alert.severity === "critical" ? "rgba(255,102,0,0.15)" : "rgba(251,191,36,0.15)" }}>
                  <AlertTriangle size={14} style={{ color: alert.severity === "critical" ? orange : "#FBBF24" }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium leading-snug"
                    style={{ color: alert.severity === "critical" ? "#FFB380" : "#FDE68A" }}>
                    {alert.message}
                  </p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-xs" style={{ color: "#555" }}>{alert.time}</span>
                    <span className="text-xs px-2 py-0.5 rounded-full font-medium"
                      style={{
                        background: alert.severity === "critical" ? "rgba(255,102,0,0.15)" : "rgba(251,191,36,0.15)",
                        color: alert.severity === "critical" ? orange : "#FBBF24",
                      }}>
                      {alert.severity === "critical" ? "Critique" : "Élevé"}
                    </span>
                    <span className="text-xs font-medium" style={{ color: "#444" }}>Orange Tunisie NOC</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* System Status */}
          <div className="mt-4 pt-4" style={{ borderTop: "1px solid #222" }}>
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: "Isolation Forest", status: "Actif" },
                { label: "LSTM Autoencoder", status: "Actif" },
                { label: "Collecteur SNMP", status: "Running" },
              ].map((item) => (
                <div key={item.label} className="rounded-lg p-2.5 text-center" style={{ background: "#111" }}>
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block mb-1" />
                  <p className="text-xs leading-tight" style={{ color: "#666" }}>{item.label}</p>
                  <p className="text-xs font-medium text-emerald-400">{item.status}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* KPI Row */}
      <div className="rounded-2xl p-5" style={{ background: "#1a1a1a", border: "1px solid #2a2a2a" }}>
        <div className="flex items-center gap-3 mb-4">
          <Activity size={16} style={{ color: orange }} />
          <h3 className="font-semibold text-sm" style={{ color: "#f5f5f5" }}>
            Indicateurs Clés de Performance — Orange Tunisie Réseau
          </h3>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: "Taux de Détection", value: "95%", sub: "Isolation Forest", color: orange },
            { label: "Faux Positifs", value: "4.8%", sub: "Seuil max: 10%", color: "#22c55e" },
            { label: "Temps de Réponse", value: "< 2 min", sub: "Alerte → Notification", color: "#8b5cf6" },
            { label: "Interfaces OK", value: "115/120", sub: "5 en surveillance renforcée", color: "#06b6d4" },
          ].map(({ label, value, sub, color }) => (
            <div key={label} className="rounded-xl p-3" style={{ background: "#111" }}>
              <p className="text-xs mb-1" style={{ color: "#555" }}>{label}</p>
              <p className="font-bold text-xl" style={{ color }}>{value}</p>
              <p className="text-xs mt-0.5" style={{ color: "#444" }}>{sub}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
