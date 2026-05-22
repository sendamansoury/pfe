import { useState, useEffect, useRef } from "react";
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
import LogsSection from "./sections/LogsSection";
import AccessDenied from "./components/AccessDenied";
import LoginPage from "./pages/LoginPage";
import { api } from "./api/client";

// Sections accessible by each role
const ADMIN_SECTIONS    = ["overview", "traffic", "ml-models", "prediction", "anomalies", "users", "logs"];
const ENGINEER_SECTIONS = ["overview", "traffic", "ml-models", "prediction", "anomalies"];
const MONITOR_SECTIONS  = ["overview", "traffic", "anomalies"];

const sectionMeta: Record<string, { title: string; subtitle: string }> = {
  overview:   { title: "Vue Globale et Topologie Réseaux",   subtitle: "Vue consolidée de la topologie et des interfaces réseau | Orange Tunisie" },
  traffic:    { title: "Analyse Réseaux",                     subtitle: "Visualisation brute par interface: trafic, multicast et disponibilité | Orange Tunisie" },
  "ml-models":{ title: "Détection Anomalie",                  subtitle: "Détection d'anomalies — Isolation Forest & LSTM Autoencoder | Orange Tunisie" },
  prediction: { title: "Prédiction de Congestion",            subtitle: "Prévisions Prophet 24h — Valeurs réelles vs prédites — Tableau & graphiques | Orange Tunisie" },
  anomalies:  { title: "Dashboard",                           subtitle: "Congestion Alerte/Critique — tous modèles de prédiction | Orange Tunisie" },
  users:      { title: "Gestion des rôles et permissions",    subtitle: "Gestion des comptes, rôles et contrôle d'accès RBAC | Orange Tunisie" },
  logs:       { title: "Journal d'activité",                  subtitle: "Historique des actions utilisateurs — Connexions, consultations et opérations | Orange Tunisie" },
};

const SECTION_ACTION: Record<string, string> = {
  overview:   "Vue Globale consultée",
  traffic:    "Analyse Réseau consultée",
  "ml-models":"Détection Anomalies consultée",
  prediction: "Prédiction Congestion consultée",
  anomalies:  "Alertes consultées",
  users:      "Gestion Comptes consultée",
  logs:       "Journal d'activité consulté",
};

function Dashboard() {
  const { user } = useAuth();
  const allowedSections =
    user?.role === "admin"   ? ADMIN_SECTIONS    :
    user?.role === "monitor" ? MONITOR_SECTIONS  :
    ENGINEER_SECTIONS;
  const [activeSection, setActiveSection] = useState(allowedSections[0]);
  const prevSection = useRef<string | null>(null);

  const meta = sectionMeta[activeSection] ?? sectionMeta["overview"];

  useEffect(() => {
    if (prevSection.current === activeSection) return;
    prevSection.current = activeSection;
    const action = SECTION_ACTION[activeSection];
    if (action) api.trackActivity(action).catch(() => {});
  }, [activeSection]);

  const handleSectionChange = (section: string) => {
    if (allowedSections.includes(section)) setActiveSection(section);
  };

  const renderSection = () => {
    if (!allowedSections.includes(activeSection)) {
      return <AccessDenied onBack={() => setActiveSection(allowedSections[0])} />;
    }
    switch (activeSection) {
      case "overview":   return <OverviewSection />;
      case "traffic":    return <TrafficSection />;
      case "ml-models":  return <MLModelsSection />;
      case "prediction": return <PredictionSection />;
      case "anomalies":  return <AnomaliesSection />;
      case "users":      return <UsersSection />;
      case "logs":       return <LogsSection />;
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
