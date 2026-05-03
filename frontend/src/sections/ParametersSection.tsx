import { useState } from "react";
import { Brain, Settings, Sliders, Save, RotateCcw, CheckCircle, ChevronDown, ChevronUp, Info } from "lucide-react";

const ORANGE = "#FF6600";

interface SliderFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  description: string;
  color: string;
  onChange: (v: number) => void;
}

function SliderField({ label, value, min, max, step, unit, description, color, onChange }: SliderFieldProps) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <label className="text-xs font-semibold" style={{ color: "#ccc" }}>{label}</label>
          <div className="relative group">
            <Info size={11} style={{ color: "#444" }} className="cursor-help" />
            <div className="absolute left-4 top-0 z-10 hidden group-hover:block w-48 rounded-lg p-2 text-xs shadow-xl"
              style={{ background: "#222", border: "1px solid #333", color: "#aaa" }}>
              {description}
            </div>
          </div>
        </div>
        <span className="text-xs font-bold font-mono px-2 py-0.5 rounded"
          style={{ background: `${color}15`, color }}>
          {value}{unit}
        </span>
      </div>
      <div className="relative h-2 rounded-full" style={{ background: "#1a1a1a" }}>
        <div className="absolute h-full rounded-full transition-all"
          style={{ width: `${pct}%`, background: `linear-gradient(90deg, ${color}88, ${color})` }} />
        <input type="range" min={min} max={max} step={step} value={value}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
        <div className="absolute top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full border-2 transition-all"
          style={{ left: `calc(${pct}% - 7px)`, background: "#111", borderColor: color }} />
      </div>
      <div className="flex justify-between text-xs" style={{ color: "#333" }}>
        <span>{min}{unit}</span>
        <span>{max}{unit}</span>
      </div>
    </div>
  );
}

interface ModelCardProps {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  color: string;
  badge: string;
  children: React.ReactNode;
  metrics?: { label: string; value: string }[];
}

