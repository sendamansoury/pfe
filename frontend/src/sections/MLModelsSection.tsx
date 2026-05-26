import { useMemo, useState } from "react";
import { Brain, ShieldAlert, Activity, Sigma, AlertTriangle } from "lucide-react";
import {
  ComposedChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer,
} from "recharts";
import { ALL_LINKS } from "../data/realData";
import { useData } from "../context/DataContext";

// ── Model definitions ─────────────────────────────────────────────────────────

const MODELS = [
  {
    id: "Z-Score",
    color: "#22c55e",
    Icon: Sigma,
    description: "Z-Score adaptatif avec fenêtre glissante de 12 pas — combine scores statiques, rolling et détection de pics/chutes.",
    params: [
      ["Seuil",          "3.0 σ (adaptatif)"],
      ["Fenêtre rolling","12 pas"],
      ["Score composite","Rolling max + spike + drop"],
      ["Features",       "in_rate, out_rate, multicast"],
      ["Total anomalies","24 / 20 432  (0.12 %)"],
    ],
  },
  {
    id: "Isolation Forest",
    color: "#06b6d4",
    Icon: ShieldAlert,
    description: "Forêt d'isolation ensembliste de 600 arbres — isole les points anormaux par coupures récursives aléatoires.",
    params: [
      ["Estimateurs",    "600 arbres d'isolation"],
      ["Contamination",  "Auto (adaptatif)"],
      ["Features",       "11 (trafic + dérivés + logs)"],
      ["Méthode",        "Score d'isolation composite"],
      ["Total anomalies","17 / 20 432  (0.08 %)"],
    ],
  },
  {
    id: "Autoencoder",
    color: "#FF6600",
    Icon: Activity,
    description: "Autoencoder dense (MLP) multi-features — reconstruction MSE pour identifier les déviations du trafic normal.",
    params: [
      ["Architecture",   "Dense 64→32→16→32→64"],
      ["Features",       "7 (in_log, out_log, mcast×2, discard×2, avail)"],
      ["Méthode",        "MSE de reconstruction"],
      ["Total anomalies","26 / 20 432  (0.13 %)"],
    ],
  },
  {
    id: "LSTM Autoencoder",
    color: "#8b5cf6",
    Icon: Brain,
    description: "Réseau LSTM encodeur-décodeur — détection par erreur de reconstruction sur séquences de 12 pas (1 h glissante).",
    params: [
      ["Architecture",   "LSTM 128 → 64 → 64 → 128"],
      ["Features",       "7 (in/out, mcast×2, discard×2, avail)"],
      ["Séquence",       "12 pas · 5 min · 1 h"],
      ["Méthode",        "Erreur de reconstruction"],
      ["Total anomalies","250 / 20 432  (1.22 %)"],
    ],
  },
] as const;

// ── Anomaly classification categories (matching notebook output types) ────────

const CATEGORIES = [
  { key: "Congestion",         color: "#dc2626", icon: "⚡" },
  { key: "Pic Critique",       color: "#ef4444", icon: "▲▲" },
  { key: "Pic Modere",         color: "#f97316", icon: "▲"  },
  { key: "Pic Mineur",         color: "#eab308", icon: "▲"  },
  { key: "Chute Critique",     color: "#8b5cf6", icon: "▼▼" },
  { key: "Chute Moderee",      color: "#6366f1", icon: "▼"  },
  { key: "Chute Mineure",      color: "#06b6d4", icon: "▼"  },
  { key: "Anomalie Critique",  color: "#dc2626", icon: "≈≈" },
  { key: "Anomalie Moderee",   color: "#a78bfa", icon: "≈"  },
  { key: "Anomalie Mineure",   color: "#444",    icon: "≈"  },
  { key: "Bruit Z-Score",      color: "#22c55e", icon: "~"  },
  { key: "Perte Paquets",      color: "#dc2626", icon: "✕"  },
] as const;

// ── Helpers ───────────────────────────────────────────────────────────────────

function shortDate(d: string) {
  const p = d.split("-");
  return `${p[2]}/${p[1]}`;
}

function normalizeType(t: string): string {
  if (!t) return "Inconnu";
  // Known notebook types — return as-is
  const KNOWN = [
    "Congestion", "Bruit Z-Score", "Perte Paquets",
    "Chute Critique", "Chute Moderee", "Chute Mineure",
    "Pic Critique",   "Pic Modere",   "Pic Mineur",
    "Anomalie Critique", "Anomalie Moderee", "Anomalie Mineure",
  ];
  if (KNOWN.includes(t)) return t;
  // Normalise by content for legacy / unexpected values
  if (t.includes("Critique")) {
    if (t.includes("Pic"))     return "Pic Critique";
    if (t.includes("Chute"))   return "Chute Critique";
    return "Anomalie Critique";
  }
  if (t.includes("Modere") || t.includes("Moderee")) {
    if (t.includes("Pic"))     return "Pic Modere";
    if (t.includes("Chute"))   return "Chute Moderee";
    return "Anomalie Moderee";
  }
  if (t.includes("Mineur") || t.includes("Mineure")) {
    if (t.includes("Pic"))     return "Pic Mineur";
    if (t.includes("Chute"))   return "Chute Mineure";
    return "Anomalie Mineure";
  }
  return t;
}

