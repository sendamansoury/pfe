// Sidebar component — Orange Tunisie
import {
  LayoutDashboard,
  Activity,
  AlertTriangle,
  Brain,
  Server,
  History,
  Settings,
  ChevronRight,
  TrendingUp,
} from "lucide-react";

interface SidebarProps {
  activeSection: string;
  onSectionChange: (section: string) => void;
}

const navItems = [
  { id: "overview", label: "Vue Générale", icon: LayoutDashboard },
  { id: "traffic", label: "Trafic Réseau", icon: Activity },
  { id: "anomalies", label: "Anomalies", icon: AlertTriangle },
  { id: "prediction", label: "Prédiction Congestion", icon: TrendingUp },
  { id: "ml-models", label: "Modèles ML", icon: Brain },
  { id: "devices", label: "Équipements", icon: Server },
  { id: "history", label: "Historique", icon: History },
];

export default function Sidebar({ activeSection, onSectionChange }: SidebarProps) {
  return (
    <aside className="fixed left-0 top-0 h-full w-64 flex flex-col z-50"
      style={{ background: "#1a1a1a", borderRight: "1px solid #2a2a2a" }}>

      {/* Logo Orange Tunisie */}
      <div className="px-5 py-4 flex flex-col items-center" style={{ borderBottom: "1px solid #2a2a2a" }}>
        {/* Orange logo block */}
        <div className="flex items-center gap-3 w-full">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 shadow-lg"
            style={{ background: "linear-gradient(135deg, #FF6600 0%, #FF8C00 100%)", boxShadow: "0 4px 15px rgba(255,102,0,0.4)" }}
          >
            {/* Orange square logo style */}
            <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
              <rect x="1" y="1" width="8" height="8" rx="1.5" fill="white" />
              <rect x="13" y="1" width="8" height="8" rx="1.5" fill="white" opacity="0.7" />
              <rect x="1" y="13" width="8" height="8" rx="1.5" fill="white" opacity="0.7" />
              <rect x="13" y="13" width="8" height="8" rx="1.5" fill="white" opacity="0.4" />
            </svg>
          </div>
          <div>
            <p className="font-extrabold text-sm leading-none" style={{ color: "#FF6600" }}>
              Orange Tunisie
            </p>
            <p className="text-xs mt-0.5" style={{ color: "#666" }}>Network Operations</p>
          </div>
        </div>
        {/* Subtitle */}
        <div className="mt-3 w-full rounded-lg px-3 py-2" style={{ background: "#FF660015", border: "1px solid #FF660030" }}>
          <p className="text-xs font-semibold text-center leading-tight" style={{ color: "#FF8C00" }}>
            Détection d'Anomalies &<br />Prédiction de Congestion
          </p>
        </div>
      </div>

      {/* Status Badge */}
      <div className="px-4 py-3 mx-3 mt-4 rounded-lg" style={{ background: "#111", border: "1px solid #2a2a2a" }}>
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse inline-block" />
          <span className="text-emerald-400 text-xs font-medium">Surveillance Active</span>
        </div>
        <p className="text-xs mt-1" style={{ color: "#555" }}>Dernière analyse: il y a 2 min</p>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 mt-4 space-y-0.5 overflow-y-auto">
        <p className="text-xs uppercase font-semibold tracking-widest px-3 py-2" style={{ color: "#444" }}>Navigation</p>
        {navItems.map(({ id, label, icon: Icon }) => {
          const isActive = activeSection === id;
          return (
            <button
              key={id}
              onClick={() => onSectionChange(id)}
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 group"
              style={isActive ? {
                background: "linear-gradient(135deg, #FF6600 0%, #FF8C00 100%)",
                color: "white",
                boxShadow: "0 4px 12px rgba(255,102,0,0.35)"
              } : {
                color: "#888",
              }}
              onMouseEnter={e => { if (!isActive) { (e.currentTarget as HTMLButtonElement).style.background = "#2a2a2a"; (e.currentTarget as HTMLButtonElement).style.color = "#fff"; } }}
              onMouseLeave={e => { if (!isActive) { (e.currentTarget as HTMLButtonElement).style.background = "transparent"; (e.currentTarget as HTMLButtonElement).style.color = "#888"; } }}
            >
              <Icon size={18} style={{ color: isActive ? "white" : "#666", flexShrink: 0 }} />
              <span className="flex-1 text-left">{label}</span>
              {isActive && <ChevronRight size={14} style={{ color: "#FFD0A0" }} />}
              {id === "anomalies" && !isActive && (
                <span className="text-white text-xs px-1.5 py-0.5 rounded-full font-bold" style={{ background: "#FF6600" }}>5</span>
              )}
              {id === "prediction" && !isActive && (
                <span className="text-white text-xs px-1.5 py-0.5 rounded-full font-bold" style={{ background: "#f97316" }}>New</span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom */}
      <div className="px-3 pb-4 pt-4" style={{ borderTop: "1px solid #2a2a2a" }}>
        <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all mb-3"
          style={{ color: "#666" }}
          onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = "#2a2a2a"; (e.currentTarget as HTMLButtonElement).style.color = "#fff"; }}
          onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = "transparent"; (e.currentTarget as HTMLButtonElement).style.color = "#666"; }}
        >
          <Settings size={18} style={{ color: "#555" }} />
          <span>Paramètres</span>
        </button>
        <div className="px-2">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
              style={{ background: "linear-gradient(135deg, #FF6600, #FF8C00)" }}>
              <span className="text-white text-xs font-bold">OT</span>
            </div>
            <div>
              <p className="text-xs font-medium" style={{ color: "#ccc" }}>Admin Réseau</p>
              <p className="text-xs" style={{ color: "#555" }}>noc@orange.tn</p>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
