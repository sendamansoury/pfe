import { useMemo, useState, useEffect } from "react";
import { AlertTriangle, X } from "lucide-react";
import { useData, type LSTMForecastPredictionRow } from "../context/DataContext";
import { ALL_LINKS } from "../data/realData";

function sameLink(a: string, b: string): boolean {
  const norm = (s: string) => {
    const nodes = (s.match(/GAB_?\d{4}/g) ?? []).map(n => n.replace(/^GAB_?/, "GAB_"));
    return nodes.length >= 2 ? `${nodes[0]}→${nodes[1]}` : s.trim();
  };
  return norm(a) === norm(b);
}

function classifyPct(v: number, p90: number): string {
  if (p90 <= 0) return "Normal";
  const r = v / p90;
  if (r < 1.00) return "Normal";
  if (r < 1.10) return "Attention";
  if (r < 1.25) return "Alerte";
  return "Critique";
}

interface CongestionAlert {
  model: string;
  link: string;
  direction?: string;
  congestion: "Alerte" | "Critique";
  pct: number;
}

export default function AlertBanner() {
  const { predictions, forecastSeries, lstmForecastAlerts, lstmForecastPredictions, trafficHourly } = useData();
  const [dismissed, setDismissed] = useState(false);
  const [visible, setVisible] = useState(false);

  const trafficP90 = useMemo(() => {
    const p = (arr: number[]) => arr.length ? [...arr].sort((a, b) => a - b)[Math.floor(arr.length * 0.9)] : 0;
    const map: Record<string, { in: number; out: number }> = {};
    ALL_LINKS.forEach(lk => {
      const rows = trafficHourly.filter(r => sameLink(r.link, lk));
      map[lk] = { in: p(rows.map(r => r.inbound_mbps)), out: p(rows.map(r => r.outbound_mbps)) };
    });
    return map;
  }, [trafficHourly]);

  const congestionAlerts: CongestionAlert[] = useMemo(() => {
    const alerts: CongestionAlert[] = [];

    predictions
      .filter(p => p.congestion === "Alerte" || p.congestion === "Critique")
      .forEach(p => alerts.push({
        model: "Prophet", link: p.link ?? "", direction: p.direction,
        congestion: p.congestion as "Alerte" | "Critique", pct: p.pct_p90 ?? 0,
      }));

    (["ARIMA", "SARIMA"] as const).forEach(modelName => {
      ALL_LINKS.forEach(lk => {
        const rows = forecastSeries.filter(r => r.model_name === modelName && sameLink(r.link, lk));
        if (!rows.length) return;
        const tsKey = (r: any) => `${String(r.date ?? "").trim()}|${String(r.hour ?? "").trim()}`;
        const last24Set = new Set([...new Set(rows.map(tsKey))].sort().slice(-24));
        const fb    = trafficP90[lk] ?? { in: 0, out: 0 };
        const fbIn  = rows.find(r => r.p90 != null && (r.direction === "Inbound" || !r.direction))?.p90 ?? fb.in;
        const fbOut = rows.find(r => r.p90 != null && r.direction === "Outbound")?.p90 ?? fb.out;
        rows.filter(r => last24Set.has(tsKey(r))).forEach(r => {
          const p90Val = r.p90 ?? (r.direction === "Outbound" ? fbOut : fbIn);
          const cong   = classifyPct(r.forecast_mbps, p90Val);
          if (cong === "Alerte" || cong === "Critique")
            alerts.push({ model: modelName, link: lk, direction: r.direction, congestion: cong, pct: p90Val > 0 ? (r.forecast_mbps / p90Val) * 100 : 0 });
        });
      });
    });

    ALL_LINKS.forEach(lk => {
      const preds = (lstmForecastPredictions as LSTMForecastPredictionRow[]).filter(r => sameLink(r.link, lk));
      if (!preds.length) return;
      const tsKey = (r: any) => `${String(r.date ?? "").trim()}|${String(r.hour ?? "").trim()}`;
      const last24Set = new Set([...new Set(preds.map(tsKey))].sort().slice(-24));
      const fb    = trafficP90[lk] ?? { in: 0, out: 0 };
      const thrIn  = lstmForecastAlerts.find(r => sameLink(r.link, lk) && r.direction === "Inbound")?.threshold_mbps ?? fb.in;
      const thrOut = lstmForecastAlerts.find(r => sameLink(r.link, lk) && r.direction === "Outbound")?.threshold_mbps ?? fb.out;
      preds.filter(r => last24Set.has(tsKey(r))).forEach(r => {
        const thr  = r.direction === "Inbound" ? thrIn : thrOut;
        const cong = classifyPct(r.predicted_mbps, thr);
        if (cong === "Alerte" || cong === "Critique")
          alerts.push({ model: "LSTM", link: lk, direction: r.direction, congestion: cong, pct: thr > 0 ? (r.predicted_mbps / thr) * 100 : 0 });
      });
    });

    const deduped = new Map<string, CongestionAlert>();
    alerts.forEach(a => {
      const key = `${a.model}|${a.link}|${a.direction ?? ""}`;
      const ex = deduped.get(key);
      if (!ex || a.congestion === "Critique" || a.pct > ex.pct) deduped.set(key, a);
    });

    return Array.from(deduped.values()).sort((a, b) => {
      if (a.congestion !== b.congestion) return a.congestion === "Critique" ? -1 : 1;
      return b.pct - a.pct;
    });
  }, [predictions, forecastSeries, lstmForecastAlerts, lstmForecastPredictions, trafficP90]);

  // Apparaît 1s après le chargement
  useEffect(() => {
    if (congestionAlerts.length === 0) return;
    const t = setTimeout(() => setVisible(true), 1000);
    return () => clearTimeout(t);
  }, [congestionAlerts.length]);

  if (congestionAlerts.length === 0 || dismissed || !visible) return null;

  const top = congestionAlerts[0];
  const isCritique = top.congestion === "Critique";
  const color  = isCritique ? "#dc2626" : "#ef4444";
  const others = congestionAlerts.length - 1;

  return (
    <div
      className="fixed bottom-5 right-5 z-50 rounded-xl shadow-2xl"
      style={{
        width: 340,
        background: isCritique ? "rgba(20,6,6,0.97)" : "rgba(18,8,8,0.97)",
        border: `1px solid ${color}55`,
        boxShadow: `0 8px 32px rgba(0,0,0,0.6), 0 0 0 1px ${color}22`,
        backdropFilter: "blur(12px)",
      }}
    >
      {/* Top bar */}
      <div className="flex items-center justify-between px-4 py-2.5 rounded-t-xl"
        style={{ background: `${color}18`, borderBottom: `1px solid ${color}30` }}>
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: color }} />
          <span className="text-xs font-extrabold uppercase tracking-widest" style={{ color }}>
            {isCritique ? "Congestion Critique" : "Alerte Congestion"}
          </span>
        </div>
        <button onClick={() => setDismissed(true)} style={{ color: "#555" }}
          onMouseEnter={e => (e.currentTarget.style.color = "#aaa")}
          onMouseLeave={e => (e.currentTarget.style.color = "#555")}>
          <X size={14} />
        </button>
      </div>

      {/* Body */}
      <div className="px-4 py-3 space-y-2">
        {/* Main alert */}
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5"
            style={{ background: `${color}20` }}>
            <AlertTriangle size={15} style={{ color }} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold leading-tight" style={{ color: "#f5f5f5" }}>
              {top.link}
            </p>
            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
              <span className="text-xs px-2 py-0.5 rounded-full font-semibold"
                style={{ background: "rgba(255,102,0,0.15)", color: "#FF8C00" }}>
                {top.model}
              </span>
              {top.direction && (
                <span className="text-xs px-2 py-0.5 rounded-full"
                  style={{ background: "#1a1a1a", color: "#666", border: "1px solid #2a2a2a" }}>
                  {top.direction}
                </span>
              )}
              <span className="text-xs font-bold px-2 py-0.5 rounded-full"
                style={{ background: `${color}18`, color }}>
                {top.pct.toFixed(1)}% P90
              </span>
            </div>
          </div>
        </div>

        {/* Others */}
        {others > 0 && (
          <p className="text-xs pt-1" style={{ color: "#555", borderTop: `1px solid #1e1e1e` }}>
            + {others} autre{others > 1 ? "s" : ""} liaison{others > 1 ? "s" : ""} en congestion
          </p>
        )}
      </div>
    </div>
  );
}