function sevColor(sev: string): string {
  if (sev === "Critique") return "#dc2626";
  if (sev === "Modere")   return "#f97316";
  if (sev === "Faible")   return "#eab308";
  return "#6366f1";
}

function sevLabel(sev: string): string {
  if (sev === "Critique") return "Critique";
  if (sev === "Modere")   return "Modéré";
  if (sev === "Faible")   return "Faible";
  return sev || "Normal";
}

// ── Custom tooltip ─────────────────────────────────────────────────────────────

const ChartTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  const inV    = payload.find((p: any) => p.dataKey === "inbound_mbps");
  const outV   = payload.find((p: any) => p.dataKey === "outbound_mbps");
  const affects = payload[0]?.payload?.anomalyAffects as string | null;
  const isAnom  = affects != null;
  const type   = payload[0]?.payload?.anomalyType;
  const sev    = payload[0]?.payload?.anomalySeverity;
  const featLabel = affects === "IN" ? "Trafic IN" : affects === "OUT" ? "Trafic OUT" : "IN + OUT";
  return (
    <div className="rounded-xl p-3 shadow-2xl"
      style={{ background: "#111", border: `1px solid ${isAnom ? "#dc2626" : "#222"}`, minWidth: 185 }}>
      <p className="text-xs font-semibold mb-2" style={{ color: "#555" }}>{label}</p>
      {isAnom && (
        <div className="mb-2 px-2 py-1.5 rounded-lg"
          style={{ background: "rgba(220,38,38,0.1)", border: "1px solid rgba(220,38,38,0.2)" }}>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: sevColor(sev) }} />
            <span className="text-xs font-bold" style={{ color: sevColor(sev) }}>
              ⚠ {normalizeType(type)} — {sevLabel(sev)}
            </span>
          </div>
          <p className="text-xs mt-1 ml-4" style={{ color: "#888" }}>Feature : <span style={{ color: affects === "IN" ? "#6366f1" : affects === "OUT" ? "#22c55e" : "#f97316" }}>{featLabel}</span></p>
        </div>
      )}
      {inV && (
        <div className="flex items-center justify-between gap-4 text-xs mb-1">
          <span style={{ color: "#666" }}>Trafic IN</span>
          <span className="font-mono font-bold" style={{ color: "#6366f1" }}>
            {Number(inV.value).toFixed(4)} Mbps
          </span>
        </div>
      )}
      {outV && (
        <div className="flex items-center justify-between gap-4 text-xs">
          <span style={{ color: "#666" }}>Trafic OUT</span>
          <span className="font-mono font-bold" style={{ color: "#22c55e" }}>
            {Number(outV.value).toFixed(4)} Mbps
          </span>
        </div>
      )}
    </div>
  );
};

// ── Component ─────────────────────────────────────────────────────────────────

