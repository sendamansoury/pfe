import { TrendingUp, AlertTriangle, Clock, Zap, BarChart2, Activity } from "lucide-react";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine, Legend, LineChart, Line,
  BarChart, Bar, Cell,
} from "recharts";

// Predicted vs actual traffic for next 12 hours
const predictionData = [
  { time: "00:00", actual: 245, predicted: 240, upper: 280, lower: 200 },
  { time: "01:00", actual: 210, predicted: 215, upper: 255, lower: 175 },
  { time: "02:00", actual: 185, predicted: 190, upper: 230, lower: 150 },
  { time: "03:00", actual: 170, predicted: 175, upper: 215, lower: 135 },
  { time: "04:00", actual: 165, predicted: 168, upper: 208, lower: 128 },
  { time: "05:00", actual: 188, predicted: 192, upper: 232, lower: 152 },
  { time: "06:00", actual: 320, predicted: 310, upper: 360, lower: 260 },
  { time: "07:00", actual: 480, predicted: 470, upper: 530, lower: 410 },
  { time: "08:00", actual: 620, predicted: 610, upper: 680, lower: 540 },
  { time: "09:00", actual: 710, predicted: 700, upper: 775, lower: 625 },
  { time: "10:00", actual: 740, predicted: 720, upper: 800, lower: 640 },
  { time: "11:00", actual: null, predicted: 750, upper: 840, lower: 660 },
  { time: "12:00", actual: null, predicted: 790, upper: 890, lower: 690 },
  { time: "13:00", actual: null, predicted: 810, upper: 920, lower: 700 },
  { time: "14:00", actual: null, predicted: 830, upper: 950, lower: 710, congestion: true },
  { time: "15:00", actual: null, predicted: 870, upper: 990, lower: 750, congestion: true },
  { time: "16:00", actual: null, predicted: 910, upper: 1040, lower: 780, congestion: true },
  { time: "17:00", actual: null, predicted: 880, upper: 1010, lower: 750 },
  { time: "18:00", actual: null, predicted: 720, upper: 820, lower: 620 },
  { time: "19:00", actual: null, predicted: 580, upper: 660, lower: 500 },
  { time: "20:00", actual: null, predicted: 450, upper: 520, lower: 380 },
  { time: "21:00", actual: null, predicted: 360, upper: 420, lower: 300 },
  { time: "22:00", actual: null, predicted: 290, upper: 340, lower: 240 },
  { time: "23:00", actual: null, predicted: 255, upper: 300, lower: 210 },
];

// Congestion probability per interface
const congestionProbData = [
  { interface: "Gi0/1", probability: 87, risk: "Critique" },
  { interface: "Te0/1", probability: 73, risk: "Élevé" },
  { interface: "Gi0/2", probability: 65, risk: "Élevé" },
  { interface: "Gi1/0", probability: 42, risk: "Moyen" },
  { interface: "Fa0/3", probability: 28, risk: "Faible" },
  { interface: "Gi0/4", probability: 15, risk: "Faible" },
];

// LSTM prediction accuracy over 7 days
const lstmAccuracyData = [
  { day: "J-6", mae: 18.2, rmse: 24.5 },
  { day: "J-5", mae: 16.8, rmse: 22.1 },
  { day: "J-4", mae: 17.5, rmse: 23.4 },
  { day: "J-3", mae: 15.2, rmse: 20.8 },
  { day: "J-2", mae: 14.8, rmse: 19.6 },
  { day: "J-1", mae: 13.5, rmse: 18.2 },
  { day: "Auj.", mae: 12.9, rmse: 17.4 },
];

// 7-day congestion forecast
const weekForecast = [
  { day: "Lun", peak: 820, capacity: 1000, risk: 82 },
  { day: "Mar", peak: 750, capacity: 1000, risk: 75 },
  { day: "Mer", peak: 910, capacity: 1000, risk: 91 },
  { day: "Jeu", peak: 870, capacity: 1000, risk: 87 },
  { day: "Ven", peak: 960, capacity: 1000, risk: 96 },
  { day: "Sam", peak: 540, capacity: 1000, risk: 54 },
  { day: "Dim", peak: 480, capacity: 1000, risk: 48 },
];

