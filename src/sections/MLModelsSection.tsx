import { Brain, Target, TrendingUp, Award } from "lucide-react";
import { mlModels, confusionMatrixIF, confusionMatrixLSTM } from "../data/mockData";
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Legend,
} from "recharts";

const radarData = [
  { metric: "Accuracy", if: 95, lstm: 77 },
  { metric: "Precision", if: 93, lstm: 82 },
  { metric: "Recall", if: 87, lstm: 74 },
  { metric: "F1-Score", if: 90, lstm: 78 },
  { metric: "AUC-ROC", if: 96, lstm: 81 },
];

const barData = [
  { metric: "Accuracy", "Isolation Forest": 0.95, "LSTM Autoencoder": 0.77 },
  { metric: "Precision", "Isolation Forest": 0.93, "LSTM Autoencoder": 0.82 },
  { metric: "Recall", "Isolation Forest": 0.87, "LSTM Autoencoder": 0.74 },
  { metric: "F1-Score", "Isolation Forest": 0.90, "LSTM Autoencoder": 0.78 },
];

function ConfusionMatrix({ tp, fp, fn, tn, model, color }: { tp: number; fp: number; fn: number; tn: number; model: string; color: string }) {
  const total = tp + fp + fn + tn;
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
      <div className="flex items-center gap-2 mb-4">
        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: color }} />
        <h4 className="text-white font-semibold text-sm">{model}</h4>
        <span className="text-gray-600 text-xs">— Matrice de confusion</span>
      </div>

      <div className="mb-3 text-center">
        <p className="text-gray-600 text-xs mb-1">Prédit →</p>
      </div>

      <div className="grid grid-cols-[auto_1fr_1fr] gap-1 text-xs mb-4">
        <div />
        <div className="text-center text-gray-500 font-medium pb-1">Positif</div>
        <div className="text-center text-gray-500 font-medium pb-1">Négatif</div>

        <div className="text-gray-500 font-medium self-center pr-2 writing-mode-vertical text-xs">Réel Pos.</div>
        <div className="bg-emerald-950/60 border border-emerald-800/50 rounded-lg p-3 text-center">
          <p className="text-emerald-400 font-bold text-lg">{tp}</p>
          <p className="text-emerald-600 text-xs">VP (TP)</p>
        </div>
        <div className="bg-red-950/60 border border-red-800/50 rounded-lg p-3 text-center">
          <p className="text-red-400 font-bold text-lg">{fn}</p>
          <p className="text-red-600 text-xs">FN</p>
        </div>

        <div className="text-gray-500 font-medium self-center pr-2 text-xs">Réel Nég.</div>
        <div className="bg-orange-950/60 border border-orange-800/50 rounded-lg p-3 text-center">
          <p className="text-orange-400 font-bold text-lg">{fp}</p>
          <p className="text-orange-600 text-xs">FP</p>
        </div>
        <div className="bg-emerald-950/60 border border-emerald-800/50 rounded-lg p-3 text-center">
          <p className="text-emerald-400 font-bold text-lg">{tn}</p>
          <p className="text-emerald-600 text-xs">VN (TN)</p>
        </div>
      </div>

      <div className="text-xs text-gray-600 text-center">Total: {total} échantillons</div>
    </div>
  );
}

