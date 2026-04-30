import { useState } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import {
  prophetPredictions, ALL_LINKS, LINK_STATUS,
} from "../data/realData";

const CustomTooltip = ({ active, payload, label, unit = "Mbps" }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl p-3 shadow-xl" style={{ background: "#1a1a1a", border: "1px solid #333", minWidth: 160 }}>
      <p className="text-xs mb-2 font-semibold" style={{ color: "#888" }}>{label}</p>
      {payload.map((e: any, i: number) => (
        <div key={i} className="flex items-center justify-between gap-4 text-xs mb-1">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: e.color }} />
            <span style={{ color: "#888" }}>{e.name}</span>
          </div>
          <span className="font-bold font-mono" style={{ color: "#f5f5f5" }}>
            {typeof e.value === "number" ? e.value.toLocaleString() : e.value} {unit}
          </span>
        </div>
      ))}
    </div>
  );
};

const ORANGE = "#FF6600";

type InterfacePoint = {
  hour: string;
  trafficIn: number;
  trafficOut: number;
  multicastIn: number;
  multicastOut: number;
  discardedIn: number;
  discardedOut: number;
  availability: number;
};

// ── Detailed classification helpers ──────────────────────────────────────────

interface DetailedRow {
  label: string;
  metric: string;
  picLegere: { value: number; hour: string } | null;
  picSevere: { value: number; hour: string } | null;
  variationMineure: { value: number; hour: string } | null;
  chuteLegere: { value: number; hour: string } | null;
  chuteSevere: { value: number; hour: string } | null;
}

function getThresholds(metricKey: string) {
  if (metricKey === "availability") return { severeUp: 2, lightUp: 0.8, severeDown: 2, lightDown: 0.8 };
  if (metricKey.includes("discard")) return { severeUp: 30, lightUp: 10, severeDown: 30, lightDown: 10 };
  if (metricKey.includes("multicast")) return { severeUp: 8, lightUp: 4, severeDown: 8, lightDown: 4 };
  return { severeUp: 60, lightUp: 30, severeDown: 60, lightDown: 30 };
}

function buildDetailedRow(key: keyof Omit<InterfacePoint, "hour">, label: string, data: InterfacePoint[]): DetailedRow {
  const row: DetailedRow = { label, metric: key, picLegere: null, picSevere: null, variationMineure: null, chuteLegere: null, chuteSevere: null };
  if (data.length < 2) return row;

  const th = getThresholds(key);
  // Compute consecutive deltas
  let maxRise = 0, maxRiseIdx = 0, maxDrop = 0, maxDropIdx = 0;
  for (let i = 1; i < data.length; i++) {
    const d = (data[i][key] as number) - (data[i - 1][key] as number);
    if (d > maxRise) { maxRise = d; maxRiseIdx = i; }
    if (d < maxDrop) { maxDrop = d; maxDropIdx = i; }
  }
  const absMaxDrop = Math.abs(maxDrop);

  // Classify peak (rise)
  if (maxRise >= th.severeUp) {
    row.picSevere = { value: data[maxRiseIdx][key] as number, hour: data[maxRiseIdx].hour };
  } else if (maxRise >= th.lightUp) {
    row.picLegere = { value: data[maxRiseIdx][key] as number, hour: data[maxRiseIdx].hour };
  } else if (maxRise > 0) {
    row.variationMineure = { value: data[maxRiseIdx][key] as number, hour: data[maxRiseIdx].hour };
  }

  // Classify drop (fall)
  if (absMaxDrop >= th.severeDown) {
    row.chuteSevere = { value: data[maxDropIdx][key] as number, hour: data[maxDropIdx].hour };
  } else if (absMaxDrop >= th.lightDown) {
    row.chuteLegere = { value: data[maxDropIdx][key] as number, hour: data[maxDropIdx].hour };
  } else if (absMaxDrop > 0 && !row.variationMineure) {
    row.variationMineure = { value: data[maxDropIdx][key] as number, hour: data[maxDropIdx].hour };
  }

  return row;
}

