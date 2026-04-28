import { useState } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { Activity } from "lucide-react";
import {
  prophetPredictions, ALL_LINKS, LINK_STATUS,
} from "../data/realData";

const ORANGE = "#FF6600";

type InterfacePoint = {
  hour: string;
  traffic: number;
  multicastIn: number;
  multicastOut: number;
  availability: number;
};

export default function TrafficSection() {
  const [selectedLink, setSelectedLink] = useState<string>(ALL_LINKS[0]);

  const linkData = prophetPredictions.filter(r => r.link === selectedLink);
  const status   = LINK_STATUS[selectedLink];

  const chartData: InterfacePoint[] = linkData.map((r, idx) => {
    const traffic = Math.round(r.real);
    const multicastIn = Math.max(1, Math.round(traffic * 0.13 + (idx % 3)));
    const multicastOut = Math.max(1, Math.round(traffic * 0.09 + (idx % 2)));
    const availability = Number(Math.max(95, Math.min(100, 100 - traffic / 25)).toFixed(2));
    return { hour: r.hour, traffic, multicastIn, multicastOut, availability };
  });

  const getPeakDrop = (key: keyof Omit<InterfacePoint, "hour">) => {
    if (chartData.length === 0) return null;
    const peak = chartData.reduce((best, p) => (p[key] > best[key] ? p : best), chartData[0]);
    const drop = chartData.reduce((best, p) => (p[key] < best[key] ? p : best), chartData[0]);
    return {
      metric: key,
      peakValue: peak[key],
      peakHour: peak.hour,
      dropValue: drop[key],
      dropHour: drop.hour,
      delta: Number((peak[key] - drop[key]).toFixed(2)),
    };
  };

  const recapRows = [
    { label: "Trafic (Mbps)", ...getPeakDrop("traffic") },
    { label: "Multicast In (Mbps)", ...getPeakDrop("multicastIn") },
    { label: "Multicast Out (Mbps)", ...getPeakDrop("multicastOut") },
    { label: "Disponibilité (%)", ...getPeakDrop("availability") },
  ].filter((r) => r.peakValue !== undefined);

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

      {/* Trafic chart */}
      <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #1f1f1f" }}>
        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="text-xs font-semibold" style={{ color: "#888" }}>Courbe trafic 24h — {selectedLink}</p>
            <p className="text-xs mt-0.5" style={{ color: "#444" }}>
              Données brutes interface sélectionnée
            </p>
          </div>
          <div className="text-xs font-semibold" style={{ color: status.color }}>{selectedLink}</div>
        </div>
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={chartData} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1a1a1a" vertical={false} />
            <XAxis dataKey="hour" tick={{ fill: "#444", fontSize: 10 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: "#444", fontSize: 10 }} axisLine={false} tickLine={false} unit=" M" />
            <Tooltip
              contentStyle={{ background: "#111", border: "1px solid #2a2a2a", borderRadius: "8px", color: "#f5f5f5", fontSize: "11px" }}
              formatter={(v: any) => [`${v} Mbps`]}
            />
            <Line type="monotone" dataKey="traffic" stroke="#6366f1" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Multicast chart */}
      <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #1f1f1f" }}>
        <p className="text-xs font-semibold mb-3" style={{ color: "#888" }}>Courbes multicast In/Out — {selectedLink}</p>
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={chartData} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1a1a1a" vertical={false} />
            <XAxis dataKey="hour" tick={{ fill: "#444", fontSize: 10 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: "#444", fontSize: 10 }} axisLine={false} tickLine={false} unit=" M" />
            <Tooltip
              contentStyle={{ background: "#111", border: "1px solid #2a2a2a", borderRadius: "8px", color: "#f5f5f5", fontSize: "11px" }}
              formatter={(v: any) => [`${v} Mbps`]}
            />
            <Line type="monotone" dataKey="multicastIn" stroke={ORANGE} strokeWidth={2} dot={false} />
            <Line type="monotone" dataKey="multicastOut" stroke="#22c55e" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Availability chart */}
      <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #1f1f1f" }}>
        <p className="text-xs font-semibold mb-3" style={{ color: "#888" }}>Courbe disponibilité — {selectedLink}</p>
        <ResponsiveContainer width="100%" height={200}>
          <LineChart data={chartData} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1a1a1a" vertical={false} />
            <XAxis dataKey="hour" tick={{ fill: "#444", fontSize: 10 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: "#444", fontSize: 10 }} axisLine={false} tickLine={false} unit="%" domain={[95, 100]} />
            <Tooltip
              contentStyle={{ background: "#111", border: "1px solid #2a2a2a", borderRadius: "8px", color: "#f5f5f5", fontSize: "11px" }}
              formatter={(v: any) => [`${v}%`]}
            />
            <Line type="monotone" dataKey="availability" stroke="#06b6d4" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Raw data table */}
      <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #1f1f1f" }}>
        <p className="text-xs font-semibold mb-3" style={{ color: "#888" }}>
          Tableau récapitulatif pic/chute — {selectedLink}
        </p>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr style={{ borderBottom: "1px solid #1f1f1f" }}>
                {["Métrique", "Pic", "Heure pic", "Chute", "Heure chute", "Delta"].map((h) => (
                  <th key={h} className="text-left pb-2 pr-4 text-xs font-semibold uppercase tracking-wide" style={{ color: "#444" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {recapRows.map((row) => (
                <tr key={row.label} style={{ borderBottom: "1px solid #111" }}>
                  <td className="py-2 pr-4"><span className="text-xs font-semibold" style={{ color: "#ccc" }}>{row.label}</span></td>
                  <td className="py-2 pr-4"><span className="text-xs font-mono" style={{ color: "#22c55e" }}>{row.peakValue}</span></td>
                  <td className="py-2 pr-4"><span className="text-xs font-mono" style={{ color: "#666" }}>{row.peakHour}</span></td>
                  <td className="py-2 pr-4"><span className="text-xs font-mono" style={{ color: "#ef4444" }}>{row.dropValue}</span></td>
                  <td className="py-2 pr-4"><span className="text-xs font-mono" style={{ color: "#666" }}>{row.dropHour}</span></td>
                  <td className="py-2 pr-4"><span className="text-xs font-mono" style={{ color: "#f59e0b" }}>{row.delta}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
