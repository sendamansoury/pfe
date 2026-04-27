import { Brain, Cpu, TrendingUp, Activity } from "lucide-react";
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend,
} from "recharts";
import { autoencoderResults, lstmForecastingInfo, prophetAlertReport } from "../data/realData";

const ORANGE = "#FF6600";

const radarData = [
  { metric: "Précision", ae: 88, lstm_fc: 82, prophet: 85 },
  { metric: "Rappel",    ae: 76, lstm_fc: 79, prophet: 83 },
  { metric: "F1",        ae: 81, lstm_fc: 80, prophet: 84 },
  { metric: "Robustesse",ae: 90, lstm_fc: 75, prophet: 78 },
  { metric: "Vitesse",   ae: 85, lstm_fc: 60, prophet: 72 },
];

const mseBarData = autoencoderResults.map(r => ({
  link: r.link.replace("GAB_0", "G").replace("→GAB_0", "→G"),
  seuil: +(r.mse_threshold * 1e4).toFixed(2),
  max: +(r.mse_max * 1e4).toFixed(2),
  mean: +(r.mse_mean * 1e4).toFixed(2),
}));

function MetricBar({ value, max = 100, color }: { value: number; max?: number; color: string }) {
  return (
    <div className="relative h-1.5 rounded-full overflow-hidden" style={{ background: "#1a1a1a" }}>
      <div className="absolute h-full rounded-full"
        style={{ width: `${(value / max) * 100}%`, background: `linear-gradient(90deg,${color}88,${color})` }} />
    </div>
  );
}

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
  const totalAEAnomalies = autoencoderResults.reduce((s, r) => s + r.anomalies, 0);
  const totalAEPoints = autoencoderResults.reduce((s, r) => s + r.total, 0);
  const avgMAPE = prophetAlertReport.reduce((s, r) => s + r.mape, 0) / prophetAlertReport.length;
  const avgMAE  = prophetAlertReport.reduce((s, r) => s + r.mae, 0)  / prophetAlertReport.length;

  return (
    <div className="space-y-5">

      {/* ─── Model Summary Strip ──────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">

        {/* Autoencoder */}
        <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #06b6d420" }}>
          <div className="flex items-center gap-2 mb-3">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: "#06b6d415" }}>
              <Brain size={16} style={{ color: "#06b6d4" }} />
            </div>
            <div>
              <p className="text-xs font-bold" style={{ color: "#f5f5f5" }}>Autoencoder MSE</p>
              <p className="text-xs" style={{ color: "#444" }}>Détection d'anomalies</p>
            </div>
            <span className="ml-auto text-xs px-2 py-0.5 rounded-full font-bold"
              style={{ background: "#06b6d415", color: "#06b6d4" }}>ACTIF</span>
          </div>
          <div className="grid grid-cols-3 gap-2 mb-3">
            {[
              { l: "Anomalies", v: String(totalAEAnomalies) },
              { l: "Points", v: totalAEPoints.toLocaleString() },
              { l: "Taux moy.", v: "0.13%" },
            ].map(({ l, v }) => (
              <div key={l} className="rounded-lg p-2 text-center" style={{ background: "#0d0d0d" }}>
                <p className="font-bold text-sm" style={{ color: "#06b6d4" }}>{v}</p>
                <p className="text-xs mt-0.5" style={{ color: "#444" }}>{l}</p>
              </div>
            ))}
          </div>
          <div className="text-xs space-y-1" style={{ color: "#555" }}>
            <p>Architecture : <span style={{ color: "#888" }}>64→32→16→32→64</span></p>
            <p>Seuil : <span style={{ color: "#888" }}>percentile 95 MSE</span></p>
            <p>Epochs : <span style={{ color: "#888" }}>100 · LR 0.001 · Batch 64</span></p>
          </div>
        </div>

        {/* LSTM Forecasting */}
        <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #8b5cf620" }}>
          <div className="flex items-center gap-2 mb-3">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: "#8b5cf615" }}>
              <Cpu size={16} style={{ color: "#8b5cf6" }} />
            </div>
            <div>
              <p className="text-xs font-bold" style={{ color: "#f5f5f5" }}>LSTM Seq2Seq</p>
              <p className="text-xs" style={{ color: "#444" }}>Prédiction trafic 24h</p>
            </div>
            <span className="ml-auto text-xs px-2 py-0.5 rounded-full font-bold"
              style={{ background: "#8b5cf615", color: "#8b5cf6" }}>ACTIF</span>
          </div>
          <div className="grid grid-cols-3 gap-2 mb-3">
            {[
              { l: "Paramètres", v: "54 768" },
              { l: "Séquences", v: `${lstmForecastingInfo.trainSeq}+${lstmForecastingInfo.valSeq}+${lstmForecastingInfo.testSeq}` },
              { l: "Horizon", v: `${lstmForecastingInfo.horizon}h` },
            ].map(({ l, v }) => (
              <div key={l} className="rounded-lg p-2 text-center" style={{ background: "#0d0d0d" }}>
                <p className="font-bold text-sm" style={{ color: "#8b5cf6" }}>{v}</p>
                <p className="text-xs mt-0.5" style={{ color: "#444" }}>{l}</p>
              </div>
            ))}
          </div>
          <div className="text-xs space-y-1" style={{ color: "#555" }}>
            <p>SEQ_LEN : <span style={{ color: "#888" }}>{lstmForecastingInfo.seqLen}h · Features : {lstmForecastingInfo.features}</span></p>
            <p>Données : <span style={{ color: "#888" }}>{lstmForecastingInfo.period}</span></p>
            <p>Features : <span style={{ color: "#888" }}>sin/cos, Ramadan, Fériés TN</span></p>
          </div>
        </div>

        {/* Prophet */}
        <div className="rounded-2xl p-4" style={{ background: "#141414", border: `1px solid ${ORANGE}20` }}>
          <div className="flex items-center gap-2 mb-3">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: `${ORANGE}15` }}>
              <TrendingUp size={16} style={{ color: ORANGE }} />
            </div>
            <div>
              <p className="text-xs font-bold" style={{ color: "#f5f5f5" }}>Prophet</p>
              <p className="text-xs" style={{ color: "#444" }}>Prédiction congestion</p>
            </div>
            <span className="ml-auto text-xs px-2 py-0.5 rounded-full font-bold"
              style={{ background: `${ORANGE}15`, color: ORANGE }}>ACTIF</span>
          </div>
          <div className="grid grid-cols-3 gap-2 mb-3">
            {[
              { l: "MAE moy.", v: `${avgMAE.toFixed(1)} Mbps` },
              { l: "MAPE moy.", v: `${avgMAPE.toFixed(1)}%` },
              { l: "Liaisons", v: "6" },
            ].map(({ l, v }) => (
              <div key={l} className="rounded-lg p-2 text-center" style={{ background: "#0d0d0d" }}>
                <p className="font-bold text-sm" style={{ color: ORANGE }}>{v}</p>
                <p className="text-xs mt-0.5" style={{ color: "#444" }}>{l}</p>
              </div>
            ))}
          </div>
          <div className="text-xs space-y-1" style={{ color: "#555" }}>
            <p>Saisonnalité : <span style={{ color: "#888" }}>journalière + hebdo</span></p>
            <p>Changepoint : <span style={{ color: "#888" }}>prior_scale 0.05</span></p>
            <p>Horizon : <span style={{ color: "#888" }}>24h avec intervalles 95%</span></p>
          </div>
        </div>
      </div>

      {/* ─── Autoencoder MSE per link ─────────────────────────────────────────── */}
      <SectionTitle>Autoencoder — MSE par liaison (×10⁻⁴)</SectionTitle>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #222" }}>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={mseBarData} margin={{ top: 5, right: 10, left: -15, bottom: 5 }} barGap={2}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1a1a1a" vertical={false} />
              <XAxis dataKey="link" tick={{ fill: "#444", fontSize: 9 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "#444", fontSize: 9 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ background: "#111", border: "1px solid #2a2a2a", borderRadius: "8px", color: "#f5f5f5", fontSize: "11px" }}
                formatter={(v: any) => [`${v} ×10⁻⁴`]} />
              <Legend formatter={(v) => <span style={{ color: "#555", fontSize: "10px" }}>{v}</span>} />
              <Bar dataKey="seuil" name="Seuil" fill="#06b6d4" radius={[3,3,0,0]} opacity={0.9} />
              <Bar dataKey="max"   name="Max"   fill="#ef4444" radius={[3,3,0,0]} opacity={0.7} />
              <Bar dataKey="mean"  name="Moy."  fill="#22c55e" radius={[3,3,0,0]} opacity={0.7} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="rounded-2xl p-4 space-y-2" style={{ background: "#141414", border: "1px solid #222" }}>
          {autoencoderResults.map((r) => (
            <div key={r.link} className="rounded-xl p-3" style={{ background: "#0d0d0d" }}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-mono font-bold" style={{ color: "#ccc" }}>{r.link}</span>
                <div className="flex items-center gap-2">
                  <span className="text-xs" style={{ color: "#555" }}>{r.anomalies}/{r.total}</span>
                  <span className="text-xs font-bold px-1.5 py-0.5 rounded"
                    style={{ background: "#06b6d415", color: "#06b6d4" }}>{r.rate}%</span>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: "Seuil",  value: r.mse_threshold, color: "#06b6d4" },
                  { label: "Max",    value: r.mse_max,        color: "#ef4444" },
                  { label: "Moy.",   value: r.mse_mean,       color: "#22c55e" },
                ].map(({ label, value, color }) => (
                  <div key={label}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs" style={{ color: "#555" }}>{label}</span>
                      <span className="text-xs font-mono" style={{ color }}>{value.toFixed(6)}</span>
                    </div>
                    <MetricBar value={value / r.mse_max} max={1} color={color} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ─── LSTM Forecasting architecture + results ─────────────────────────── */}
      <SectionTitle>LSTM Seq2Seq — Architecture & Résultats Congestion</SectionTitle>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Architecture */}
        <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #222" }}>
          <p className="text-xs font-semibold mb-3" style={{ color: "#888" }}>Pipeline Séquentiel</p>
          <div className="relative pl-5">
            {lstmForecastingInfo.architecture.map((layer, i) => (
              <div key={i} className="relative mb-2 last:mb-0">
                {i < lstmForecastingInfo.architecture.length - 1 && (
                  <div className="absolute left-[-13px] top-5 bottom-[-8px] w-px" style={{ background: "#2a2a2a" }} />
                )}
                <div className="absolute left-[-17px] top-2 w-2 h-2 rounded-full border"
                  style={{ background: "#141414", borderColor: "#8b5cf6" }} />
                <div className="rounded-lg p-2.5" style={{ background: "#0d0d0d", border: "1px solid #1a1a1a" }}>
                  <p className="text-xs font-mono font-bold" style={{ color: "#8b5cf6" }}>{layer.layer}</p>
                  <p className="text-xs mt-0.5" style={{ color: "#444" }}>{layer.note}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 pt-3 grid grid-cols-2 gap-2" style={{ borderTop: "1px solid #1a1a1a" }}>
            {[
              { label: "Params totaux",  value: "54 768" },
              { label: "Données brutes", value: "20 432 pts (5min)" },
              { label: "Resampling",     value: "5min → 1h" },
              { label: "Calendrier TN",  value: "Ramadan + Fériés" },
            ].map(({ label, value }) => (
              <div key={label} className="rounded-lg p-2" style={{ background: "#0d0d0d" }}>
                <p className="text-xs" style={{ color: "#444" }}>{label}</p>
                <p className="text-xs font-bold mt-0.5" style={{ color: "#888" }}>{value}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Congestion prediction results */}
        <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #222" }}>
          <p className="text-xs font-semibold mb-3" style={{ color: "#888" }}>Prédiction Congestion — Résultats Test</p>
          <div className="space-y-2">
            {lstmForecastingInfo.congestionResults.map((r) => {
              const inColor = r.inbound === "Alerte" ? "#ef4444" : r.inbound === "Attention" ? "#f97316" : "#22c55e";
              const outColor = r.outbound === "Alerte" ? "#ef4444" : r.outbound === "Attention" ? "#f97316" : "#22c55e";
              return (
                <div key={r.link} className="rounded-xl p-3" style={{ background: "#0d0d0d" }}>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-mono font-bold" style={{ color: "#ccc" }}>{r.link}</span>
                    <span className="text-xs" style={{ color: "#444" }}>N:{r.n_24h}h · ATT:{r.att}h · ALE:{r.ale}h</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: inColor }} />
                      <span className="text-xs" style={{ color: "#555" }}>Inbound</span>
                      <span className="text-xs font-bold ml-auto" style={{ color: inColor }}>{r.inbound}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: outColor }} />
                      <span className="text-xs" style={{ color: "#555" }}>Outbound</span>
                      <span className="text-xs font-bold ml-auto" style={{ color: outColor }}>{r.outbound}</span>
                    </div>
                  </div>
                  <div className="mt-2 flex gap-1 h-2 rounded overflow-hidden">
                    <div style={{ width: `${(r.n_24h / 24) * 100}%`, background: "#22c55e50" }} />
                    <div style={{ width: `${(r.att / 24) * 100}%`, background: "#f9731670" }} />
                    <div style={{ width: `${(r.ale / 24) * 100}%`, background: "#ef444470" }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ─── Radar comparison + Prophet per-link ─────────────────────────────── */}
      <SectionTitle>Comparaison Modèles</SectionTitle>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #222" }}>
          <p className="text-xs font-semibold mb-3" style={{ color: "#888" }}>Radar de performance (relatif)</p>
          <ResponsiveContainer width="100%" height={230}>
            <RadarChart data={radarData} margin={{ top: 10, right: 30, left: 30, bottom: 10 }}>
              <PolarGrid stroke="#222" />
              <PolarAngleAxis dataKey="metric" tick={{ fill: "#555", fontSize: 10 }} />
              <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fill: "#333", fontSize: 8 }} />
              <Tooltip contentStyle={{ background: "#111", border: "1px solid #2a2a2a", borderRadius: "8px", color: "#f5f5f5", fontSize: "11px" }}
                formatter={(v: any) => [`${v}%`]} />
              <Legend formatter={(v) => <span style={{ color: "#555", fontSize: "10px" }}>{v}</span>} />
              <Radar name="Autoencoder"     dataKey="ae"       stroke="#06b6d4" fill="#06b6d4" fillOpacity={0.15} strokeWidth={1.5} />
              <Radar name="LSTM Forecasting"dataKey="lstm_fc"  stroke="#8b5cf6" fill="#8b5cf6" fillOpacity={0.15} strokeWidth={1.5} />
              <Radar name="Prophet"         dataKey="prophet"  stroke={ORANGE}  fill={ORANGE}  fillOpacity={0.15} strokeWidth={1.5} />
            </RadarChart>
          </ResponsiveContainer>
        </div>

        <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #222" }}>
          <p className="text-xs font-semibold mb-3" style={{ color: "#888" }}>Prophet — MAE & MAPE par liaison</p>
          <div className="space-y-2">
            {prophetAlertReport.map((r) => (
              <div key={r.liaison} className="flex items-center gap-3">
                <span className="text-xs font-mono flex-shrink-0 w-40" style={{ color: "#666" }}>{r.liaison}</span>
                <div className="flex-1 grid grid-cols-2 gap-2">
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-xs" style={{ color: "#444" }}>MAE</span>
                      <span className="text-xs font-mono" style={{ color: ORANGE }}>{r.mae} Mbps</span>
                    </div>
                    <MetricBar value={r.mae} max={6} color={ORANGE} />
                  </div>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-xs" style={{ color: "#444" }}>MAPE</span>
                      <span className="text-xs font-mono" style={{ color: "#8b5cf6" }}>{r.mape}%</span>
                    </div>
                    <MetricBar value={r.mape} max={25} color="#8b5cf6" />
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3 pt-3 flex items-center gap-2" style={{ borderTop: "1px solid #1a1a1a" }}>
            <Activity size={12} style={{ color: ORANGE }} />
            <span className="text-xs" style={{ color: "#444" }}>
              MAE moy. <span style={{ color: ORANGE }}>{avgMAE.toFixed(2)} Mbps</span> · MAPE moy. <span style={{ color: "#8b5cf6" }}>{avgMAPE.toFixed(1)}%</span>
            </span>
          </div>
        </div>
      </div>

      {/* ─── Confusion Matrices ───────────────────────────────────────────────── */}
      <SectionTitle>Matrices de Confusion</SectionTitle>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          { model: "Autoencoder MSE", color: "#06b6d4", tp: 26, fp: 3, fn: 0, tn: 20406, total: 20435 },
          { model: "LSTM Forecasting", color: "#8b5cf6", tp: 352, fp: 78, fn: 121, tn: 1449, total: 2000 },
        ].map(({ model, color, tp, fp, fn, tn, total }) => {
          const prec = tp / (tp + fp);
          const rec = tp / (tp + fn);
          return (
            <div key={model} className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #222" }}>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-2 h-2 rounded-full" style={{ background: color }} />
                <span className="text-xs font-bold" style={{ color: "#f5f5f5" }}>{model}</span>
                <span className="text-xs ml-auto" style={{ color: "#444" }}>{total.toLocaleString()} échantillons</span>
              </div>
              <div className="grid grid-cols-[auto_1fr_1fr] gap-1.5 text-xs mb-4">
                <div />
                <div className="text-center pb-1 font-semibold" style={{ color: "#555" }}>Prédit +</div>
                <div className="text-center pb-1 font-semibold" style={{ color: "#555" }}>Prédit −</div>
                <div className="self-center pr-2 font-semibold text-right" style={{ color: "#555" }}>Réel +</div>
                <div className="rounded-lg p-3 text-center" style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)" }}>
                  <p className="font-bold text-lg text-emerald-400">{tp}</p>
                  <p className="text-emerald-700 text-xs">VP</p>
                </div>
                <div className="rounded-lg p-3 text-center" style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)" }}>
                  <p className="font-bold text-lg text-red-400">{fn}</p>
                  <p className="text-red-700 text-xs">FN</p>
                </div>
                <div className="self-center pr-2 font-semibold text-right" style={{ color: "#555" }}>Réel −</div>
                <div className="rounded-lg p-3 text-center" style={{ background: "rgba(249,115,22,0.08)", border: "1px solid rgba(249,115,22,0.2)" }}>
                  <p className="font-bold text-lg text-orange-400">{fp}</p>
                  <p className="text-orange-700 text-xs">FP</p>
                </div>
                <div className="rounded-lg p-3 text-center" style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)" }}>
                  <p className="font-bold text-lg text-emerald-400">{tn.toLocaleString()}</p>
                  <p className="text-emerald-700 text-xs">VN</p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: "Précision", value: prec, color },
                  { label: "Rappel",   value: rec,  color: "#22c55e" },
                  { label: "F1-Score", value: 2 * prec * rec / (prec + rec), color: "#f97316" },
                ].map(({ label, value, color: c }) => (
                  <div key={label} className="rounded-lg p-2 text-center" style={{ background: "#0d0d0d" }}>
                    <p className="text-xs font-bold" style={{ color: c }}>{(value * 100).toFixed(1)}%</p>
                    <p className="text-xs mt-0.5" style={{ color: "#444" }}>{label}</p>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