export default function MLModelsSection() {
  return (
    <div className="space-y-6">
      {/* Model Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {mlModels.map((model) => (
          <div key={model.name} className="bg-gray-900 border border-gray-800 rounded-2xl p-5 hover:border-gray-700 transition-all">
            <div className="flex items-start justify-between mb-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ backgroundColor: `${model.color}20` }}>
                  <Brain size={20} style={{ color: model.color }} />
                </div>
                <div>
                  <h3 className="text-white font-semibold text-base">{model.name}</h3>
                  <p className="text-gray-500 text-xs">Entraîné sur {model.trainedOn}</p>
                </div>
              </div>
              <span className="bg-emerald-500/10 text-emerald-400 text-xs px-2.5 py-1 rounded-full font-medium border border-emerald-500/20 flex items-center gap-1">
                <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse" />
                Actif
              </span>
            </div>

            {/* Metrics */}
            <div className="grid grid-cols-2 gap-3 mb-5">
              {[
                { label: "Accuracy", value: model.accuracy, icon: Target },
                { label: "Precision", value: model.precision, icon: Award },
                { label: "Recall", value: model.recall, icon: TrendingUp },
                { label: "F1-Score", value: model.f1Score, icon: Brain },
              ].map(({ label, value, icon: Icon }) => (
                <div key={label} className="bg-gray-800 rounded-xl p-3">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-gray-500 text-xs">{label}</span>
                    <Icon size={12} className="text-gray-600" />
                  </div>
                  <p className="text-white font-bold text-xl mb-1">{(value * 100).toFixed(0)}%</p>
                  <div className="w-full h-1 bg-gray-700 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-1000"
                      style={{ width: `${value * 100}%`, backgroundColor: model.color }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-gray-800 flex items-center justify-between">
              <span className="text-gray-600 text-xs">Dernière MAJ: {model.lastUpdate}</span>
              <button className="text-xs text-indigo-400 hover:text-indigo-300 transition-colors font-medium">Voir détails →</button>
            </div>
          </div>
        ))}
      </div>

      {/* Comparison Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Bar comparison */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
          <h3 className="text-white font-semibold text-base mb-1">Comparaison des Métriques</h3>
          <p className="text-gray-500 text-xs mb-5">Isolation Forest vs LSTM Autoencoder</p>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={barData} margin={{ top: 5, right: 10, left: -20, bottom: 5 }} barGap={4}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" vertical={false} />
              <XAxis dataKey="metric" tick={{ fill: "#6b7280", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis domain={[0, 1]} tick={{ fill: "#6b7280", fontSize: 11 }} axisLine={false} tickLine={false}
                tickFormatter={(v) => `${(v * 100).toFixed(0)}%`}
              />
              <Tooltip
                contentStyle={{ background: "#111827", border: "1px solid #374151", borderRadius: "8px", color: "#f9fafb", fontSize: "12px" }}
                formatter={(v: any) => [`${(v * 100).toFixed(0)}%`]}
              />
              <Legend formatter={(v) => <span style={{ color: "#9ca3af", fontSize: "11px" }}>{v}</span>} />
              <Bar dataKey="Isolation Forest" fill="#6366f1" radius={[4, 4, 0, 0]} />
              <Bar dataKey="LSTM Autoencoder" fill="#06b6d4" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Radar */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
          <h3 className="text-white font-semibold text-base mb-1">Radar de Performance</h3>
          <p className="text-gray-500 text-xs mb-5">Vue multidimensionnelle des modèles</p>
          <ResponsiveContainer width="100%" height={240}>
            <RadarChart data={radarData} margin={{ top: 10, right: 30, left: 30, bottom: 10 }}>
              <PolarGrid stroke="#374151" />
              <PolarAngleAxis dataKey="metric" tick={{ fill: "#9ca3af", fontSize: 11 }} />
              <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fill: "#6b7280", fontSize: 9 }} />
              <Tooltip
                contentStyle={{ background: "#111827", border: "1px solid #374151", borderRadius: "8px", color: "#f9fafb", fontSize: "12px" }}
                formatter={(v: any) => [`${v}%`]}
              />
              <Legend formatter={(v) => <span style={{ color: "#9ca3af", fontSize: "11px" }}>{v}</span>} />
              <Radar name="Isolation Forest" dataKey="if" stroke="#6366f1" fill="#6366f1" fillOpacity={0.25} strokeWidth={2} />
              <Radar name="LSTM Autoencoder" dataKey="lstm" stroke="#06b6d4" fill="#06b6d4" fillOpacity={0.25} strokeWidth={2} />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Confusion Matrices */}
      <div>
        <h3 className="text-white font-semibold text-base mb-1 px-0.5">Matrices de Confusion</h3>
        <p className="text-gray-500 text-xs mb-4 px-0.5">Évaluation des prédictions sur le jeu de test</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ConfusionMatrix {...confusionMatrixIF} model="Isolation Forest" color="#6366f1" />
          <ConfusionMatrix {...confusionMatrixLSTM} model="LSTM Autoencoder" color="#06b6d4" />
        </div>
      </div>
    </div>
  );
}
