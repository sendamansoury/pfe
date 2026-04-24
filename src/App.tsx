import { useState } from "react";
import Sidebar from "./components/Sidebar";
import Header from "./components/Header";
import AlertBanner from "./components/AlertBanner";
import OverviewSection from "./sections/OverviewSection";
import TrafficSection from "./sections/TrafficSection";
import AnomaliesSection from "./sections/AnomaliesSection";
import PredictionSection from "./sections/PredictionSection";
import MLModelsSection from "./sections/MLModelsSection";
import DevicesSection from "./sections/DevicesSection";
import HistorySection from "./sections/HistorySection";

const sectionMeta: Record<string, { title: string; subtitle: string }> = {
  overview: {
    title: "Vue Générale du Réseau",
    subtitle: "Tableau de bord — Détection d'Anomalies & Prédiction de Congestion | Orange Tunisie",
  },
  traffic: {
    title: "Trafic Réseau",
    subtitle: "Analyse du trafic entrant et sortant — Évolution temporelle | Orange Tunisie",
  },
  anomalies: {
    title: "Détection des Anomalies",
    subtitle: "Anomalies détectées par Isolation Forest & LSTM Autoencoder | Orange Tunisie",
  },
  prediction: {
    title: "Prédiction de Congestion",
    subtitle: "Prévision du trafic et détection précoce de congestion réseau | Orange Tunisie",
  },
  "ml-models": {
    title: "Modèles de Machine Learning",
    subtitle: "Performance et évaluation — Isolation Forest & LSTM Autoencoder | Orange Tunisie",
  },
  devices: {
    title: "Équipements Réseau",
    subtitle: "Inventaire et état des équipements surveillés | Orange Tunisie",
  },
  history: {
    title: "Historique des Anomalies",
    subtitle: "Analyse historique — 30 derniers jours | Orange Tunisie",
  },
};

export default function App() {
  const [activeSection, setActiveSection] = useState("overview");

  const meta = sectionMeta[activeSection] || sectionMeta["overview"];

  const renderSection = () => {
    switch (activeSection) {
      case "overview":   return <OverviewSection />;
      case "traffic":    return <TrafficSection />;
      case "anomalies":  return <AnomaliesSection />;
      case "prediction": return <PredictionSection />;
      case "ml-models":  return <MLModelsSection />;
      case "devices":    return <DevicesSection />;
      case "history":    return <HistorySection />;
      default:           return <OverviewSection />;
    }
  };

  const showAlert = activeSection === "overview" || activeSection === "anomalies";

  return (
    <div className="min-h-screen" style={{ background: "#111111", fontFamily: "'Inter', sans-serif" }}>
      {/* Sidebar */}
      <Sidebar activeSection={activeSection} onSectionChange={setActiveSection} />

      {/* Main Content */}
      <div className="ml-64">
        {/* Header */}
        <Header title={meta.title} subtitle={meta.subtitle} />

        {/* Alert Banner */}
        {showAlert && <AlertBanner />}

        {/* Page Content */}
        <main className="p-6">
          {renderSection()}
        </main>

        {/* Footer */}
        <footer className="px-6 py-4 mt-2" style={{ borderTop: "1px solid #222" }}>
          <div className="flex flex-col sm:flex-row items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="w-5 h-5 rounded flex items-center justify-center"
                style={{ background: "linear-gradient(135deg,#FF6600,#FF8C00)" }}>
                <span className="text-white font-black" style={{ fontSize: "9px" }}>O</span>
              </div>
              <p className="text-xs" style={{ color: "#444" }}>
                <span style={{ color: "#FF6600", fontWeight: 600 }}>Orange Tunisie</span> — Système de Détection d'Anomalies & Prédiction de Congestion Réseau — PFE 2025
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs" style={{ color: "#444" }}>
              <span>Isolation Forest</span>
              <span style={{ color: "#333" }}>•</span>
              <span>LSTM Autoencoder</span>
              <span style={{ color: "#333" }}>•</span>
              <span style={{ color: "#FF6600" }}>v2.4.1</span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
