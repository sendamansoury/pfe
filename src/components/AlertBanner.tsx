import { useState } from "react";
import { AlertTriangle, X, ChevronRight } from "lucide-react";
import { realtimeAlerts } from "../data/mockData";

export default function AlertBanner() {
  const [dismissed, setDismissed] = useState<number[]>([]);
  const active = realtimeAlerts.filter(a => !dismissed.includes(a.id));

  if (active.length === 0) return null;

  const latest = active[0];
  const isCritical = latest.severity === "critical";

  return (
    <div className={`mx-6 mt-4 rounded-xl px-4 py-3 flex items-center justify-between gap-4`}
      style={{
        background: isCritical ? "rgba(255,102,0,0.08)" : "rgba(251,191,36,0.08)",
        border: `1px solid ${isCritical ? "rgba(255,102,0,0.35)" : "rgba(251,191,36,0.35)"}`,
      }}>
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
          style={{ background: isCritical ? "rgba(255,102,0,0.15)" : "rgba(251,191,36,0.15)" }}>
          <AlertTriangle size={15} style={{ color: isCritical ? "#FF6600" : "#FBBF24" }} />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wide"
              style={{ color: isCritical ? "#FF6600" : "#FBBF24" }}>
              {isCritical ? "⚠ Alerte Critique" : "⚠ Alerte"}
            </span>
            <span className="text-xs" style={{ color: "#555" }}>{latest.time}</span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
              style={{ background: "rgba(255,102,0,0.15)", color: "#FF8C00" }}>
              Orange Tunisie NOC
            </span>
          </div>
          <p className="text-sm font-medium truncate mt-0.5"
            style={{ color: isCritical ? "#FFB380" : "#FDE68A" }}>
            {latest.message}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        {active.length > 1 && (
          <span className="text-xs" style={{ color: "#555" }}>+{active.length - 1} autre(s)</span>
        )}
        <button className="text-xs px-3 py-1.5 rounded-lg font-medium flex items-center gap-1 transition-all"
          style={{ background: "rgba(255,102,0,0.15)", color: "#FF8C00" }}>
          Voir <ChevronRight size={12} />
        </button>
        <button
          onClick={() => setDismissed(prev => [...prev, latest.id])}
          className="transition-all p-1"
          style={{ color: "#555" }}
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
}
