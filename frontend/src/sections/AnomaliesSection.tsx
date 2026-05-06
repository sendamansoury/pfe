import { useMemo, useState } from "react";
import {
  AlertTriangle, Bell, Brain, Sigma, ShieldAlert, Activity,
  TrendingUp, BarChart2, Waves, ChevronDown, ChevronUp, Clock,
} from "lucide-react";
import { ALL_LINKS, type LinkName } from "../data/realData";
import { useData, type LSTMForecastPredictionRow } from "../context/DataContext";

// ── Model configs ─────────────────────────────────────────────────────────────

const DETECTION_MODELS = [
  { id: "Z-Score",          color: "#22c55e", Icon: Sigma      },
  { id: "Isolation Forest", color: "#06b6d4", Icon: ShieldAlert },
  { id: "Autoencoder",      color: "#FF6600", Icon: Activity   },
  { id: "LSTM Autoencoder", color: "#8b5cf6", Icon: Brain      },
] as const;

const PREDICTION_MODELS = [
  { id: "ARIMA",            color: "#22c55e", Icon: BarChart2  },
  { id: "SARIMA",           color: "#06b6d4", Icon: Waves      },
  { id: "Prophet",          color: "#f97316", Icon: TrendingUp },
  { id: "LSTM Forecasting", color: "#8b5cf6", Icon: Activity   },
] as const;

type DetModelId  = typeof DETECTION_MODELS[number]["id"];
type PredModelId = typeof PREDICTION_MODELS[number]["id"];

// ── Helpers ───────────────────────────────────────────────────────────────────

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

const CONG_COLOR: Record<string, string> = {
  Normal: "#22c55e", Attention: "#f97316", Alerte: "#ef4444", Critique: "#dc2626",
};

// ── Expandable detection alert card ──────────────────────────────────────────

const SEV_COLORS: Record<string, { bg: string; fg: string; border: string; halo: string }> = {
  Critique: { bg: "rgba(220,38,38,0.2)",   fg: "#dc2626", border: "rgba(220,38,38,0.4)",  halo: "rgba(220,38,38,0.15)" },
  Modere:   { bg: "rgba(249,115,22,0.2)",  fg: "#f97316", border: "rgba(249,115,22,0.4)", halo: "rgba(249,115,22,0.12)" },
  Faible:   { bg: "rgba(234,179,8,0.2)",   fg: "#eab308", border: "rgba(234,179,8,0.4)",  halo: "rgba(234,179,8,0.10)" },
};

const SEV_LABELS: Record<string, string> = {
  Critique: "Critique — Action immédiate requise",
  Modere:   "Modéré — Surveiller de près",
  Faible:   "Faible — Aucune action urgente",
};