export default function MLModelsSection() {
  const { lstmAnomalies, autoencoderResults, trafficHourly } = useData();
  const anomalies = (useData().anomalies as any[]);

  const [selectedModelId, setSelectedModelId] = useState<string>("LSTM Autoencoder");
  const [selectedLink,    setSelectedLink]    = useState<string>(ALL_LINKS[0]);

  const modelCfg = MODELS.find(m => m.id === selectedModelId) ?? MODELS[0];

  // Anomalies filtered for this model + link
  const filteredAnomalies = useMemo(() =>
    anomalies
      .filter((a: any) => a.model === selectedModelId && a.interface === selectedLink)
      .sort((a: any, b: any) => a.timestamp.localeCompare(b.timestamp)),
    [anomalies, selectedModelId, selectedLink]
  );

  // Mean + std for IN and OUT — per-hour mean (same time slot across all days)
  const trafficStats = useMemo(() => {
    const rows = trafficHourly.filter(r => r.link === selectedLink);
    if (rows.length === 0) return { hourlyMeans: new Map<string, { meanIn: number; meanOut: number }>(), meanIn: 1, stdIn: 1, meanOut: 1, stdOut: 1 };
    const meanIn  = rows.reduce((s, r) => s + r.inbound_mbps,  0) / rows.length;
    const meanOut = rows.reduce((s, r) => s + r.outbound_mbps, 0) / rows.length;
    const stdIn   = Math.sqrt(rows.reduce((s, r) => s + (r.inbound_mbps  - meanIn)  ** 2, 0) / rows.length) || 1;
    const stdOut  = Math.sqrt(rows.reduce((s, r) => s + (r.outbound_mbps - meanOut) ** 2, 0) / rows.length) || 1;
    const hourlyMeans = new Map<string, { meanIn: number; meanOut: number }>();
    for (let h = 0; h < 24; h++) {
      const hStr = String(h).padStart(2, "0") + ":00";
      const hr = rows.filter(r => r.hour === hStr);
      if (hr.length > 0) hourlyMeans.set(hStr, {
        meanIn:  hr.reduce((s, r) => s + r.inbound_mbps,  0) / hr.length,
        meanOut: hr.reduce((s, r) => s + r.outbound_mbps, 0) / hr.length,
      });
    }
    return { hourlyMeans, meanIn, stdIn, meanOut, stdOut };
  }, [trafficHourly, selectedLink]);

  // Map (date_hour) → best anomaly with feature attribution (IN / OUT / BOTH)
  const anomalyMap = useMemo(() => {
    const m = new Map<string, { type: string; severity: string; score: number; affectsIn: boolean; affectsOut: boolean }>();
    filteredAnomalies.forEach((a: any) => {
      const date = a.timestamp.slice(0, 10);
      const hour = `${a.timestamp.slice(11, 13)}:00`;
      const key  = `${date}_${hour}`;
      if (!m.has(key) || m.get(key)!.score < a.score) {
        const inMatch  = a.description?.match(/IN ([\d.]+) Mbps/);
        const outMatch = a.description?.match(/OUT ([\d.]+) Mbps/);
        const inVal  = inMatch  ? parseFloat(inMatch[1])  : null;
        const outVal = outMatch ? parseFloat(outMatch[1]) : null;
        const hKey   = a.timestamp.slice(11, 13) + ":00";
        const hMean  = trafficStats.hourlyMeans.get(hKey);
        const refIn  = hMean?.meanIn  ?? trafficStats.meanIn;
        const refOut = hMean?.meanOut ?? trafficStats.meanOut;
        const devIn  = inVal  != null ? Math.abs(inVal  - refIn)  / trafficStats.stdIn  : 0;
        const devOut = outVal != null ? Math.abs(outVal - refOut) / trafficStats.stdOut : 0;
        let affectsIn = true, affectsOut = true;
        if (devIn > 0 && devOut > 0) {
          if      (devIn  > devOut * 1.5) { affectsIn = true;  affectsOut = false; }
          else if (devOut > devIn  * 1.5) { affectsIn = false; affectsOut = true;  }
        } else if (devIn  > 0) { affectsIn = true;  affectsOut = false; }
          else if (devOut > 0) { affectsIn = false; affectsOut = true;  }
        m.set(key, { type: a.type, severity: a.severity, score: a.score, affectsIn, affectsOut });
      }
    });
    return m;
  }, [filteredAnomalies, trafficStats]);

  // Chart data: traffic + anomaly overlay markers (only critical anomalies shown on graph)
  const chartData = useMemo(() =>
    trafficHourly
      .filter(r => r.link === selectedLink)
      .sort((a, b) => {
        const c = a.date.localeCompare(b.date);
        return c !== 0 ? c : a.hour.localeCompare(b.hour);
      })
      .map(r => {
        const key  = `${r.date}_${r.hour}`;
        const anom = anomalyMap.get(key);
        const isCritical = anom?.severity === "Critique";
        return {
          label:           `${shortDate(r.date)} ${r.hour}`,
          date:            r.date,
          inbound_mbps:    r.inbound_mbps,
          outbound_mbps:   r.outbound_mbps,
          dotIn:           (anom && isCritical && anom.affectsIn)  ? r.inbound_mbps  : null,
          dotOut:          (anom && isCritical && anom.affectsOut) ? r.outbound_mbps : null,
          anomalyType:     anom?.type     ?? null,
          anomalySeverity: anom?.severity ?? null,
          anomalyAffects:  anom && isCritical
            ? (anom.affectsIn && anom.affectsOut ? "BOTH" : anom.affectsIn ? "IN" : "OUT")
            : null,
        };
      }),
    [trafficHourly, selectedLink, anomalyMap]
  );

  const allDates = useMemo(() => {
    const s = new Set(chartData.map(r => r.date));
    return [...s].filter(Boolean).sort();
  }, [chartData]);

  const tickInterval = allDates.length > 0
    ? Math.max(1, Math.floor(chartData.length / allDates.length) - 1) : 0;

  const tickFormatter = (lbl: string) => {
    const h = lbl.slice(-5);
    return (h === "07:00" || h === "08:00") ? lbl.slice(0, 5) : "";
  };

  const periodLabel = allDates.length > 0
    ? `${shortDate(allDates[0])} → ${shortDate(allDates[allDates.length - 1])} (${allDates.length} jours)`
    : "—";

  // Classification counts
  const classifCounts = useMemo(() => {
    const c: Record<string, number> = {};
    filteredAnomalies.forEach((a: any) => {
      const cat = normalizeType(a.type);
      c[cat] = (c[cat] || 0) + 1;
    });
    return c;
  }, [filteredAnomalies]);

  // Severity counts (French labels matching notebook output)
  const sevCounts = useMemo(() => {
    const c = { Critique: 0, Modere: 0, Faible: 0 };
    filteredAnomalies.forEach((a: any) => {
      if (a.severity in c) (c as any)[a.severity]++;
    });
    return c;
  }, [filteredAnomalies]);

  // Isolation Forest adaptive thresholds per liaison (Q99 + 0.5×IQR, bornes [0.88, 0.97])
  const IF_THRESHOLDS: Record<string, number> = {
    "GAB_0012→GAB_0016": 0.880,
    "GAB_0012→GAB_0027": 0.897,
    "GAB_0016→GAB_0012": 0.940,
    "GAB_0016→GAB_0027": 0.946,
    "GAB_0027→GAB_0012": 0.954,
    "GAB_0027→GAB_0016": 0.970,
  };

  // Per-link threshold
  const modelThreshold = useMemo(() => {
    if (selectedModelId === "LSTM Autoencoder") {
      const info = lstmAnomalies.find(r => r.link === selectedLink);
      return info ? info.threshold.toFixed(6) : "—";
    }
    if (selectedModelId === "Autoencoder") {
      const info = autoencoderResults.find(r => r.link === selectedLink);
      return info ? `MSE ${info.mse_threshold.toFixed(8)}` : "—";
    }
    if (selectedModelId === "Z-Score") return "3.0 σ";
    if (selectedModelId === "Isolation Forest") {
      const t = IF_THRESHOLDS[selectedLink];
      return t != null ? t.toFixed(3) : "—";
    }
    return "—";
  }, [selectedModelId, selectedLink, lstmAnomalies, autoencoderResults]);

  return (
    <div className="space-y-5">

      {/* ── 1. Model selector ─────────────────────────────────────────────────── */}
      <div className="rounded-2xl p-5" style={{ background: "#141414", border: "1px solid #222" }}>
        <p className="text-sm font-semibold mb-4" style={{ color: "#666" }}>
          Sélectionner le modèle de détection
        </p>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {MODELS.map(m => {
            const active = selectedModelId === m.id;
            return (
              <button key={m.id} onClick={() => setSelectedModelId(m.id)}
                className="flex flex-col gap-2.5 p-4 rounded-xl transition-all text-left"
                style={active
                  ? { background: `${m.color}12`, border: `1px solid ${m.color}55`, boxShadow: `0 0 20px ${m.color}15` }
                  : { background: "#0d0d0d", border: "1px solid #1e1e1e" }}>
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg flex items-center justify-center"
                    style={{ background: active ? `${m.color}22` : "#1a1a1a" }}>
                    <m.Icon size={14} style={{ color: active ? m.color : "#555" }} />
                  </div>
                  <span className="text-xs font-bold leading-tight" style={{ color: active ? m.color : "#555" }}>
                    {m.id}
                  </span>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: active ? "#666" : "#333" }}>
                  {m.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── 2. Link selector + stats bar ──────────────────────────────────────── */}
      <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #222" }}>
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <span className="text-xs font-semibold" style={{ color: "#555" }}>Liaison :</span>
          {ALL_LINKS.map(l => {
            const active = l === selectedLink;
            return (
              <button key={l} onClick={() => setSelectedLink(l)}
                className="text-xs px-3 py-1.5 rounded-lg font-mono font-semibold transition-all"
                style={active
                  ? { background: `${modelCfg.color}20`, color: modelCfg.color, border: `1px solid ${modelCfg.color}50` }
                  : { background: "#111", color: "#555", border: "1px solid #1e1e1e" }}>
                {l}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg"
            style={{ background: "rgba(239,68,68,0.07)", border: "1px solid rgba(239,68,68,0.2)" }}>
            <AlertTriangle size={12} style={{ color: "#ef4444" }} />
            <span className="text-xs font-bold" style={{ color: "#ef4444" }}>{filteredAnomalies.length}</span>
            <span className="text-xs" style={{ color: "#555" }}>anomalies</span>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg"
            style={{ background: "rgba(220,38,38,0.07)", border: `1px solid ${sevCounts.Critique > 0 ? "rgba(220,38,38,0.3)" : "rgba(220,38,38,0.1)"}` }}>
            <span className="w-2 h-2 rounded-full" style={{ background: "#dc2626", opacity: sevCounts.Critique > 0 ? 1 : 0.4 }} />
            <span className="text-xs font-bold" style={{ color: sevCounts.Critique > 0 ? "#dc2626" : "#555" }}>{sevCounts.Critique}</span>
            <span className="text-xs" style={{ color: "#555" }}>critiques</span>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg"
            style={{ background: "rgba(249,115,22,0.07)", border: `1px solid ${sevCounts.Modere > 0 ? "rgba(249,115,22,0.3)" : "rgba(249,115,22,0.1)"}` }}>
            <span className="w-2 h-2 rounded-full" style={{ background: "#f97316", opacity: sevCounts.Modere > 0 ? 1 : 0.4 }} />
            <span className="text-xs font-bold" style={{ color: sevCounts.Modere > 0 ? "#f97316" : "#555" }}>{sevCounts.Modere}</span>
            <span className="text-xs" style={{ color: "#555" }}>modérés</span>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg"
            style={{ background: "rgba(234,179,8,0.07)", border: `1px solid ${sevCounts.Faible > 0 ? "rgba(234,179,8,0.3)" : "rgba(234,179,8,0.1)"}` }}>
            <span className="w-2 h-2 rounded-full" style={{ background: "#eab308", opacity: sevCounts.Faible > 0 ? 1 : 0.4 }} />
            <span className="text-xs font-bold" style={{ color: sevCounts.Faible > 0 ? "#eab308" : "#555" }}>{sevCounts.Faible}</span>
            <span className="text-xs" style={{ color: "#555" }}>faibles</span>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg ml-auto"
            style={{ background: "#0d0d0d", border: "1px solid #1e1e1e" }}>
            <span className="text-xs" style={{ color: "#444" }}>Seuil</span>
            <span className="text-xs font-mono font-bold" style={{ color: "#f97316" }}>{modelThreshold}</span>
          </div>
          <div className="px-3 py-1.5 rounded-lg"
            style={{ background: "#0d0d0d", border: "1px solid #1e1e1e" }}>
            <span className="text-xs" style={{ color: "#444" }}>{periodLabel}</span>
          </div>
        </div>
      </div>

      {/* ── 3. Traffic + Anomaly chart ────────────────────────────────────────── */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "#141414", border: "1px solid #222" }}>
        <div className="px-5 py-4" style={{ borderBottom: "1px solid #1a1a1a" }}>
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-bold" style={{ color: "#f0f0f0" }}>
                Courbes Trafic IN/OUT — Anomalies détectées
              </p>
              <p className="text-xs mt-0.5" style={{ color: "#555" }}>
                {selectedModelId} · {selectedLink} · {periodLabel}
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs flex-shrink-0" style={{ color: "#555" }}>
              <div className="flex items-center gap-1.5">
                <div className="w-5 h-0.5 rounded" style={{ background: "#6366f1" }} />
                <span>Trafic IN</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-5 h-0.5 rounded" style={{ background: "#22c55e" }} />
                <span>Trafic OUT</span>
              </div>
              <div className="flex items-center gap-1.5">
                <svg width="14" height="14" viewBox="0 0 14 14">
                  <circle cx="7" cy="7" r="6" fill="rgba(99,102,241,0.2)" />
                  <circle cx="7" cy="7" r="3.5" fill="#dc2626" />
                </svg>
                <span>Anomalie IN</span>
              </div>
              <div className="flex items-center gap-1.5">
                <svg width="14" height="14" viewBox="0 0 14 14">
                  <circle cx="7" cy="7" r="6" fill="rgba(34,197,94,0.2)" />
                  <circle cx="7" cy="7" r="3.5" fill="#dc2626" />
                </svg>
                <span>Anomalie OUT</span>
              </div>
            </div>
          </div>
        </div>

        <div className="px-2 py-3">
          {chartData.length === 0 ? (
            <div className="h-72 flex items-center justify-center flex-col gap-2">
              <p className="text-sm" style={{ color: "#333" }}>Aucune donnée de trafic disponible</p>
              <p className="text-xs" style={{ color: "#222" }}>Vérifiez que le serveur backend est démarré</p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={320}>
              <ComposedChart data={chartData} margin={{ top: 10, right: 15, left: -10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1a1a1a" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "#444", fontSize: 9 }}
                  axisLine={false} tickLine={false}
                  interval={tickInterval}
                  tickFormatter={tickFormatter}
                />
                <YAxis tick={{ fill: "#444", fontSize: 10 }} axisLine={false} tickLine={false} unit=" M" />
                <Tooltip content={<ChartTooltip />} />

                {/* Traffic IN */}
                <Line
                  type="monotone" dataKey="inbound_mbps"
                  stroke="#6366f1" strokeWidth={1.5} dot={false}
                  name="Trafic IN (Mbps)"
                  activeDot={{ r: 3, fill: "#6366f1", stroke: "#fff", strokeWidth: 1 }}
                />

                {/* Traffic OUT */}
                <Line
                  type="monotone" dataKey="outbound_mbps"
                  stroke="#22c55e" strokeWidth={1.5} dot={false}
                  name="Trafic OUT (Mbps)"
                  activeDot={{ r: 3, fill: "#22c55e", stroke: "#fff", strokeWidth: 1 }}
                />

                {/* Anomaly markers on IN curve — blue halo */}
                <Line
                  type="monotone" dataKey="dotIn"
                  stroke="transparent" strokeWidth={0}
                  connectNulls={false} isAnimationActive={false}
                  legendType="none" name=""
                  dot={(props: any) => {
                    if (props.payload?.dotIn == null) return <g key={`di${props.index}`} />;
                    const col = sevColor(props.payload.anomalySeverity);
                    return (
                      <g key={`di${props.index}`}>
                        <circle cx={props.cx} cy={props.cy} r={13} fill="rgba(99,102,241,0.10)" />
                        <circle cx={props.cx} cy={props.cy} r={8}  fill="rgba(99,102,241,0.22)" />
                        <circle cx={props.cx} cy={props.cy} r={4.5} fill={col} stroke="#6366f1" strokeWidth={1.5} />
                      </g>
                    );
                  }}
                  activeDot={false}
                />

                {/* Anomaly markers on OUT curve — green halo */}
                <Line
                  type="monotone" dataKey="dotOut"
                  stroke="transparent" strokeWidth={0}
                  connectNulls={false} isAnimationActive={false}
                  legendType="none" name=""
                  dot={(props: any) => {
                    if (props.payload?.dotOut == null) return <g key={`do${props.index}`} />;
                    const col = sevColor(props.payload.anomalySeverity);
                    return (
                      <g key={`do${props.index}`}>
                        <circle cx={props.cx} cy={props.cy} r={13} fill="rgba(34,197,94,0.10)" />
                        <circle cx={props.cx} cy={props.cy} r={8}  fill="rgba(34,197,94,0.22)" />
                        <circle cx={props.cx} cy={props.cy} r={4.5} fill={col} stroke="#22c55e" strokeWidth={1.5} />
                      </g>
                    );
                  }}
                  activeDot={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* ── 4. Params + Classification (2 cols) ──────────────────────────────── */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">

        {/* Model parameters */}
        <div className="rounded-2xl p-5" style={{ background: "#141414", border: "1px solid #222" }}>
          <div className="flex items-center gap-3 mb-4">
            <div className="w-9 h-9 rounded-xl flex items-center justify-center"
              style={{ background: `${modelCfg.color}18`, border: `1px solid ${modelCfg.color}30` }}>
              <modelCfg.Icon size={16} style={{ color: modelCfg.color }} />
            </div>
            <div>
              <p className="text-sm font-bold" style={{ color: "#f0f0f0" }}>{modelCfg.id}</p>
              <p className="text-xs" style={{ color: "#555" }}>Paramètres du modèle</p>
            </div>
          </div>
          <div className="space-y-2">
            {modelCfg.params.map(([k, v]) => (
              <div key={k} className="flex items-center justify-between px-3 py-2 rounded-lg"
                style={{ background: "#0d0d0d", border: "1px solid #1a1a1a" }}>
                <span className="text-xs" style={{ color: "#555" }}>{k}</span>
                <span className="text-xs font-mono font-bold" style={{ color: "#bbb" }}>{v}</span>
              </div>
            ))}
            <div className="flex items-center justify-between px-3 py-2 rounded-lg"
              style={{ background: "#0d0d0d", border: "1px solid #1a1a1a" }}>
              <span className="text-xs" style={{ color: "#555" }}>Seuil — {selectedLink.split("→")[0]}</span>
              <span className="text-xs font-mono font-bold" style={{ color: "#f97316" }}>{modelThreshold}</span>
            </div>
          </div>
        </div>

        {/* Classification */}
        <div className="rounded-2xl p-5" style={{ background: "#141414", border: "1px solid #222" }}>
          <p className="text-sm font-bold mb-1" style={{ color: "#f0f0f0" }}>
            Classification des anomalies
          </p>
          <p className="text-xs mb-4" style={{ color: "#555" }}>
            {selectedLink} · {filteredAnomalies.length} détection{filteredAnomalies.length !== 1 ? "s" : ""}
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            {CATEGORIES.map(cat => {
              const count = classifCounts[cat.key] || 0;
              const pct   = filteredAnomalies.length > 0
                ? Math.round((count / filteredAnomalies.length) * 100) : 0;
              return (
                <div key={cat.key}
                  className="rounded-xl p-3 flex items-center gap-3"
                  style={{
                    background: count > 0 ? `${cat.color}0a` : "#0d0d0d",
                    border: `1px solid ${count > 0 ? cat.color + "35" : "#1a1a1a"}`,
                  }}>
                  <span className="text-xl font-extrabold w-9 text-center flex-shrink-0 tabular-nums"
                    style={{ color: count > 0 ? cat.color : "#2a2a2a" }}>
                    {count > 0 ? count : "—"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold truncate"
                      style={{ color: count > 0 ? cat.color : "#333" }}>
                      {cat.icon} {cat.key}
                    </p>
                    {count > 0 && (
                      <>
                        <div className="mt-1.5 h-1 rounded-full overflow-hidden" style={{ background: "#1a1a1a" }}>
                          <div className="h-full rounded-full transition-all"
                            style={{ width: `${pct}%`, background: cat.color }} />
                        </div>
                        <p className="text-xs mt-0.5" style={{ color: "#444" }}>{pct}%</p>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── 5. Anomaly events table ───────────────────────────────────────────── */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "#141414", border: "1px solid #222" }}>
        <div className="px-5 py-4 flex items-center justify-between"
          style={{ borderBottom: "1px solid #1a1a1a" }}>
          <div>
            <p className="text-sm font-bold" style={{ color: "#f0f0f0" }}>Détail des anomalies</p>
            <p className="text-xs mt-0.5" style={{ color: "#555" }}>
              {selectedModelId} · {selectedLink}
            </p>
          </div>
          <span className="text-xs px-3 py-1.5 rounded-lg font-bold"
            style={{ background: "rgba(239,68,68,0.1)", color: "#ef4444", border: "1px solid rgba(239,68,68,0.25)" }}>
            {filteredAnomalies.length} anomalie{filteredAnomalies.length !== 1 ? "s" : ""}
          </span>
        </div>

        {filteredAnomalies.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm" style={{ color: "#444" }}>Aucune anomalie pour cette sélection</p>
            <p className="text-xs mt-1" style={{ color: "#333" }}>
              Essayez un autre modèle ou une autre liaison
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead style={{ background: "#0d0d0d" }}>
                <tr>
                  {["Timestamp", "Trafic IN", "Trafic OUT", "Type", "Feature", "Baseline (moy/h)", "Score", "Sévérité"].map(h => (
                    <th key={h}
                      className="text-left text-xs font-semibold uppercase tracking-wider py-3 pl-5 pr-4 whitespace-nowrap"
                      style={{ color: "#444", borderBottom: "1px solid #1a1a1a" }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredAnomalies.map((a: any, i: number) => {
                  const inMatch  = a.description?.match(/IN ([\d.]+) Mbps/);
                  const outMatch = a.description?.match(/OUT ([\d.]+) Mbps/);
                  const inMbps   = inMatch  ? parseFloat(inMatch[1])  : null;
                  const outMbps  = outMatch ? parseFloat(outMatch[1]) : null;

                  // Feature attribution — per-hour mean as reference
                  const aHKey   = a.timestamp.slice(11, 13) + ":00";
                  const aHMean  = trafficStats.hourlyMeans.get(aHKey);
                  const aRefIn  = aHMean?.meanIn  ?? trafficStats.meanIn;
                  const aRefOut = aHMean?.meanOut ?? trafficStats.meanOut;
                  const devIn  = inMbps  != null ? Math.abs(inMbps  - aRefIn)  / trafficStats.stdIn  : 0;
                  const devOut = outMbps != null ? Math.abs(outMbps - aRefOut) / trafficStats.stdOut : 0;
                  let affectsIn = true, affectsOut = true;
                  if (devIn > 0 && devOut > 0) {
                    if      (devIn  > devOut * 1.5) { affectsIn = true;  affectsOut = false; }
                    else if (devOut > devIn  * 1.5) { affectsIn = false; affectsOut = true;  }
                  } else if (devIn  > 0) { affectsIn = true;  affectsOut = false; }
                    else if (devOut > 0) { affectsIn = false; affectsOut = true;  }
                  const featLabel  = affectsIn && affectsOut ? "IN + OUT" : affectsIn ? "Inbound" : "Outbound";
                  const featColor  = affectsIn && affectsOut ? "#f97316"  : affectsIn ? "#6366f1"  : "#22c55e";

                  // Baseline rows: per-hour mean + % change for each causing feature
                  const baselineRows: { label: string; mean: number; anomVal: number; color: string }[] = [];
                  if (affectsIn && inMbps != null)
                    baselineRows.push({ label: "IN", mean: aRefIn, anomVal: inMbps, color: "#6366f1" });
                  if (affectsOut && outMbps != null)
                    baselineRows.push({ label: "OUT", mean: aRefOut, anomVal: outMbps, color: "#22c55e" });

                  const col = sevColor(a.severity);

                  return (
                    <tr key={a.id ?? i}
                      style={{ borderBottom: "1px solid #111", background: i % 2 === 0 ? "#111111" : "transparent" }}>
                      <td className="py-3 pl-5 pr-4">
                        <span className="text-xs font-mono" style={{ color: "#888" }}>
                          {a.timestamp}
                        </span>
                      </td>
                      <td className="py-3 pr-4">
                        <span className="text-xs font-mono font-bold" style={{ color: affectsIn && !affectsOut ? "#6366f1" : "#555" }}>
                          {inMbps != null ? `${inMbps.toFixed(3)} Mbps` : "—"}
                        </span>
                        {affectsIn && !affectsOut && (
                          <span className="ml-1 text-xs" style={{ color: "#dc2626" }}>◀</span>
                        )}
                      </td>
                      <td className="py-3 pr-4">
                        <span className="text-xs font-mono font-bold" style={{ color: affectsOut && !affectsIn ? "#22c55e" : "#555" }}>
                          {outMbps != null ? `${outMbps.toFixed(3)} Mbps` : "—"}
                        </span>
                        {affectsOut && !affectsIn && (
                          <span className="ml-1 text-xs" style={{ color: "#dc2626" }}>◀</span>
                        )}
                      </td>
                      {/* Type column — per-feature type badge */}
                      <td className="py-3 pr-4">
                        <div className="space-y-1.5">
                          {baselineRows.map(b => {
                            const pct    = b.mean > 0 ? ((b.anomVal - b.mean) / b.mean) * 100 : 0;
                            const isUp   = pct >= 0;
                            const absPct = Math.abs(pct);
                            const bType  = absPct >= 30 ? (isUp ? "Pic Critique"  : "Chute Critique")
                                         : absPct >= 10 ? (isUp ? "Pic Modéré"    : "Chute Modérée")
                                         :                (isUp ? "Pic Mineur"    : "Chute Mineure");
                            const bSev   = absPct >= 30 ? "Critique" : absPct >= 10 ? "Modéré" : "Faible";
                            const bSevCol = bSev === "Critique" ? "#ef4444" : bSev === "Modéré" ? "#f97316" : "#eab308";
                            return (
                              <div key={b.label} className="flex items-center gap-1.5">
                                <span className="text-xs font-mono font-bold w-6 flex-shrink-0" style={{ color: b.color }}>{b.label}</span>
                                <span className="text-xs px-1.5 py-0.5 rounded font-semibold"
                                  style={{ background: `${bSevCol}15`, color: bSevCol, border: `1px solid ${bSevCol}30`, fontSize: "10px" }}>
                                  {bType}
                                </span>
                              </div>
                            );
                          })}
                          {baselineRows.length === 0 && (
                            <span className="text-xs px-2 py-0.5 rounded-full"
                              style={{ background: `${col}15`, color: col, border: `1px solid ${col}30` }}>
                              {normalizeType(a.type)}
                            </span>
                          )}
                        </div>
                      </td>
                      {/* Feature column */}
                      <td className="py-3 pr-4">
                        <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg font-semibold"
                          style={{ background: `${featColor}15`, color: featColor, border: `1px solid ${featColor}35` }}>
                          <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: featColor }} />
                          {featLabel}
                        </span>
                      </td>

                      {/* Baseline column — mean + % deviation only */}
                      <td className="py-3 pr-4">
                        <div className="space-y-2">
                          {baselineRows.map(b => {
                            const pct    = b.mean > 0 ? ((b.anomVal - b.mean) / b.mean) * 100 : 0;
                            const isUp   = pct >= 0;
                            const absPct = Math.abs(pct);
                            const pctCol = absPct > 50 ? "#dc2626" : absPct > 20 ? "#f97316" : "#eab308";
                            return (
                              <div key={b.label} className="flex flex-col gap-0.5 border-l-2 pl-2" style={{ borderColor: b.color + "60" }}>
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs font-mono font-bold w-6 flex-shrink-0" style={{ color: b.color }}>{b.label}</span>
                                  <span className="text-xs font-mono" style={{ color: "#555" }}>
                                    moy/h <span style={{ color: b.color }}>{b.mean.toFixed(1)}</span> Mbps
                                  </span>
                                </div>
                                <div className="pl-7">
                                  <span className="text-xs font-mono font-bold" style={{ color: pctCol }}>
                                    {isUp ? "▲" : "▼"} {absPct.toFixed(1)}%
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                          {baselineRows.length === 0 && <span style={{ color: "#333" }}>—</span>}
                        </div>
                      </td>

                      <td className="py-3 pr-4">
                        <span className="text-xs font-mono" style={{ color: "#777" }}>
                          {Number(a.score).toFixed(4)}
                        </span>
                      </td>
                      <td className="py-3 pr-5">
                        <span className="inline-flex items-center gap-1.5 text-xs px-2.5 py-0.5 rounded-full font-semibold"
                          style={{ background: `${col}15`, color: col, border: `1px solid ${col}30` }}>
                          <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: col }} />
                          {sevLabel(a.severity)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
}