function ModelCard({ title, subtitle, icon, color, badge, children, metrics }: ModelCardProps) {
  const [open, setOpen] = useState(true);
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: "#1a1a1a", border: "1px solid #252525" }}>
      {/* Card header */}
      <div className="px-5 py-4 flex items-center gap-3"
        style={{ background: `${color}08`, borderBottom: "1px solid #222" }}>
        <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ background: `${color}20` }}>
          {icon}
        </div>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h3 className="font-bold text-sm" style={{ color: "#f5f5f5" }}>{title}</h3>
            <span className="text-xs px-2 py-0.5 rounded-full font-semibold"
              style={{ background: `${color}20`, color }}>
              {badge}
            </span>
          </div>
          <p className="text-xs mt-0.5" style={{ color: "#555" }}>{subtitle}</p>
        </div>
        <button onClick={() => setOpen(!open)}
          className="p-1.5 rounded-lg transition-all" style={{ color: "#555" }}
          onMouseEnter={e => (e.currentTarget.style.background = "#2a2a2a")}
          onMouseLeave={e => (e.currentTarget.style.background = "transparent")}>
          {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
      </div>

      {open && (
        <>
          {/* Metrics bar */}
          {metrics && (
            <div className="grid grid-cols-4 gap-0" style={{ borderBottom: "1px solid #222" }}>
              {metrics.map(({ label, value }) => (
                <div key={label} className="p-3 text-center" style={{ borderRight: "1px solid #1a1a1a" }}>
                  <p className="text-xs font-bold" style={{ color }}>{value}</p>
                  <p className="text-xs mt-0.5" style={{ color: "#444" }}>{label}</p>
                </div>
              ))}
            </div>
          )}

          {/* Parameters */}
          <div className="p-5 space-y-5">{children}</div>

          {/* Actions */}
          <div className="px-5 pb-4 flex items-center gap-2">
            <button onClick={handleSave}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all"
              style={{ background: saved ? "#22c55e" : color, color: "white", boxShadow: saved ? "0 0 12px rgba(34,197,94,0.3)" : `0 0 12px ${color}40` }}>
              {saved ? <CheckCircle size={13} /> : <Save size={13} />}
              {saved ? "Paramètres sauvegardés" : "Appliquer les paramètres"}
            </button>
            <button className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs transition-all"
              style={{ color: "#666", border: "1px solid #2a2a2a" }}
              onMouseEnter={e => (e.currentTarget.style.background = "#222")}
              onMouseLeave={e => (e.currentTarget.style.background = "transparent")}>
              <RotateCcw size={12} />
              Défaut
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export default function ParametersSection() {
  // LSTM Autoencoder
  const [lstmThreshold, setLstmThreshold] = useState(0.035);
  const [lstmSeqLen, setLstmSeqLen] = useState(24);
  const [lstmHidden, setLstmHidden] = useState(64);
  const [lstmLayers, setLstmLayers] = useState(2);
  const [lstmDropout, setLstmDropout] = useState(0.2);
  const [lstmEpochs, setLstmEpochs] = useState(100);

  // Isolation Forest
  const [ifContamination, setIfContamination] = useState(0.08);
  const [ifEstimators, setIfEstimators] = useState(100);
  const [ifMaxFeatures, setIfMaxFeatures] = useState(1.0);
  const [ifMaxSamples, setIfMaxSamples] = useState(256);

  // Prophet
  const [prophetCPS, setProphetCPS] = useState(0.05);
  const [prophetSPS, setProphetSPS] = useState(10.0);
  const [prophetHorizon, setProphetHorizon] = useState(24);
  const [prophetSeasonMode, setProphetSeasonMode] = useState<"additive" | "multiplicative">("additive");
  const [prophetCongThresh, setProphetCongThresh] = useState(85);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl px-5 py-4 flex items-center gap-4"
        style={{ background: "linear-gradient(135deg, rgba(139,92,246,0.10) 0%, rgba(99,102,241,0.06) 100%)", border: "1px solid rgba(139,92,246,0.2)" }}>
        <div className="w-10 h-10 rounded-xl flex items-center justify-center"
          style={{ background: "linear-gradient(135deg, #8b5cf6, #6366f1)", boxShadow: "0 4px 12px rgba(139,92,246,0.35)" }}>
          <Sliders size={20} className="text-white" />
        </div>
        <div className="flex-1">
          <p className="font-bold text-sm" style={{ color: "#a78bfa" }}>Paramètres des Modèles</p>
          <p className="text-xs mt-0.5" style={{ color: "#555" }}>
            Configurez les hyperparamètres de chaque modèle de détection et de prédiction
          </p>
        </div>
        <div className="hidden md:flex items-center gap-2 text-xs px-3 py-1.5 rounded-lg"
          style={{ background: "rgba(139,92,246,0.1)", border: "1px solid rgba(139,92,246,0.25)" }}>
          <Settings size={12} style={{ color: "#8b5cf6" }} />
          <span style={{ color: "#a78bfa" }}>3 modèles configurables</span>
        </div>
      </div>

      {/* LSTM Autoencoder */}
      <ModelCard
        title="LSTM Autoencoder"
        subtitle="Détection d'anomalies par reconstruction — données séquentielles réseau"
        icon={<Brain size={20} style={{ color: "#06b6d4" }} />}
        color="#06b6d4"
        badge="Actif"
        metrics={[
          { label: "Précision", value: "77%" },
          { label: "MAE moy.", value: "4.4 Mbps" },
          { label: "Séquences", value: "4056" },
          { label: "Liens", value: "6" },
        ]}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <SliderField
            label="Seuil de reconstruction (threshold)"
            value={lstmThreshold} min={0.005} max={0.15} step={0.005}
            description="Score MSE au-dessus duquel une séquence est classée anomalie."
            color="#06b6d4"
            onChange={setLstmThreshold}
          />
          <SliderField
            label="Longueur de séquence"
            value={lstmSeqLen} min={6} max={72} step={6} unit=" h"
            description="Nombre de pas de temps (heures) dans chaque fenêtre d'entrée."
            color="#06b6d4"
            onChange={setLstmSeqLen}
          />
          <SliderField
            label="Unités cachées (hidden units)"
            value={lstmHidden} min={16} max={256} step={16} unit=" u"
            description="Nombre de neurones LSTM dans chaque couche cachée."
            color="#06b6d4"
            onChange={setLstmHidden}
          />
          <SliderField
            label="Nombre de couches LSTM"
            value={lstmLayers} min={1} max={5} step={1}
            description="Profondeur du réseau LSTM (couches empilées)."
            color="#06b6d4"
            onChange={setLstmLayers}
          />
          <SliderField
            label="Taux de dropout"
            value={lstmDropout} min={0} max={0.5} step={0.05}
            description="Régularisation par abandon de neurones (prévient le surapprentissage)."
            color="#06b6d4"
            onChange={setLstmDropout}
          />
          <SliderField
            label="Epochs d'entraînement"
            value={lstmEpochs} min={10} max={500} step={10}
            description="Nombre de passages complets sur le jeu d'entraînement."
            color="#06b6d4"
            onChange={setLstmEpochs}
          />
        </div>

        {/* Threshold preview per link */}
        <div className="rounded-xl p-4" style={{ background: "#111", border: "1px solid #1a1a1a" }}>
          <p className="text-xs font-semibold mb-3" style={{ color: "#666" }}>
            Comparaison seuil configuré vs seuils réels par liaison
          </p>
          <div className="space-y-2">
            {[
              { link: "GAB_0012→GAB_0016", thresh: 0.040693 },
              { link: "GAB_0016→GAB_0027", thresh: 0.022397 },
              { link: "GAB_0027→GAB_0016", thresh: 0.021777 },
              { link: "GAB_0027→GAB_0012", thresh: 0.016373 },
              { link: "GAB_0016→GAB_0012", thresh: 0.060162 },
              { link: "GAB_0012→GAB_0027", thresh: 0.016690 },
            ].map(({ link, thresh }) => {
              const isAbove = lstmThreshold > thresh;
              return (
                <div key={link} className="flex items-center gap-3">
                  <span className="text-xs font-mono w-40 flex-shrink-0" style={{ color: "#888" }}>{link}</span>
                  <div className="flex-1 h-1.5 rounded-full relative" style={{ background: "#1a1a1a" }}>
                    <div className="absolute h-full rounded-full" style={{ width: `${Math.min(thresh / 0.15, 1) * 100}%`, background: "#444" }} />
                    <div className="absolute h-full rounded-full opacity-60" style={{ width: `${Math.min(lstmThreshold / 0.15, 1) * 100}%`, background: "#06b6d4" }} />
                  </div>
                  <span className="text-xs font-mono w-20 text-right" style={{ color: isAbove ? "#22c55e" : "#ef4444" }}>
                    {thresh.toFixed(6)}
                  </span>
                  <span className="text-xs w-20 text-right" style={{ color: isAbove ? "#22c55e" : "#ef4444" }}>
                    {isAbove ? "✓ plus strict" : "↑ trop bas"}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </ModelCard>

      {/* Isolation Forest */}
      <ModelCard
        title="Isolation Forest"
        subtitle="Détection d'anomalies non supervisée par isolation aléatoire des points atypiques"
        icon={<Brain size={20} style={{ color: "#6366f1" }} />}
        color="#6366f1"
        badge="Actif"
        metrics={[
          { label: "Précision", value: "95%" },
          { label: "Rappel", value: "87%" },
          { label: "F1-Score", value: "0.90" },
          { label: "Contamination", value: `${(ifContamination * 100).toFixed(0)}%` },
        ]}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <SliderField
            label="Contamination (taux anomalies)"
            value={ifContamination} min={0.01} max={0.30} step={0.01}
            description="Proportion estimée d'anomalies dans le jeu de données d'entraînement."
            color="#6366f1"
            onChange={setIfContamination}
          />
          <SliderField
            label="Nombre d'estimateurs"
            value={ifEstimators} min={50} max={500} step={50}
            description="Nombre d'arbres d'isolation. Plus c'est élevé, plus c'est précis mais lent."
            color="#6366f1"
            onChange={setIfEstimators}
          />
          <SliderField
            label="Max features"
            value={ifMaxFeatures} min={0.1} max={1.0} step={0.1}
            description="Fraction des features utilisées pour entraîner chaque arbre."
            color="#6366f1"
            onChange={setIfMaxFeatures}
          />
          <SliderField
            label="Max samples"
            value={ifMaxSamples} min={64} max={1024} step={64}
            description="Taille de l'échantillon pour entraîner chaque arbre isolant."
            color="#6366f1"
            onChange={setIfMaxSamples}
          />
        </div>

        {/* Contamination visual */}
        <div className="rounded-xl p-4" style={{ background: "#111" }}>
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-semibold" style={{ color: "#666" }}>Visualisation — contamination appliquée</p>
            <span className="text-xs font-bold" style={{ color: "#6366f1" }}>{(ifContamination * 100).toFixed(0)}% anomalies attendues</span>
          </div>
          <div className="flex h-6 rounded-lg overflow-hidden gap-0.5">
            <div className="h-full rounded-l-lg" style={{ width: `${(1 - ifContamination) * 100}%`, background: "rgba(34,197,94,0.25)" }} />
            <div className="h-full rounded-r-lg" style={{ width: `${ifContamination * 100}%`, background: "rgba(99,102,241,0.6)" }} />
          </div>
          <div className="flex justify-between mt-1 text-xs" style={{ color: "#444" }}>
            <span>Normal ({((1 - ifContamination) * 100).toFixed(0)}%)</span>
            <span style={{ color: "#6366f1" }}>Anomalies ({(ifContamination * 100).toFixed(0)}%)</span>
          </div>
        </div>
      </ModelCard>

      {/* Prophet */}
      <ModelCard
        title="Prophet — Prédiction de Congestion"
        subtitle="Modèle de prévision de séries temporelles — congestion réseau (Orange Tunisie)"
        icon={<Settings size={20} style={{ color: ORANGE }} />}
        color={ORANGE}
        badge="Prédiction"
        metrics={[
          { label: "MAE moy.", value: "4.2 Mbps" },
          { label: "MAPE moy.", value: "18.1%" },
          { label: "Liaisons", value: "6" },
          { label: "Horizon", value: `${prophetHorizon}h` },
        ]}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <SliderField
            label="Changepoint prior scale"
            value={prophetCPS} min={0.001} max={0.5} step={0.005}
            description="Contrôle la flexibilité du modèle face aux changements de tendance. Plus élevé = plus flexible."
            color={ORANGE}
            onChange={setProphetCPS}
          />
          <SliderField
            label="Seasonality prior scale"
            value={prophetSPS} min={1} max={50} step={1}
            description="Régularisation de la composante saisonnière. Plus élevé = saisonnalité plus prononcée."
            color={ORANGE}
            onChange={setProphetSPS}
          />
          <SliderField
            label="Horizon de prédiction"
            value={prophetHorizon} min={1} max={72} step={1} unit=" h"
            description="Nombre d'heures à prédire dans le futur à partir de la dernière mesure connue."
            color={ORANGE}
            onChange={setProphetHorizon}
          />
          <SliderField
            label="Seuil congestion (% P90)"
            value={prophetCongThresh} min={50} max={100} step={1} unit="%"
            description="Pourcentage du 90e percentile historique à partir duquel on déclenche une alerte congestion."
            color={ORANGE}
            onChange={setProphetCongThresh}
          />
        </div>

        {/* Seasonality mode */}
        <div>
          <label className="text-xs font-semibold block mb-2" style={{ color: "#ccc" }}>Mode de saisonnalité</label>
          <div className="flex gap-2">
            {(["additive", "multiplicative"] as const).map((mode) => (
              <button key={mode}
                onClick={() => setProphetSeasonMode(mode)}
                className="flex-1 py-2 rounded-lg text-xs font-semibold transition-all"
                style={{
                  background: prophetSeasonMode === mode ? `${ORANGE}20` : "#111",
                  border: `1px solid ${prophetSeasonMode === mode ? `${ORANGE}50` : "#2a2a2a"}`,
                  color: prophetSeasonMode === mode ? ORANGE : "#555",
                }}>
                {mode === "additive" ? "Additif" : "Multiplicatif"}
              </button>
            ))}
          </div>
          <p className="text-xs mt-1.5" style={{ color: "#444" }}>
            {prophetSeasonMode === "additive"
              ? "L'amplitude des variations saisonnières reste constante."
              : "L'amplitude varie proportionnellement au niveau du trafic."}
          </p>
        </div>

        {/* Classification thresholds visual */}
        <div className="rounded-xl p-4" style={{ background: "#111" }}>
          <p className="text-xs font-semibold mb-3" style={{ color: "#666" }}>Seuils de classification basés sur {prophetCongThresh}% P90</p>
          <div className="flex h-5 rounded-lg overflow-hidden">
            {[
              { label: "Normal", pct: 60, color: "#22c55e" },
              { label: "Légère", pct: 15, color: "#84cc16" },
              { label: "Attention", pct: (prophetCongThresh - 75 > 0 ? prophetCongThresh - 75 : 10), color: "#f97316" },
              { label: "Alerte", pct: 10, color: "#ef4444" },
            ].map(({ label, pct, color }) => (
              <div key={label} title={`${label}`} className="h-full flex items-center justify-center"
                style={{ width: `${pct}%`, background: color, opacity: 0.7 }}>
                <span className="text-white font-bold" style={{ fontSize: "8px" }}>{label}</span>
              </div>
            ))}
          </div>
          <div className="flex justify-between mt-1 text-xs" style={{ color: "#444" }}>
            <span>0%</span>
            <span>60%</span>
            <span>75%</span>
            <span>85%</span>
            <span>{prophetCongThresh}%</span>
          </div>
        </div>
      </ModelCard>
    </div>
  );
}
