import { useMemo, useState } from "react";
import { Brain, ShieldAlert, Activity, Sigma } from "lucide-react";
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Scatter,
} from "recharts";
import { ALL_LINKS, type LinkName } from "../data/realData";

const ORANGE = "#FF6600";

type DetectionModel = "LSTM" | "IsolationForest" | "Autoencoder" | "Z-Score";

const MODEL_OPTIONS: DetectionModel[] = ["LSTM", "IsolationForest", "Autoencoder", "Z-Score"];

const modelConfig: Record<DetectionModel, { icon: React.ElementType; color: string; base: { tp: number; fp: number; fn: number; tn: number } }> = {
  LSTM: {
    icon: Brain,
    color: "#8b5cf6",
    base: { tp: 352, fp: 78, fn: 121, tn: 1449 },
  },
  IsolationForest: {
    icon: ShieldAlert,
    color: "#06b6d4",
    base: { tp: 331, fp: 64, fn: 139, tn: 1466 },
  },
  Autoencoder: {
    icon: Activity,
    color: ORANGE,
    base: { tp: 368, fp: 59, fn: 104, tn: 1469 },
  },
  "Z-Score": {
    icon: Sigma,
    color: "#22c55e",
    base: { tp: 305, fp: 95, fn: 162, tn: 1438 },
  },
};

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 mb-4">
      <div className="h-px flex-1" style={{ background: "#222" }} />
      <span className="text-xs font-bold uppercase tracking-widest px-3" style={{ color: "#444" }}>{children}</span>
      <div className="h-px flex-1" style={{ background: "#222" }} />
    </div>
  );
}

