import { useState } from "react";
import Sidebar from "./components/Sidebar";
import Header from "./components/Header";
import OverviewSection from "./sections/OverviewSection";
import TrafficSection from "./sections/TrafficSection";
import MLModelsSection from "./sections/MLModelsSection";
import PredictionSection from "./sections/PredictionSection";
import AnomaliesSection from "./sections/AnomaliesSection";

const sectionMeta: Record<string, { title: string; subtitle: string }> = {
  overview:   { title: "Vue Globale et Topologie Réseaux", subtitle: "Vue consolidée de la topologie et des interfaces réseau | Orange Tunisie" },
  traffic:    { title: "Analyse Réseaux",            subtitle: "Visualisation brute par interface: trafic, multicast et disponibilité | Orange Tunisie" },
  "ml-models":{ title: "Détection Anomalie",          subtitle: "Détection d'anomalies — Isolation Forest & LSTM Autoencoder | Orange Tunisie" },
  prediction: { title: "Prédiction de Congestion",  subtitle: "Prévisions Prophet 24h — Valeurs réelles vs prédites — Tableau & graphiques | Orange Tunisie" },
  anomalies:  { title: "Alertes",                   subtitle: "Rapport d'anomalies LSTM & Autoencoder par liaison | Orange Tunisie" },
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

      </div>
    </div>
  );
}
