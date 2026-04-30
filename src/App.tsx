import { useState } from "react";
import Sidebar from "./components/Sidebar";
import Header from "./components/Header";
import OverviewSection from "./sections/OverviewSection";
import TrafficSection from "./sections/TrafficSection";
import MLModelsSection from "./sections/MLModelsSection";
import PredictionSection from "./sections/PredictionSection";
import AnomaliesSection from "./sections/AnomaliesSection";
import ParametersSection from "./sections/ParametersSection";

const sectionMeta: Record<string, { title: string; subtitle: string }> = {
  overview:   { title: "Vue Globale et Topologie Réseaux", subtitle: "Vue consolidée de la topologie et des interfaces réseau | Orange Tunisie" },
  traffic:    { title: "Analyse Réseaux",            subtitle: "Visualisation brute par interface: trafic, multicast et disponibilité | Orange Tunisie" },
  "ml-models":{ title: "Détection ML",              subtitle: "Détection d'anomalies — Isolation Forest & LSTM Autoencoder | Orange Tunisie" },
  prediction: { title: "Prédiction de Congestion",  subtitle: "Prévisions Prophet 24h — Valeurs réelles vs prédites — Tableau & graphiques | Orange Tunisie" },
  anomalies:  { title: "Alertes",                   subtitle: "Rapport d'anomalies LSTM & Autoencoder par liaison | Orange Tunisie" },
  parameters: { title: "Paramètres des Modèles",    subtitle: "Configuration LSTM Autoencoder · Isolation Forest · Prophet | Orange Tunisie" },
};

export default function App() {
  const [activeSection, setActiveSection] = useState("overview");

  const meta = sectionMeta[activeSection] ?? sectionMeta["overview"];

  const renderSection = () => {
    switch (activeSection) {
      case "overview":   return <OverviewSection />;
      case "traffic":    return <TrafficSection />;
      case "ml-models":  return <MLModelsSection />;
      case "prediction": return <PredictionSection />;
      case "anomalies":  return <AnomaliesSection />;
      case "parameters": return <ParametersSection />;
      default:           return <OverviewSection />;
    }
  };

  return (
    <div className="min-h-screen" style={{ background: "#0f0f0f", fontFamily: "'Inter', sans-serif" }}>
      <Sidebar activeSection={activeSection} onSectionChange={setActiveSection} />

      <div className="ml-64">
        <Header title={meta.title} subtitle={meta.subtitle} />

        <main className="p-6">
          {renderSection()}
        </main>

        <footer className="px-6 py-4 mt-2" style={{ borderTop: "1px solid #1a1a1a" }}>
          <div className="flex flex-col sm:flex-row items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="w-5 h-5 rounded flex items-center justify-center"
                style={{ background: "linear-gradient(135deg,#FF6600,#FF8C00)" }}>
                <span className="text-white font-black" style={{ fontSize: "9px" }}>O</span>
              </div>
              <p className="text-xs" style={{ color: "#333" }}>
                <span style={{ color: "#FF6600", fontWeight: 600 }}>Orange Tunisie</span> — Système de Détection d'Anomalies & Prédiction de Congestion Réseau — PFE 2025
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs" style={{ color: "#333" }}>
              <span>Isolation Forest</span>
              <span style={{ color: "#222" }}>•</span>
              <span>LSTM Autoencoder</span>
              <span style={{ color: "#222" }}>•</span>
              <span>Prophet</span>
              <span style={{ color: "#222" }}>•</span>
              <span style={{ color: "#FF6600" }}>v3.0.0</span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