const orangeColor = "#FF6600";

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="rounded-xl p-3 shadow-xl"
        style={{ background: "#1a1a1a", border: "1px solid #333" }}>
        <p className="text-xs mb-2 font-medium" style={{ color: "#888" }}>{label}</p>
        {payload.map((e: any, i: number) => (
          e.value !== null && (
            <div key={i} className="flex items-center gap-2 text-xs">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: e.color }} />
              <span style={{ color: "#888" }}>{e.name}:</span>
              <span className="font-bold" style={{ color: "#f5f5f5" }}>{e.value} Mbps</span>
            </div>
          )
        ))}
      </div>
    );
  }
  return null;
};

function getRiskColor(risk: number) {
  if (risk >= 80) return "#FF6600";
  if (risk >= 60) return "#f97316";
  if (risk >= 40) return "#eab308";
  return "#22c55e";
}

export default function PredictionSection() {
  const congestionWindows = predictionData.filter((d: any) => d.congestion);

  return (
    <div className="space-y-6">
      {/* Info Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          {
            label: "Pic Prédit (14h–16h)",
            value: "910 Mbps",
            sub: "Seuil critique: 900 Mbps",
            icon: TrendingUp,
            color: "#FF6600",
            bg: "rgba(255,102,0,0.08)",
            border: "rgba(255,102,0,0.25)",
            badge: "⚠ Congestion",
          },
          {
            label: "Interfaces à Risque",
            value: "3 / 120",
            sub: "Gi0/1, Te0/1, Gi0/2",
            icon: AlertTriangle,
            color: "#f97316",
            bg: "rgba(249,115,22,0.08)",
            border: "rgba(249,115,22,0.25)",
            badge: null,
          },
          {
            label: "Précision LSTM",
            value: "MAE: 12.9",
            sub: "RMSE: 17.4 — 7 jours glissants",
            icon: BarChart2,
            color: "#22c55e",
            bg: "rgba(34,197,94,0.08)",
            border: "rgba(34,197,94,0.25)",
            badge: null,
          },
          {
            label: "Horizon de Prédiction",
            value: "14 heures",
            sub: "Mise à jour toutes les 15 min",
            icon: Clock,
            color: "#8b5cf6",
            bg: "rgba(139,92,246,0.08)",
            border: "rgba(139,92,246,0.25)",
            badge: null,
          },
        ].map(({ label, value, sub, icon: Icon, color, bg, border, badge }) => (
          <div key={label} className="rounded-2xl p-5 relative overflow-hidden"
            style={{ background: bg, border: `1px solid ${border}` }}>
            <div className="absolute -right-3 -top-3 w-16 h-16 rounded-full opacity-10"
              style={{ background: color }} />
            <div className="w-9 h-9 rounded-xl flex items-center justify-center mb-3"
              style={{ background: `${color}20` }}>
              <Icon size={18} style={{ color }} />
            </div>
            <p className="text-xs uppercase tracking-wide mb-1" style={{ color: "#666" }}>{label}</p>
            <p className="font-bold text-2xl" style={{ color: "#f5f5f5" }}>{value}</p>
            <p className="text-xs mt-1" style={{ color: "#555" }}>{sub}</p>
            {badge && (
              <span className="inline-block mt-2 text-xs px-2 py-0.5 rounded-full font-bold"
                style={{ background: "rgba(255,102,0,0.2)", color: "#FF8C00" }}>
                {badge}
              </span>
            )}
          </div>
        ))}
      </div>

      {/* Main Prediction Chart */}
      <div className="rounded-2xl p-5" style={{ background: "#1a1a1a", border: "1px solid #2a2a2a" }}>
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-5">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <h3 className="font-semibold text-base" style={{ color: "#f5f5f5" }}>
                Prédiction du Trafic — Aujourd'hui (24h)
              </h3>
              <span className="text-xs px-2 py-0.5 rounded-full font-medium"
                style={{ background: "rgba(139,92,246,0.15)", color: "#a78bfa" }}>
                LSTM Autoencoder
              </span>
            </div>
            <p className="text-xs" style={{ color: "#555" }}>
              Courbe bleue = valeurs réelles | Courbe orange = prédiction LSTM | Zone grise = intervalle de confiance 95%
            </p>
          </div>
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg"
            style={{ background: "rgba(255,102,0,0.1)", border: "1px solid rgba(255,102,0,0.3)" }}>
            <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: "#FF6600" }} />
            <span className="text-xs font-semibold" style={{ color: "#FF8C00" }}>
              ⚠ Congestion prévue 14h–16h
            </span>
          </div>
        </div>

        <ResponsiveContainer width="100%" height={320}>
          <AreaChart data={predictionData} margin={{ top: 10, right: 10, left: -10, bottom: 5 }}>
            <defs>
              <linearGradient id="gradActual" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="gradPred" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={orangeColor} stopOpacity={0.25} />
                <stop offset="95%" stopColor={orangeColor} stopOpacity={0} />
              </linearGradient>
              <linearGradient id="gradConf" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#888" stopOpacity={0.15} />
                <stop offset="95%" stopColor="#888" stopOpacity={0.05} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#222" vertical={false} />
            <XAxis dataKey="time" tick={{ fill: "#555", fontSize: 10 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: "#555", fontSize: 11 }} axisLine={false} tickLine={false} unit=" Mbps" />
            <Tooltip content={<CustomTooltip />} />
            <Legend formatter={(v) => <span style={{ color: "#888", fontSize: "11px" }}>{v}</span>} />

            {/* Capacity threshold */}
            <ReferenceLine y={900} stroke="#FF6600" strokeDasharray="5 3" strokeWidth={1.5}
              label={{ value: "Capacité max 900 Mbps", fill: "#FF6600", fontSize: 9, position: "right" }} />

            {/* Congestion zone */}
            <ReferenceLine x="14:00" stroke="#FF6600" strokeDasharray="4 2" strokeWidth={1.5}
              label={{ value: "⚠ Début congestion", fill: "#FF6600", fontSize: 9, position: "top" }} />
            <ReferenceLine x="17:00" stroke="#FF6600" strokeDasharray="4 2" strokeWidth={1.5}
              label={{ value: "Fin congestion", fill: "#FF6600", fontSize: 9, position: "top" }} />

            {/* Confidence interval */}
            <Area type="monotone" dataKey="upper" name="Borne sup." stroke="transparent" fill="url(#gradConf)" dot={false} legendType="none" />
            <Area type="monotone" dataKey="lower" name="Borne inf." stroke="transparent" fill="#111" dot={false} legendType="none" />

            {/* Actual */}
            <Area type="monotone" dataKey="actual" name="Trafic réel" stroke="#3b82f6" strokeWidth={2.5}
              fill="url(#gradActual)" dot={false} activeDot={{ r: 5, fill: "#3b82f6" }} connectNulls={false} />

            {/* Predicted */}
            <Area type="monotone" dataKey="predicted" name="Prédiction LSTM" stroke={orangeColor} strokeWidth={2.5}
              strokeDasharray="6 3" fill="url(#gradPred)" dot={false} activeDot={{ r: 5, fill: orangeColor }} />
          </AreaChart>
        </ResponsiveContainer>

        {/* Congestion windows summary */}
        {congestionWindows.length > 0 && (
          <div className="mt-4 rounded-xl p-3 flex items-center gap-3"
            style={{ background: "rgba(255,102,0,0.06)", border: "1px solid rgba(255,102,0,0.2)" }}>
            <AlertTriangle size={14} style={{ color: "#FF6600", flexShrink: 0 }} />
            <p className="text-xs" style={{ color: "#FFB380" }}>
              <strong style={{ color: "#FF8C00" }}>Zone de congestion prédite</strong> de <strong>14:00</strong> à <strong>17:00</strong> —
              Trafic prévu dépasse la capacité max de <strong>900 Mbps</strong> avec un pic à <strong>910 Mbps</strong>.
              Recommandation: activer le load balancing sur Gi0/1 et Te0/1.
            </p>
          </div>
        )}
      </div>

      {/* Second row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Congestion Probability by Interface */}
        <div className="rounded-2xl p-5" style={{ background: "#1a1a1a", border: "1px solid #2a2a2a" }}>
          <div className="mb-5">
            <h3 className="font-semibold text-base mb-0.5" style={{ color: "#f5f5f5" }}>
              Probabilité de Congestion par Interface
            </h3>
            <p className="text-xs" style={{ color: "#555" }}>Prochaines 6 heures — modèle Isolation Forest</p>
          </div>
          <div className="space-y-3">
            {congestionProbData.map((item) => {
              const color = getRiskColor(item.probability);
              return (
                <div key={item.interface} className="flex items-center gap-3">
                  <span className="text-xs font-mono font-bold w-14 text-right flex-shrink-0"
                    style={{ color: "#888" }}>
                    {item.interface}
                  </span>
                  <div className="flex-1 h-5 rounded-full overflow-hidden relative"
                    style={{ background: "#111" }}>
                    <div
                      className="h-full rounded-full flex items-center justify-end pr-2 transition-all duration-700"
                      style={{
                        width: `${item.probability}%`,
                        background: `linear-gradient(90deg, ${color}88, ${color})`,
                      }}
                    >
                      <span className="text-white font-bold" style={{ fontSize: "9px" }}>
                        {item.probability}%
                      </span>
                    </div>
                  </div>
                  <span className="text-xs px-2 py-0.5 rounded-full font-medium w-16 text-center flex-shrink-0"
                    style={{
                      background: `${color}15`,
                      color: color,
                      border: `1px solid ${color}30`,
                    }}>
                    {item.risk}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Legend */}
          <div className="mt-5 pt-4 flex flex-wrap gap-3" style={{ borderTop: "1px solid #222" }}>
            {[
              { label: "Critique ≥80%", color: "#FF6600" },
              { label: "Élevé ≥60%", color: "#f97316" },
              { label: "Moyen ≥40%", color: "#eab308" },
              { label: "Faible <40%", color: "#22c55e" },
            ].map(({ label, color }) => (
              <div key={label} className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full" style={{ background: color }} />
                <span className="text-xs" style={{ color: "#666" }}>{label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* LSTM Accuracy trend */}
        <div className="rounded-2xl p-5" style={{ background: "#1a1a1a", border: "1px solid #2a2a2a" }}>
          <div className="mb-5">
            <h3 className="font-semibold text-base mb-0.5" style={{ color: "#f5f5f5" }}>
              Précision du Modèle LSTM — 7 Jours
            </h3>
            <p className="text-xs" style={{ color: "#555" }}>MAE & RMSE glissants (plus bas = meilleur)</p>
          </div>
          <ResponsiveContainer width="100%" height={210}>
            <LineChart data={lstmAccuracyData} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#222" vertical={false} />
              <XAxis dataKey="day" tick={{ fill: "#555", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "#555", fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={{ background: "#1a1a1a", border: "1px solid #333", borderRadius: "8px", color: "#f5f5f5", fontSize: "12px" }}
              />
              <Legend formatter={(v) => <span style={{ color: "#888", fontSize: "11px" }}>{v}</span>} />
              <Line type="monotone" dataKey="mae" name="MAE" stroke={orangeColor} strokeWidth={2.5} dot={{ fill: orangeColor, r: 4 }} activeDot={{ r: 6 }} />
              <Line type="monotone" dataKey="rmse" name="RMSE" stroke="#8b5cf6" strokeWidth={2.5} dot={{ fill: "#8b5cf6", r: 4 }} activeDot={{ r: 6 }} />
            </LineChart>
          </ResponsiveContainer>
          <div className="mt-3 flex items-center gap-2 rounded-lg px-3 py-2"
            style={{ background: "rgba(34,197,94,0.06)", border: "1px solid rgba(34,197,94,0.2)" }}>
            <Activity size={12} style={{ color: "#22c55e" }} />
            <p className="text-xs" style={{ color: "#86efac" }}>
              MAE amélioré de <strong>29%</strong> sur 7 jours — modèle en convergence optimale
            </p>
          </div>
        </div>
      </div>

      {/* 7-Day Forecast */}
      <div className="rounded-2xl p-5" style={{ background: "#1a1a1a", border: "1px solid #2a2a2a" }}>
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="font-semibold text-base mb-0.5" style={{ color: "#f5f5f5" }}>
              Prévision de Congestion — 7 Prochains Jours
            </h3>
            <p className="text-xs" style={{ color: "#555" }}>
              Pic de trafic prédit vs capacité réseau (1000 Mbps)
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs" style={{ color: "#555" }}>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 rounded inline-block" style={{ background: orangeColor }} /> Pic prédit
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-0.5 rounded inline-block border-t-2 border-dashed" style={{ borderColor: "#555" }} /> Capacité
            </span>
          </div>
        </div>

        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={weekForecast} margin={{ top: 5, right: 10, left: -20, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#222" vertical={false} />
            <XAxis dataKey="day" tick={{ fill: "#555", fontSize: 12 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: "#555", fontSize: 11 }} axisLine={false} tickLine={false} unit=" Mbps" />
            <Tooltip
              contentStyle={{ background: "#1a1a1a", border: "1px solid #333", borderRadius: "8px", color: "#f5f5f5", fontSize: "12px" }}
              formatter={(v: any) => [`${v} Mbps`]}
            />
            <ReferenceLine y={1000} stroke="#444" strokeDasharray="5 3" strokeWidth={1.5} />
            <ReferenceLine y={900} stroke={orangeColor} strokeDasharray="4 2" strokeWidth={1.5}
              label={{ value: "Seuil congestion", fill: "#FF6600", fontSize: 9, position: "right" }} />
            <Bar
              dataKey="peak"
              name="Pic Trafic Prédit"
              radius={[6, 6, 0, 0]}
              label={{ position: "top", fill: "#666", fontSize: 10 }}
            >
              {weekForecast.map((entry, index) => (
                <Cell key={index} fill={getRiskColor(entry.risk)} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>

        {/* Day Risk Summary */}
        <div className="mt-4 grid grid-cols-7 gap-2">
          {weekForecast.map((d) => {
            const color = getRiskColor(d.risk);
            return (
              <div key={d.day} className="text-center rounded-lg py-2 px-1"
                style={{ background: `${color}10`, border: `1px solid ${color}25` }}>
                <p className="text-xs font-bold" style={{ color: "#888" }}>{d.day}</p>
                <p className="font-bold text-sm mt-0.5" style={{ color }}>{d.risk}%</p>
                <p className="text-xs mt-0.5" style={{ color: "#555", fontSize: "9px" }}>{d.peak} Mbps</p>
              </div>
            );
          })}
        </div>

        <div className="mt-4 pt-4 flex items-start gap-2" style={{ borderTop: "1px solid #222" }}>
          <Zap size={13} style={{ color: "#FF6600", flexShrink: 0, marginTop: "2px" }} />
          <p className="text-xs" style={{ color: "#666" }}>
            <strong style={{ color: "#FF8C00" }}>Recommandation NOC Orange Tunisie:</strong>{" "}
            Planifier une extension de capacité ou une répartition de charge pour <strong style={{ color: "#f5f5f5" }}>Mercredi</strong> et <strong style={{ color: "#f5f5f5" }}>Vendredi</strong> — risque de congestion &gt; 90%.
          </p>
        </div>
      </div>
    </div>
  );
}