function DetCard({ a }: { a: any }) {
  const [open, setOpen] = useState(false);
  const inMatch  = a.description?.match(/IN ([\d.]+) Mbps/);
  const outMatch = a.description?.match(/OUT ([\d.]+) Mbps/);
  const sev = SEV_COLORS[a.severity] ?? SEV_COLORS.Critique;
  return (
    <div className="rounded-xl overflow-hidden"
      style={{ background: sev.halo.replace("0.15", "0.07"), border: `1px solid ${sev.border.replace("0.4", "0.25")}` }}>
      <div className="px-4 py-3 flex items-start gap-3 cursor-pointer" onClick={() => setOpen(v => !v)}>
        <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5"
          style={{ background: sev.halo }}>
          <AlertTriangle size={14} style={{ color: sev.fg }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="text-xs font-bold font-mono" style={{ color: "#fca5a5" }}>
              {a.timestamp}
            </span>
            <span className="text-xs px-2 py-0.5 rounded-full font-bold"
              style={{ background: sev.bg, color: sev.fg, border: `1px solid ${sev.border}` }}>
              {a.severity ?? "Critique"}
            </span>
            {a.type && (
              <span className="text-xs px-2 py-0.5 rounded-full"
                style={{ background: "#111", color: "#888", border: "1px solid #222" }}>
                {a.type}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
            <span style={{ color: "#666" }}>Score : <span style={{ color: "#ef4444", fontFamily: "monospace" }}>{Number(a.score).toFixed(4)}</span></span>
            {inMatch && (
              <span className="font-mono font-semibold" style={{ color: "#6366f1" }}>
                ↓ {parseFloat(inMatch[1]).toFixed(2)} Mbps
              </span>
            )}
            {outMatch && (
              <span className="font-mono font-semibold" style={{ color: "#22c55e" }}>
                ↑ {parseFloat(outMatch[1]).toFixed(2)} Mbps
              </span>
            )}
            {!inMatch && !outMatch && a.description && (
              <span style={{ color: "#555" }}>{a.description}</span>
            )}
          </div>
        </div>
        <button className="flex-shrink-0 mt-1" style={{ color: "#444" }}>
          {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>
      {open && (
        <div className="px-4 pb-4 pt-0 ml-11 space-y-2">
          <div className="rounded-lg px-3 py-2.5" style={{ background: "#0f0f0f", border: "1px solid #1f1f1f" }}>
            <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-xs">
              <div>
                <span style={{ color: "#555" }}>Interface</span>
                <p className="font-mono font-bold mt-0.5" style={{ color: "#ccc" }}>{a.interface}</p>
              </div>
              <div>
                <span style={{ color: "#555" }}>Score anomalie</span>
                <p className="font-mono font-bold mt-0.5" style={{ color: "#ef4444" }}>{Number(a.score).toFixed(6)}</p>
              </div>
              <div>
                <span style={{ color: "#555" }}>Trafic IN (Inbound)</span>
                <p className="font-mono font-bold mt-0.5" style={{ color: "#6366f1" }}>
                  {inMatch ? `${parseFloat(inMatch[1]).toFixed(4)} Mbps` : "—"}
                </p>
              </div>
              <div>
                <span style={{ color: "#555" }}>Trafic OUT (Outbound)</span>
                <p className="font-mono font-bold mt-0.5" style={{ color: "#22c55e" }}>
                  {outMatch ? `${parseFloat(outMatch[1]).toFixed(4)} Mbps` : "—"}
                </p>
              </div>
              {a.device && (
                <div>
                  <span style={{ color: "#555" }}>Équipement</span>
                  <p className="font-mono font-bold mt-0.5" style={{ color: "#aaa" }}>{a.device}</p>
                </div>
              )}
              {a.type && (
                <div>
                  <span style={{ color: "#555" }}>Type d'anomalie</span>
                  <p className="font-bold mt-0.5" style={{ color: "#888" }}>{a.type}</p>
                </div>
              )}
              {a.status && (
                <div>
                  <span style={{ color: "#555" }}>Statut</span>
                  <p className="font-bold mt-0.5" style={{ color: a.status === "active" ? "#ef4444" : a.status === "investigating" ? "#f97316" : "#22c55e" }}>
                    {a.status}
                  </p>
                </div>
              )}
              <div className="col-span-2">
                <span style={{ color: "#555" }}>Sévérité</span>
                <p className="font-bold mt-0.5" style={{ color: sev.fg }}>{SEV_LABELS[a.severity] ?? SEV_LABELS.Critique}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Expandable prediction alert card ─────────────────────────────────────────

function PredCard({ row, predModel }: { row: any; predModel: string }) {
  const [open, setOpen] = useState(false);
  const color  = CONG_COLOR[row.congestion] ?? "#ef4444";
  const hour   = row.hour ?? (row.timestamp ? row.timestamp.slice(11, 16) : "—");
  const date   = row.date ?? (row.timestamp ? row.timestamp.slice(0, 10) : "—");
  const value  = row.forecast_mbps ?? row.yhat ?? row.predicted_mbps ?? row.real ?? 0;
  const p90    = row.p90 ?? 0;
  const pct    = row.pct_p90 ?? (p90 > 0 ? (value / p90) * 100 : 0);
  const dir    = row.direction ?? "—";
  const link   = row.link ?? "";
  return (
    <div className="rounded-xl overflow-hidden"
      style={{ background: `${color}0a`, border: `1px solid ${color}30` }}>
      <div className="px-4 py-3 flex items-start gap-3 cursor-pointer" onClick={() => setOpen(v => !v)}>
        <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5"
          style={{ background: `${color}18` }}>
          <TrendingUp size={14} style={{ color }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="text-xs font-bold font-mono" style={{ color: "#ddd" }}>
              {date} {hour}
            </span>
            <span className="text-xs px-2 py-0.5 rounded-full font-bold"
              style={{ background: `${color}20`, color, border: `1px solid ${color}45` }}>
              {row.congestion}
            </span>
            {dir !== "—" && (
              <span className="text-xs px-2 py-0.5 rounded-full"
                style={{ background: "#111", color: "#777", border: "1px solid #222" }}>
                {dir}
              </span>
            )}
            {link && (
              <span className="text-xs px-2 py-0.5 rounded-full font-mono"
                style={{ background: "#0d0d0d", color: "#555", border: "1px solid #1e1e1e" }}>
                {link}
              </span>
            )}
          </div>
          <p className="text-xs" style={{ color: "#666" }}>
            Trafic prédit : <span className="font-mono font-bold" style={{ color }}>{Number(value).toFixed(4)} Mbps</span>
            {p90 > 0 && <span className="ml-2" style={{ color: "#555" }}>· P90 = {Number(p90).toFixed(4)} · <span style={{ color }}>{pct.toFixed(1)}%</span></span>}
          </p>
        </div>
        <button className="flex-shrink-0 mt-1" style={{ color: "#444" }}>
          {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>
      {open && (
        <div className="px-4 pb-4 pt-0 ml-11">
          <div className="rounded-lg px-3 py-2.5" style={{ background: "#0f0f0f", border: "1px solid #1f1f1f" }}>
            <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-xs">
              <div>
                <span style={{ color: "#555" }}>Modèle</span>
                <p className="font-bold mt-0.5" style={{ color: "#ccc" }}>{predModel}</p>
              </div>
              <div>
                <span style={{ color: "#555" }}>Niveau congestion</span>
                <p className="font-bold mt-0.5" style={{ color }}>{row.congestion}</p>
              </div>
              <div>
                <span style={{ color: "#555" }}>Trafic prédit</span>
                <p className="font-mono font-bold mt-0.5" style={{ color }}>{Number(value).toFixed(4)} Mbps</p>
              </div>
              <div>
                <span style={{ color: "#555" }}>Seuil P90</span>
                <p className="font-mono font-bold mt-0.5" style={{ color: "#f97316" }}>{Number(p90).toFixed(4)} Mbps</p>
              </div>
              <div>
                <span style={{ color: "#555" }}>Utilisation</span>
                <p className="font-mono font-bold mt-0.5" style={{ color }}>{pct.toFixed(2)}%</p>
              </div>
              <div>
                <span style={{ color: "#555" }}>Direction</span>
                <p className="font-bold mt-0.5" style={{ color: "#ccc" }}>{dir}</p>
              </div>
              {(row.yhat_lower != null || row.ci_lower != null) && (
                <div className="col-span-2">
                  <span style={{ color: "#555" }}>Intervalle de confiance</span>
                  <p className="font-mono mt-0.5" style={{ color: "#777" }}>
                    [{Number(row.yhat_lower ?? row.ci_lower ?? 0).toFixed(4)} — {Number(row.yhat_upper ?? row.ci_upper ?? 0).toFixed(4)}] Mbps
                  </p>
                </div>
              )}
              <div className="col-span-2">
                <span style={{ color: "#555" }}>Action recommandée</span>
                <p className="mt-0.5" style={{ color: "#ccc" }}>
                  {row.congestion === "Critique"
                    ? "Redistribuer le trafic immédiatement. Alerter l'équipe NOC et préparer un plan de basculement."
                    : "Surveiller la liaison et préparer une redistribution avant l'heure de pointe."}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export default function AnomaliesSection() {
  const { anomalies, predictions, forecastSeries, lstmForecastAlerts, lstmForecastPredictions, trafficHourly } = useData();

  const [selDetModel,  setSelDetModel]  = useState<DetModelId>("LSTM Autoencoder");
  const [selPredModel, setSelPredModel] = useState<PredModelId>("Prophet");
  const [selLink,      setSelLink]      = useState<LinkName>("GAB_0012→GAB_0016");

  const detCfg  = DETECTION_MODELS.find(m => m.id === selDetModel)!;
  const predCfg = PREDICTION_MODELS.find(m => m.id === selPredModel)!;

  // ── Critical anomalies for detection ────────────────────────────────────────
  const criticalAnomalies = useMemo(() =>
    (anomalies as any[])
      .filter(a =>
        a.model === selDetModel &&
        sameLink(a.interface ?? "", selLink) &&
        a.severity === "Critique"
      )
      .sort((a, b) => Number(b.score) - Number(a.score)),
    [anomalies, selDetModel, selLink]
  );

  // ── Per-link p90 map from historical traffic (all links, fallback for ARIMA) ──
  const allTrafficP90 = useMemo(() => {
    const p = (arr: number[]) => arr.length ? [...arr].sort((a, b) => a - b)[Math.floor(arr.length * 0.9)] : 0;
    const map: Record<string, { in: number; out: number }> = {};
    ALL_LINKS.forEach(lk => {
      const rows = trafficHourly.filter(r => sameLink(r.link, lk));
      map[lk] = { in: p(rows.map(r => r.inbound_mbps)), out: p(rows.map(r => r.outbound_mbps)) };
    });
    return map;
  }, [trafficHourly]);

  // ── Alerte/Critique predictions — all links, last predicted window ────────────
  const { alerts: congestionAlerts, predDay } = useMemo(() => {
    // Prophet: all forecast rows in DB, all links
    if (selPredModel === "Prophet") {
      const alerts = predictions
        .filter(p => p.congestion === "Alerte" || p.congestion === "Critique")
        .sort((a, b) =>
          a.date !== b.date ? a.date.localeCompare(b.date) :
          a.hour !== b.hour ? a.hour.localeCompare(b.hour) :
          (a.link ?? "").localeCompare(b.link ?? "")
        );
      const dates = [...new Set(predictions.map(p => p.date))].sort();
      const label = dates.length > 1 ? `${dates[0]} → ${dates[dates.length - 1]}` : (dates[0] ?? "");
      return { alerts, predDay: label };
    }

    // ARIMA/SARIMA: last 24 unique timestamps per link, all links combined
    if (selPredModel === "ARIMA" || selPredModel === "SARIMA") {
      const allAlerts: any[] = [];
      let globalT0 = "", globalT1 = "";
      ALL_LINKS.forEach(lk => {
        const rows = forecastSeries.filter(r => r.model_name === selPredModel && sameLink(r.link, lk));
        if (!rows.length) return;
        const sortedTimes = [...new Set(rows.map(r => `${r.date}_${r.hour}`))].sort();
        const last24 = new Set(sortedTimes.slice(-24));
        const t0 = sortedTimes[sortedTimes.length - 24]?.slice(0, 10) ?? "";
        const t1 = sortedTimes[sortedTimes.length - 1]?.slice(0, 10) ?? "";
        if (!globalT0 || t0 < globalT0) globalT0 = t0;
        if (!globalT1 || t1 > globalT1) globalT1 = t1;
        const fallback = allTrafficP90[lk] ?? { in: 0, out: 0 };
        const fbIn  = rows.find(r => r.p90 != null && (r.direction === "Inbound"  || !r.direction))?.p90 ?? fallback.in;
        const fbOut = rows.find(r => r.p90 != null && r.direction === "Outbound")?.p90 ?? fbIn ?? fallback.out;
        rows
          .filter(r => last24.has(`${r.date}_${r.hour}`))
          .forEach(r => {
            const p90Val = r.p90 ?? (r.direction === "Outbound" ? fbOut : fbIn);
            const cong = classifyPct(r.forecast_mbps, p90Val);
            if (cong === "Alerte" || cong === "Critique") {
              allAlerts.push({ ...r, congestion: cong, pct_p90: p90Val > 0 ? (r.forecast_mbps / p90Val) * 100 : 0, p90: p90Val });
            }
          });
      });
      allAlerts.sort((a, b) => b.pct_p90 - a.pct_p90);
      return { alerts: allAlerts, predDay: globalT0 === globalT1 ? globalT1 : `${globalT0} → ${globalT1}` };
    }

    // LSTM Forecasting: last 24 unique timestamps per link, all links combined
    if (selPredModel === "LSTM Forecasting") {
      const allAlerts: any[] = [];
      let globalT0 = "", globalT1 = "";
      ALL_LINKS.forEach(lk => {
        const preds = (lstmForecastPredictions as LSTMForecastPredictionRow[]).filter(r => sameLink(r.link, lk));
        if (!preds.length) return;
        const sortedTimes = [...new Set(preds.map(r => `${r.date}_${r.hour}`))].sort();
        const last24 = new Set(sortedTimes.slice(-24));
        const t0 = sortedTimes[sortedTimes.length - 24]?.slice(0, 10) ?? "";
        const t1 = sortedTimes[sortedTimes.length - 1]?.slice(0, 10) ?? "";
        if (!globalT0 || t0 < globalT0) globalT0 = t0;
        if (!globalT1 || t1 > globalT1) globalT1 = t1;
        const meta  = lstmForecastAlerts.filter(r => sameLink(r.link, lk));
        const fallback = allTrafficP90[lk] ?? { in: 0, out: 0 };
        const thrIn  = meta.find(r => r.direction === "Inbound")?.threshold_mbps  ?? fallback.in;
        const thrOut = meta.find(r => r.direction === "Outbound")?.threshold_mbps ?? fallback.out;
        preds
          .filter(r => last24.has(`${r.date}_${r.hour}`))
          .forEach(r => {
            const thr  = r.direction === "Inbound" ? thrIn : thrOut;
            const cong = classifyPct(r.predicted_mbps, thr);
            if (cong === "Alerte" || cong === "Critique") {
              allAlerts.push({ ...r, congestion: cong, pct_p90: thr > 0 ? (r.predicted_mbps / thr) * 100 : 0, p90: thr });
            }
          });
      });
      allAlerts.sort((a, b) => b.pct_p90 - a.pct_p90);
      return { alerts: allAlerts, predDay: globalT0 === globalT1 ? globalT1 : `${globalT0} → ${globalT1}` };
    }

    return { alerts: [], predDay: "" };
  }, [selPredModel, predictions, forecastSeries, lstmForecastAlerts, lstmForecastPredictions, allTrafficP90]);

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-5">

      {/* ── 1. Detection model selector ─────────────────────────────────────── */}
      <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #222" }}>
        <p className="text-xs font-semibold uppercase tracking-wide mb-3" style={{ color: "#444" }}>
          Modèle de détection
        </p>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {DETECTION_MODELS.map(m => {
            const active = selDetModel === m.id;
            return (
              <button key={m.id} onClick={() => setSelDetModel(m.id)}
                className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl transition-all text-left"
                style={active
                  ? { background: `${m.color}15`, border: `1px solid ${m.color}50`, boxShadow: `0 0 14px ${m.color}15` }
                  : { background: "#0d0d0d", border: "1px solid #1e1e1e" }}>
                <div className="w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0"
                  style={{ background: active ? `${m.color}22` : "#1a1a1a" }}>
                  <m.Icon size={13} style={{ color: active ? m.color : "#555" }} />
                </div>
                <span className="text-xs font-semibold leading-tight" style={{ color: active ? m.color : "#555" }}>
                  {m.id}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── 2. Prediction model selector ────────────────────────────────────── */}
      <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #222" }}>
        <p className="text-xs font-semibold uppercase tracking-wide mb-3" style={{ color: "#444" }}>
          Modèle de prédiction
        </p>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {PREDICTION_MODELS.map(m => {
            const active = selPredModel === m.id;
            return (
              <button key={m.id} onClick={() => setSelPredModel(m.id)}
                className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl transition-all text-left"
                style={active
                  ? { background: `${m.color}15`, border: `1px solid ${m.color}50`, boxShadow: `0 0 14px ${m.color}15` }
                  : { background: "#0d0d0d", border: "1px solid #1e1e1e" }}>
                <div className="w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0"
                  style={{ background: active ? `${m.color}22` : "#1a1a1a" }}>
                  <m.Icon size={13} style={{ color: active ? m.color : "#555" }} />
                </div>
                <span className="text-xs font-semibold leading-tight" style={{ color: active ? m.color : "#555" }}>
                  {m.id}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── 3. Liaison selector ─────────────────────────────────────────────── */}
      <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #222" }}>
        <p className="text-xs font-semibold uppercase tracking-wide mb-3" style={{ color: "#444" }}>
          Liaison
        </p>
        <div className="flex flex-wrap gap-2">
          {ALL_LINKS.map(link => {
            const active = selLink === link;
            return (
              <button key={link} onClick={() => setSelLink(link as LinkName)}
                className="text-xs px-3 py-1.5 rounded-lg font-mono font-semibold transition-all"
                style={active
                  ? { background: "#FF660020", color: "#FF6600", border: "1px solid #FF660050" }
                  : { background: "#111", color: "#555", border: "1px solid #1e1e1e" }}>
                {link}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── 4. Two-column alerts ────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">

        {/* Detection alerts */}
        <div className="rounded-2xl overflow-hidden" style={{ background: "#141414", border: "1px solid #222" }}>
          <div className="px-5 py-4" style={{ borderBottom: "1px solid #1a1a1a" }}>
            <div className="flex items-center gap-2 mb-1">
              <div className="w-6 h-6 rounded-lg flex items-center justify-center"
                style={{ background: `${detCfg.color}20` }}>
                <detCfg.Icon size={13} style={{ color: detCfg.color }} />
              </div>
              <p className="text-sm font-bold" style={{ color: detCfg.color }}>
                Anomalies Critiques — {selDetModel}
              </p>
            </div>
            <p className="text-xs" style={{ color: "#444" }}>
              {selLink} · <span style={{ color: "#dc2626" }}>{criticalAnomalies.length}</span> anomalie{criticalAnomalies.length !== 1 ? "s" : ""} critique{criticalAnomalies.length !== 1 ? "s" : ""}
            </p>
          </div>

          <div className="p-4">
            {criticalAnomalies.length === 0 ? (
              <div className="py-10 flex flex-col items-center gap-2">
                <Bell size={28} style={{ color: "#333" }} />
                <p className="text-sm" style={{ color: "#444" }}>Aucune anomalie critique</p>
                <p className="text-xs" style={{ color: "#333" }}>
                  {selDetModel} · {selLink}
                </p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
                {criticalAnomalies.map((a: any) => (
                  <DetCard key={a.id ?? a.timestamp} a={a} />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Prediction alerts */}
        <div className="rounded-2xl overflow-hidden" style={{ background: "#141414", border: "1px solid #222" }}>
          <div className="px-5 py-4" style={{ borderBottom: "1px solid #1a1a1a" }}>
            <div className="flex items-center gap-2 mb-1">
              <div className="w-6 h-6 rounded-lg flex items-center justify-center"
                style={{ background: `${predCfg.color}20` }}>
                <predCfg.Icon size={13} style={{ color: predCfg.color }} />
              </div>
              <p className="text-sm font-bold" style={{ color: predCfg.color }}>
                Congestion Alerte/Critique — {selPredModel}
              </p>
            </div>
            <p className="text-xs" style={{ color: "#444" }}>
              Toutes liaisons{predDay && <span style={{ color: "#888" }}> · 📅 {predDay}</span>} · <span style={{ color: "#ef4444" }}>{congestionAlerts.length}</span> heure{congestionAlerts.length !== 1 ? "s" : ""} en dépassement seuil
            </p>
          </div>

          <div className="p-4">
            {congestionAlerts.length === 0 ? (
              <div className="py-10 flex flex-col items-center gap-2">
                <Clock size={28} style={{ color: "#333" }} />
                <p className="text-sm" style={{ color: "#444" }}>Aucune congestion Alerte / Critique</p>
                <p className="text-xs" style={{ color: "#333" }}>
                  {selPredModel} · toutes liaisons{predDay && ` · ${predDay}`}
                </p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
                {congestionAlerts.map((row: any, i: number) => (
                  <PredCard key={`${row.date ?? ""}-${row.hour ?? ""}-${row.direction ?? ""}-${i}`} row={row} predModel={selPredModel} />
                ))}
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
