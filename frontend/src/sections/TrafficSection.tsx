import { useState, useMemo } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { ALL_LINKS, LINK_STATUS } from "../data/realData";
import { useData } from "../context/DataContext";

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
            {typeof e.value === "number" ? e.value.toLocaleString(undefined, { maximumFractionDigits: 4 }) : e.value} {unit}
          </span>
        </div>
      ))}
    </div>
  );
};

const ORANGE = "#FF6600";

/** "2026-03-19" → "19/03" */
function shortDate(d: string): string {
  const p = d.split("-");
  return `${p[2]}/${p[1]}`;
}

export default function TrafficSection() {
  const { trafficHourly } = useData();
  const [selectedLink, setSelectedLink] = useState<string>(ALL_LINKS[0]);

  const chartData = useMemo(() =>
    trafficHourly
      .filter(r => r.link === selectedLink)
      .sort((a, b) => {
        const cmp = (a.date || "").localeCompare(b.date || "");
        return cmp !== 0 ? cmp : (a.hour || "").localeCompare(b.hour || "");
      })
      .map(r => ({
        label:        `${shortDate(r.date)} ${r.hour}`,
        date:         r.date,
        hour:         r.hour,
        inbound_mbps:  r.inbound_mbps,
        outbound_mbps: r.outbound_mbps,
        mcast_in:      r.mcast_in,
        mcast_out:     r.mcast_out,
        discard_in:    r.discard_in,
        discard_out:   r.discard_out,
        availability:  r.availability,
      }))
  , [trafficHourly, selectedLink]);

  const allDates = useMemo(() => {
    const s = new Set(chartData.map(r => r.date));
    return [...s].filter(Boolean).sort();
  }, [chartData]);

  const status = LINK_STATUS[selectedLink];

  // One tick label per day — first data point of each date
  const axisTicks = useMemo(() => {
    const seen = new Set<string>();
    return chartData.filter(r => {
      if (!seen.has(r.date)) { seen.add(r.date); return true; }
      return false;
    }).map(r => r.label);
  }, [chartData]);

  const tickFormatter = (value: string) => value.slice(0, 5);

  const periodLabel = allDates.length > 0
    ? `${shortDate(allDates[0])} → ${shortDate(allDates[allDates.length - 1])} (${allDates.length} jours)`
    : "—";

  const availDomain = useMemo(() => {
    const vals = chartData.map(r => r.availability).filter(v => v > 0);
    if (!vals.length) return [96, 100];
    const min = Math.floor(Math.min(...vals) * 10) / 10;
    const max = Math.ceil(Math.max(...vals) * 10) / 10;
    return [Math.max(0, min - 0.5), Math.min(100, max + 0.5)];
  }, [chartData]);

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

      {/* Traffic IN/OUT */}
      <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #1f1f1f" }}>
        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="text-xs font-semibold" style={{ color: "#888" }}>Trafic IN/OUT — {selectedLink}</p>
            <p className="text-xs mt-0.5" style={{ color: "#444" }}>Débit réel interface (Mbps) · {periodLabel}</p>
          </div>
          <div className="text-xs font-semibold" style={{ color: status.color }}>{selectedLink}</div>
        </div>
        <ResponsiveContainer width="100%" height={280}>
          <LineChart data={chartData} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1a1a1a" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: "#444", fontSize: 9 }} axisLine={false} tickLine={false} ticks={axisTicks} tickFormatter={tickFormatter} />
            <YAxis tick={{ fill: "#444", fontSize: 10 }} axisLine={false} tickLine={false} unit=" M" />
            <Tooltip content={<CustomTooltip unit="Mbps" />} />
            <Line type="linear" dataKey="inbound_mbps"  stroke="#6366f1" strokeWidth={1.5} dot={false} name="Traffic IN"  activeDot={{ r: 3, fill: "#6366f1" }} />
            <Line type="linear" dataKey="outbound_mbps" stroke="#22c55e" strokeWidth={1.5} dot={false} name="Traffic OUT" activeDot={{ r: 3, fill: "#22c55e" }} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Multicast IN/OUT */}
      <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #1f1f1f" }}>
        <p className="text-xs font-semibold mb-3" style={{ color: "#888" }}>
          Multicast IN/OUT — {selectedLink} · <span style={{ color: "#444" }}>{periodLabel}</span>
        </p>
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={chartData} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1a1a1a" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: "#444", fontSize: 9 }} axisLine={false} tickLine={false} ticks={axisTicks} tickFormatter={tickFormatter} />
            <YAxis tick={{ fill: "#444", fontSize: 10 }} axisLine={false} tickLine={false} unit=" p/s" />
            <Tooltip content={<CustomTooltip unit="pkt/s" />} />
            <Line type="linear" dataKey="mcast_in"  stroke={ORANGE} strokeWidth={1.5} dot={false} name="Multicast IN"  activeDot={{ r: 3, fill: ORANGE }} />
            <Line type="linear" dataKey="mcast_out" stroke="#22c55e" strokeWidth={1.5} dot={false} name="Multicast OUT" activeDot={{ r: 3, fill: "#22c55e" }} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Discarded Packets */}
      <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #1f1f1f" }}>
        <div className="flex items-center justify-between mb-3">
          <div>
            <p className="text-xs font-semibold" style={{ color: "#888" }}>
              Paquets écartés (Discarded) IN/OUT — {selectedLink}
            </p>
            <p className="text-xs mt-0.5" style={{ color: "#444" }}>Taux rejet interface · {periodLabel}</p>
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
            <XAxis dataKey="label" tick={{ fill: "#444", fontSize: 9 }} axisLine={false} tickLine={false} ticks={axisTicks} tickFormatter={tickFormatter} />
            <YAxis tick={{ fill: "#444", fontSize: 10 }} axisLine={false} tickLine={false} unit=" p/s" />
            <Tooltip content={<CustomTooltip unit="pkt/s" />} />
            <Line type="linear" dataKey="discard_in"  stroke="#f43f5e" strokeWidth={1.5} dot={false} name="Discarded IN"  activeDot={{ r: 3, fill: "#f43f5e" }} />
            <Line type="linear" dataKey="discard_out" stroke="#a855f7" strokeWidth={1.5} dot={false} name="Discarded OUT" activeDot={{ r: 3, fill: "#a855f7" }} />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Availability */}
      <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #1f1f1f" }}>
        <p className="text-xs font-semibold mb-3" style={{ color: "#888" }}>
          Disponibilité interface — {selectedLink} · <span style={{ color: "#444" }}>{periodLabel}</span>
        </p>
        <ResponsiveContainer width="100%" height={200}>
          <LineChart data={chartData} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#1a1a1a" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: "#444", fontSize: 9 }} axisLine={false} tickLine={false} ticks={axisTicks} tickFormatter={tickFormatter} />
            <YAxis tick={{ fill: "#444", fontSize: 10 }} axisLine={false} tickLine={false} unit="%" domain={availDomain} />
            <Tooltip content={<CustomTooltip unit="%" />} />
            <Line type="linear" dataKey="availability" stroke="#06b6d4" strokeWidth={1.5} dot={false} name="Disponibilité" activeDot={{ r: 3, fill: "#06b6d4" }} />
          </LineChart>
        </ResponsiveContainer>
      </div>

    </div>
  );
}