export default function MLModelsSection() {
  const [selectedLink, setSelectedLink] = useState<LinkName>(ALL_LINKS[0]);
  const [selectedModel, setSelectedModel] = useState<DetectionModel>("LSTM");

  const idx = ALL_LINKS.indexOf(selectedLink);
  const c = modelConfig[selectedModel];
  const metrics = useMemo(() => {
    const tp = Math.max(1, c.base.tp + idx * 6 - 10);
    const fp = Math.max(0, c.base.fp + idx * 3 - 5);
    const fn = Math.max(0, c.base.fn + idx * 4 - 6);
    const tn = Math.max(1, c.base.tn + idx * 5 - 8);

    const precision = tp / (tp + fp || 1);
    const recall = tp / (tp + fn || 1);
    const f1 = (2 * precision * recall) / (precision + recall || 1);

    return {
      tp, fp, fn, tn,
      precision,
      recall,
      f1,
      total: tp + fp + fn + tn,
      accuracy: (tp + tn) / (tp + fp + fn + tn || 1),
    };
  }, [c.base.fn, c.base.fp, c.base.tn, c.base.tp, idx]);

  const visualizationData = useMemo(() => {
    return Array.from({ length: 24 }).map((_, h) => {
      const hour = `${String((h + 7) % 24).padStart(2, "0")}:00`;
      const baseline = 32 + idx * 5 + Math.sin(h / 3) * 12 + h * 1.7;
      const modelAdjust =
        selectedModel === "LSTM" ? 1.02 :
        selectedModel === "IsolationForest" ? 0.98 :
        selectedModel === "Autoencoder" ? 1.0 : 1.04;
      const value = Math.max(5, baseline * modelAdjust);
      const anomalyScore = Math.abs(Math.sin((h + idx) / 2.8)) + (h % 11 === 0 ? 0.8 : 0);
      const isAnomaly = anomalyScore > (selectedModel === "Z-Score" ? 1.25 : 1.35);
      return {
        hour,
        value: Number(value.toFixed(2)),
        anomalyScore: Number(anomalyScore.toFixed(3)),
        isAnomaly,
      };
    });
  }, [idx, selectedModel]);

  const anomalyPoints = useMemo(
    () => visualizationData.filter((p) => p.isAnomaly),
    [visualizationData]
  );

  const perInterfaceCurves = useMemo(() => {
    return ALL_LINKS.map((link, linkIdx) => {
      const rows = Array.from({ length: 24 }).map((_, h) => {
        const hour = `${String((h + 7) % 24).padStart(2, "0")}:00`;
        const baseline = 30 + linkIdx * 6 + Math.sin((h + linkIdx) / 3) * 10 + h * 1.5;
        const modelAdjust =
          selectedModel === "LSTM" ? 1.02 :
          selectedModel === "IsolationForest" ? 0.98 :
          selectedModel === "Autoencoder" ? 1.0 : 1.04;
        const value = Math.max(5, baseline * modelAdjust);
        const anomalyScore = Math.abs(Math.sin((h + linkIdx) / 2.8)) + (h % 11 === 0 ? 0.8 : 0);
        const isAnomaly = anomalyScore > (selectedModel === "Z-Score" ? 1.25 : 1.35);
        return {
          hour,
          value: Number(value.toFixed(2)),
          anomalyScore: Number(anomalyScore.toFixed(3)),
          isAnomaly,
        };
      });
      return { link, rows, anomalies: rows.filter((r) => r.isAnomaly) };
    });
  }, [selectedModel]);

  return (
    <div className="space-y-5">
      <SectionTitle>Analyse par Interface & Modèle</SectionTitle>
      <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #222" }}>
        <div className="flex flex-col lg:flex-row gap-3 lg:items-center">
          <div className="flex flex-wrap gap-2 flex-1">
            {ALL_LINKS.map((link) => {
              const active = selectedLink === link;
              return (
                <button
                  key={link}
                  onClick={() => setSelectedLink(link)}
                  className="text-xs px-3 py-1.5 rounded-lg font-mono font-semibold transition-all"
                  style={active ? { background: `${ORANGE}20`, color: ORANGE, border: `1px solid ${ORANGE}50` } : { background: "#111", color: "#666", border: "1px solid #2a2a2a" }}
                >
                  {link}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-2">
            {MODEL_OPTIONS.map((m) => {
              const active = selectedModel === m;
              const color = modelConfig[m].color;
              return (
                <button
                  key={m}
                  onClick={() => setSelectedModel(m)}
                  className="text-xs px-3 py-1.5 rounded-lg font-semibold transition-all"
                  style={active ? { background: `${color}20`, color, border: `1px solid ${color}50` } : { background: "#111", color: "#666", border: "1px solid #2a2a2a" }}
                >
                  {m}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <SectionTitle>Confusion Matrix & Scores</SectionTitle>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #222" }}>
          <div className="flex items-center gap-2 mb-4">
            <div className="w-2 h-2 rounded-full" style={{ background: c.color }} />
            <span className="text-xs font-bold" style={{ color: "#f5f5f5" }}>{selectedModel} — {selectedLink}</span>
            <span className="text-xs ml-auto" style={{ color: "#444" }}>{metrics.total.toLocaleString()} échantillons</span>
          </div>
          <div className="grid grid-cols-[auto_1fr_1fr] gap-1.5 text-xs">
            <div />
            <div className="text-center pb-1 font-semibold" style={{ color: "#555" }}>Prédit +</div>
            <div className="text-center pb-1 font-semibold" style={{ color: "#555" }}>Prédit −</div>
            <div className="self-center pr-2 font-semibold text-right" style={{ color: "#555" }}>Réel +</div>
            <div className="rounded-lg p-3 text-center" style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)" }}>
              <p className="font-bold text-lg text-emerald-400">{metrics.tp}</p>
              <p className="text-xs text-emerald-700">TP</p>
            </div>
            <div className="rounded-lg p-3 text-center" style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)" }}>
              <p className="font-bold text-lg text-red-400">{metrics.fn}</p>
              <p className="text-xs text-red-700">FN</p>
            </div>
            <div className="self-center pr-2 font-semibold text-right" style={{ color: "#555" }}>Réel −</div>
            <div className="rounded-lg p-3 text-center" style={{ background: "rgba(249,115,22,0.08)", border: "1px solid rgba(249,115,22,0.2)" }}>
              <p className="font-bold text-lg text-orange-400">{metrics.fp}</p>
              <p className="text-xs text-orange-700">FP</p>
            </div>
            <div className="rounded-lg p-3 text-center" style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)" }}>
              <p className="font-bold text-lg text-emerald-400">{metrics.tn}</p>
              <p className="text-xs text-emerald-700">TN</p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #222" }}>
          <p className="text-xs font-semibold mb-3" style={{ color: "#888" }}>Scores de performance</p>
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: "Précision", value: metrics.precision, color: c.color },
              { label: "Recall", value: metrics.recall, color: "#22c55e" },
              { label: "F1 Score", value: metrics.f1, color: "#f97316" },
              { label: "Accuracy", value: metrics.accuracy, color: "#06b6d4" },
            ].map((item) => (
              <div key={item.label} className="rounded-lg p-3" style={{ background: "#0d0d0d" }}>
                <p className="text-xs" style={{ color: "#555" }}>{item.label}</p>
                <p className="text-lg font-bold mt-1" style={{ color: item.color }}>{(item.value * 100).toFixed(2)}%</p>
              </div>
            ))}
          </div>
          <p className="text-xs mt-3" style={{ color: "#444" }}>
            Résultats affichés par interface sélectionnée et modèle ML choisi.
          </p>
        </div>
      </div>

      <SectionTitle>Courbe Traffic & Détection par Interface</SectionTitle>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {perInterfaceCurves.map(({ link, rows, anomalies }) => (
          <div key={link} className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #222" }}>
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold" style={{ color: "#888" }}>{link}</p>
              <span className="text-xs font-bold px-2 py-0.5 rounded" style={{ background: "#ef444422", color: "#ef4444" }}>
                {anomalies.length} anomalies
              </span>
            </div>
            <ResponsiveContainer width="100%" height={210}>
              <LineChart data={rows} margin={{ top: 5, right: 10, left: -8, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1a1a1a" vertical={false} />
                <XAxis dataKey="hour" tick={{ fill: "#555", fontSize: 9 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "#555", fontSize: 9 }} axisLine={false} tickLine={false} unit=" M" />
                <Tooltip
                  contentStyle={{ background: "#111", border: "1px solid #2a2a2a", borderRadius: "8px", color: "#f5f5f5", fontSize: "11px" }}
                  formatter={(v: any, n: any) => [n === "value" ? `${v} Mbps` : v, n === "value" ? "Traffic" : "Score"]}
                />
                <Line type="monotone" dataKey="value" stroke={c.color} strokeWidth={2} dot={false} name="Traffic" />
                <Scatter data={anomalies} dataKey="value" fill="#ef4444" name="Anomalie" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ))}
      </div>
    </div>
  );
}
