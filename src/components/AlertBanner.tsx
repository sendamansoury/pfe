import { useState } from "react";
import { AlertTriangle, X, ChevronRight } from "lucide-react";
import { prophetAlertReport } from "../data/realData";

const alerteLinks = prophetAlertReport.filter(r => r.statut === "ALERTE");

export default function AlertBanner() {
  const [dismissed, setDismissed] = useState<string[]>([]);
  const active = alerteLinks.filter(r => !dismissed.includes(r.liaison));

  if (active.length === 0) return null;

  const latest = active[0];

  return (
    <div className="mx-6 mt-4 rounded-xl px-4 py-3 flex items-center justify-between gap-4"
      style={{ background: "rgba(239,68,68,0.07)", border: "1px solid rgba(239,68,68,0.3)" }}>
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
          style={{ background: "rgba(239,68,68,0.15)" }}>
          <AlertTriangle size={15} style={{ color: "#ef4444" }} />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold uppercase tracking-wide" style={{ color: "#ef4444" }}>
              ⚠ ALERTE CONGESTION
            </span>
            <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded"
              style={{ background: "rgba(239,68,68,0.15)", color: "#fca5a5" }}>
              {latest.liaison}
            </span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded"
              style={{ background: "rgba(255,102,0,0.15)", color: "#FF8C00" }}>
              Orange Tunisie NOC
            </span>
          </div>
          <p className="text-sm font-medium mt-0.5 truncate" style={{ color: "#fca5a5" }}>
            Pic à {latest.max_pct}% utilisation · {latest.heure_max} · {latest.h_alerte}h en zone alerte sur 24h
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        {active.length > 1 && (
          <span className="text-xs" style={{ color: "#555" }}>+{active.length - 1} liaison(s)</span>
        )}
        <button className="text-xs px-3 py-1.5 rounded-lg font-medium flex items-center gap-1"
          style={{ background: "rgba(239,68,68,0.15)", color: "#fca5a5" }}>
          Voir <ChevronRight size={12} />
        </button>
        <button onClick={() => setDismissed(prev => [...prev, latest.liaison])}
          className="p-1 transition-all" style={{ color: "#555" }}>
          <X size={14} />
        </button>
      </div>
    </div>
  );
}