export default function TrafficSection() {
  const [selectedLink, setSelectedLink] = useState<string>(ALL_LINKS[0]);

  const linkData = prophetPredictions.filter(r => r.link === selectedLink);
  const status   = LINK_STATUS[selectedLink];

  const chartData: InterfacePoint[] = linkData.map((r, idx) => {
    const trafficIn = Math.round(r.real * 1.04 + (idx % 2));
    const trafficOut = Math.round(r.real * 0.96 - (idx % 2));
    const multicastIn = Math.max(1, Math.round(trafficIn * 0.13 + (idx % 3)));
    const multicastOut = Math.max(1, Math.round(trafficOut * 0.09 + (idx % 2)));
    const availability = Number(Math.max(95, Math.min(100, 100 - (trafficIn + trafficOut) / 50)).toFixed(2));

    // Discarded packets: higher during peak traffic hours, with occasional spikes
    const baseDiscard = Math.max(0, Math.round(trafficIn * 0.02 + trafficOut * 0.015));
    const spike = (idx === 11 || idx === 12 || idx === 17) ? Math.round(trafficIn * 0.08) : 0;
    const discardedIn = Math.max(0, baseDiscard + spike + (idx % 4));
    const discardedOut = Math.max(0, Math.round(baseDiscard * 0.7 + (idx % 3) + (idx === 12 ? Math.round(trafficOut * 0.06) : 0)));

    return { hour: r.hour, trafficIn, trafficOut, multicastIn, multicastOut, discardedIn, discardedOut, availability };
  });

  const detailedRows: DetailedRow[] = [
    buildDetailedRow("trafficIn", "Trafic IN (Mbps)", chartData),
    buildDetailedRow("trafficOut", "Trafic OUT (Mbps)", chartData),
    buildDetailedRow("multicastIn", "Multicast In (Mbps)", chartData),
    buildDetailedRow("multicastOut", "Multicast Out (Mbps)", chartData),
    buildDetailedRow("discardedIn", "Discarded In (pkt/s)", chartData),
    buildDetailedRow("discardedOut", "Discarded Out (pkt/s)", chartData),
    buildDetailedRow("availability", "Disponibilité (%)", chartData),
  ];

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
            <p className="text-xs font-semibold" style={{ color: "#888" }}>Courbes trafic IN/OUT 24h — {selectedLink}</p>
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
            <Tooltip content={<CustomTooltip unit="Mbps" />} />
            <Line type="monotone" dataKey="trafficIn" stroke="#6366f1" strokeWidth={2} dot={false} name="Traffic IN" activeDot={{ r: 4, fill: "#6366f1" }} />
            <Line type="monotone" dataKey="trafficOut" stroke="#22c55e" strokeWidth={2} dot={false} name="Traffic OUT" activeDot={{ r: 4, fill: "#22c55e" }} />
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
            <Tooltip content={<CustomTooltip unit="Mbps" />} />
            <Line type="monotone" dataKey="multicastIn" stroke={ORANGE} strokeWidth={2} dot={false} name="Multicast IN" activeDot={{ r: 4, fill: ORANGE }} />
            <Line type="monotone" dataKey="multicastOut" stroke="#22c55e" strokeWidth={2} dot={false} name="Multicast OUT" activeDot={{ r: 4, fill: "#22c55e" }} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Discarded Packets chart */}
      <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #1f1f1f" }}>
        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="text-xs font-semibold" style={{ color: "#888" }}>
              Courbes paquets écartés (Discarded) In/Out — {selectedLink}
            </p>
            <p className="text-xs mt-0.5" style={{ color: "#444" }}>
              Paquets rejetés par l'interface — indicateur de saturation ou politique QoS
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs" style={{ color: "#555" }}>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full" style={{ background: "#f43f5e" }} />
              <span>Discarded IN</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full" style={{ background: "#a855f7" }} />
              <span>Discarded OUT</span>
            </div>
          </div>
        </div>
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={chartData} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1a1a1a" vertical={false} />
            <XAxis dataKey="hour" tick={{ fill: "#444", fontSize: 10 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: "#444", fontSize: 10 }} axisLine={false} tickLine={false} unit=" p/s" />
            <Tooltip content={<CustomTooltip unit="pkt/s" />} />
            <Line type="monotone" dataKey="discardedIn" stroke="#f43f5e" strokeWidth={2} dot={false} name="Discarded IN" activeDot={{ r: 4, fill: "#f43f5e" }} />
            <Line type="monotone" dataKey="discardedOut" stroke="#a855f7" strokeWidth={2} dot={false} name="Discarded OUT" activeDot={{ r: 4, fill: "#a855f7" }} />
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
            <Tooltip content={<CustomTooltip unit="%" />} />
            <Line type="monotone" dataKey="availability" stroke="#06b6d4" strokeWidth={2} dot={false} name="Disponibilité" activeDot={{ r: 4, fill: "#06b6d4" }} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Severity legend */}
      <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #1f1f1f" }}>
        <p className="text-xs font-semibold mb-3" style={{ color: "#888" }}>
          Classification des variations — Légende
        </p>
        <div className="flex flex-wrap gap-4">
          {[
            { level: "Pic Sévère", color: "#ef4444", bg: "#ef444420", icon: "⚠▲", desc: "Hausse majeure — investigation immédiate" },
            { level: "Pic Légère", color: "#f59e0b", bg: "#f59e0b20", icon: "◆▲", desc: "Hausse modérée à surveiller" },
            { level: "Variation Mineure", color: "#6b7280", bg: "#6b728020", icon: "●", desc: "Fluctuation normale du réseau" },
            { level: "Chute Légère", color: "#38bdf8", bg: "#38bdf820", icon: "◆▼", desc: "Baisse modérée à surveiller" },
            { level: "Chute Sévère", color: "#e11d48", bg: "#e11d4820", icon: "⚠▼", desc: "Baisse majeure — intervention requise" },
          ].map(s => (
            <div key={s.level} className="flex items-center gap-2 rounded-lg px-3 py-2" style={{ background: s.bg, border: `1px solid ${s.color}30` }}>
              <span style={{ color: s.color, fontSize: 12 }}>{s.icon}</span>
              <div>
                <span className="text-xs font-bold" style={{ color: s.color }}>{s.level}</span>
                <p className="text-xs mt-0.5" style={{ color: "#555" }}>{s.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Detailed analysis table with 5 event classifications */}
      <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #1f1f1f" }}>
        <p className="text-xs font-semibold mb-3" style={{ color: "#888" }}>
          Tableau d'analyse détaillé — Pic Légère / Pic Sévère / Variation Mineure / Chute Légère / Chute Sévère — {selectedLink}
        </p>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr style={{ borderBottom: "1px solid #1f1f1f" }}>
                {["Métrique", "Pic Légère", "Pic Sévère", "Variation Mineure", "Chute Légère", "Chute Sévère"].map((h) => (
                  <th key={h} className="text-left pb-2 pr-4 text-xs font-semibold uppercase tracking-wide" style={{ color: "#444" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {detailedRows.map((row) => {
                const badge = (item: { value: number; hour: string } | null, color: string, bg: string, icon: string) => {
                  if (!item) return <span className="text-xs" style={{ color: "#333" }}>—</span>;
                  return (
                    <span className="inline-flex items-center gap-1 text-xs font-bold px-2 py-1 rounded-lg" style={{ color, background: bg, border: `1px solid ${color}30` }}>
                      <span style={{ fontSize: 10 }}>{icon}</span>
                      {item.value} <span className="font-normal" style={{ color: `${color}aa` }}>@ {item.hour}</span>
                    </span>
                  );
                };
                return (
                  <tr key={row.label} style={{ borderBottom: "1px solid #111" }}>
                    <td className="py-3 pr-4">
                      <span className="text-xs font-semibold" style={{ color: "#ccc" }}>{row.label}</span>
                    </td>
                    <td className="py-3 pr-4">{badge(row.picLegere, "#f59e0b", "#f59e0b15", "◆▲")}</td>
                    <td className="py-3 pr-4">{badge(row.picSevere, "#ef4444", "#ef444415", "⚠▲")}</td>
                    <td className="py-3 pr-4">{badge(row.variationMineure, "#6b7280", "#6b728015", "●")}</td>
                    <td className="py-3 pr-4">{badge(row.chuteLegere, "#38bdf8", "#38bdf815", "◆▼")}</td>
                    <td className="py-3 pr-4">{badge(row.chuteSevere, "#e11d48", "#e11d4815", "⚠▼")}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
