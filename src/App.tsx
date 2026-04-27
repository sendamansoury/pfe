import { useState } from "react";
import Sidebar from "./components/Sidebar";
import Header from "./components/Header";
import AlertBanner from "./components/AlertBanner";
import OverviewSection from "./sections/OverviewSection";
import TrafficSection from "./sections/TrafficSection";
import AnomaliesSection from "./sections/AnomaliesSection";
import PredictionSection from "./sections/PredictionSection";
import MLModelsSection from "./sections/MLModelsSection";
import TopologySection from "./sections/TopologySection";
import ParametersSection from "./sections/ParametersSection";

const sectionMeta: Record<string, { title: string; subtitle: string }> = {
  overview:   { title: "Vue Générale du Réseau",        subtitle: "Tableau de bord — Détection d'Anomalies & Prédiction de Congestion | Orange Tunisie" },
  topology:   { title: "Topologie Réseau Tunisie",      subtitle: "Carte des liaisons GAB_0012 · GAB_0016 · GAB_0027 — Gabès · Sfax · Médenine" },
  traffic:    { title: "Trafic Réseau",                 subtitle: "Analyse du trafic entrant et sortant — Évolution temporelle | Orange Tunisie" },
  anomalies:  { title: "Détection des Anomalies",       subtitle: "Anomalies LSTM Autoencoder par liaison réseau | Orange Tunisie" },
  prediction: { title: "Prédiction de Congestion",      subtitle: "Prévisions Prophet 24h — Valeurs réelles vs prédites — Tableau & graphiques | Orange Tunisie" },
  "ml-models":{ title: "Modèles de Machine Learning",   subtitle: "Performance — Isolation Forest & LSTM Autoencoder | Orange Tunisie" },
  parameters: { title: "Paramètres des Modèles",        subtitle: "Configuration LSTM Autoencoder · Isolation Forest · Prophet | Orange Tunisie" },
};

export default function App() {
  const [activeSection, setActiveSection] = useState("overview");

  const meta = sectionMeta[activeSection] ?? sectionMeta["overview"];

  const renderSection = () => {
    switch (activeSection) {
      case "overview":   return <OverviewSection />;
      case "topology":   return <TopologySection />;
      case "traffic":    return <TrafficSection />;
      case "anomalies":  return <AnomaliesSection />;
      case "prediction": return <PredictionSection />;
      case "ml-models":  return <MLModelsSection />;
      case "parameters": return <ParametersSection />;
      default:           return <OverviewSection />;
    }
  };

  const showAlert = activeSection === "overview" || activeSection === "anomalies" || activeSection === "topology";

  return (
    <div className="min-h-screen" style={{ background: "#0f0f0f", fontFamily: "'Inter', sans-serif" }}>
      <Sidebar activeSection={activeSection} onSectionChange={setActiveSection} />

      <div className="ml-64">
        <Header title={meta.title} subtitle={meta.subtitle} />
        {showAlert && <AlertBanner />}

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
