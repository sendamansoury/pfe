import { useState } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { DataProvider } from "./context/DataContext";
import Sidebar from "./components/Sidebar";
import Header from "./components/Header";
import OverviewSection from "./sections/OverviewSection";
import TrafficSection from "./sections/TrafficSection";
import MLModelsSection from "./sections/MLModelsSection";
import PredictionSection from "./sections/PredictionSection";
import AnomaliesSection from "./sections/AnomaliesSection";
import UsersSection from "./sections/UsersSection";
import LoginPage from "./pages/LoginPage";

// Sections accessible by each role
const ADMIN_SECTIONS    = ["overview", "traffic", "ml-models", "prediction", "anomalies", "users"];
const ENGINEER_SECTIONS = ["overview", "traffic", "ml-models", "prediction", "anomalies"];

const sectionMeta: Record<string, { title: string; subtitle: string }> = {
  overview:   { title: "Vue Globale et Topologie Réseaux",   subtitle: "Vue consolidée de la topologie et des interfaces réseau | Orange Tunisie" },
  traffic:    { title: "Analyse Réseaux",                     subtitle: "Visualisation brute par interface: trafic, multicast et disponibilité | Orange Tunisie" },
  "ml-models":{ title: "Détection Anomalie",                  subtitle: "Détection d'anomalies — Isolation Forest & LSTM Autoencoder | Orange Tunisie" },
  prediction: { title: "Prédiction de Congestion",            subtitle: "Prévisions Prophet 24h — Valeurs réelles vs prédites — Tableau & graphiques | Orange Tunisie" },
  anomalies:  { title: "Alertes",                             subtitle: "Congestion Alerte/Critique — tous modèles de prédiction | Orange Tunisie" },
  users:      { title: "Gestion des Comptes",                 subtitle: "Création et gestion des comptes utilisateurs | Orange Tunisie" },
};

function Dashboard() {
  const { user } = useAuth();
  const allowedSections = user?.role === "admin" ? ADMIN_SECTIONS : ENGINEER_SECTIONS;
  const [activeSection, setActiveSection] = useState(allowedSections[0]);

  const meta = sectionMeta[activeSection] ?? sectionMeta["overview"];

  const handleSectionChange = (section: string) => {
    if (allowedSections.includes(section)) setActiveSection(section);
  };

  const renderSection = () => {
    switch (activeSection) {
      case "overview":   return <OverviewSection />;
      case "traffic":    return <TrafficSection />;
      case "ml-models":  return <MLModelsSection />;
      case "prediction": return <PredictionSection />;
      case "anomalies":  return <AnomaliesSection />;
      case "users":      return <UsersSection />;
      default:           return <OverviewSection />;
    }
  };

  return (
    <div className="min-h-screen" style={{ background: "#0f0f0f", fontFamily: "'Inter', sans-serif" }}>
      <Sidebar
        activeSection={activeSection}
        onSectionChange={handleSectionChange}
        allowedSections={allowedSections}
      />

      <div className="ml-64">
        <Header title={meta.title} subtitle={meta.subtitle} />
<main className="p-6">
          {renderSection()}
        </main>
      </div>
    </div>
  );
}

function AppRoutes() {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) return <LoginPage />;
  return (
    <DataProvider>
      <Dashboard />
    </DataProvider>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}
