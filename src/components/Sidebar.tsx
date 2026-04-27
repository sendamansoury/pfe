import {
  LayoutDashboard, Activity, AlertTriangle, Brain,
  Settings, ChevronRight, TrendingUp, Map, Sliders,
} from "lucide-react";

interface SidebarProps {
  activeSection: string;
  onSectionChange: (section: string) => void;
}

const navGroups = [
  {
    label: "Surveillance",
    items: [
      { id: "overview",  label: "Vue Générale",        icon: LayoutDashboard },
      { id: "topology",  label: "Topologie Réseau",    icon: Map, badge: "NEW" },
      { id: "traffic",   label: "Trafic Réseau",       icon: Activity },
      { id: "anomalies", label: "Anomalies LSTM",      icon: AlertTriangle, alert: true },
    ],
  },
  {
    label: "Prédiction & Modèles",
    items: [
      { id: "prediction", label: "Prédiction Congestion", icon: TrendingUp },
      { id: "ml-models",  label: "Modèles ML",            icon: Brain },
      { id: "parameters", label: "Paramètres Modèles",    icon: Sliders, badge: "NEW" },
    ],
  },
];

export default function Sidebar({ activeSection, onSectionChange }: SidebarProps) {
  return (
    <aside className="fixed left-0 top-0 h-full w-64 flex flex-col z-50"
      style={{ background: "#141414", borderRight: "1px solid #1f1f1f" }}>

      {/* Logo */}
      <div className="px-4 py-4 flex flex-col items-center" style={{ borderBottom: "1px solid #1f1f1f" }}>
        <div className="flex items-center gap-3 w-full">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: "linear-gradient(135deg, #FF6600, #FF8C00)", boxShadow: "0 4px 15px rgba(255,102,0,0.4)" }}>
            <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
              <rect x="1" y="1" width="8" height="8" rx="1.5" fill="white" />
              <rect x="13" y="1" width="8" height="8" rx="1.5" fill="white" opacity="0.7" />
              <rect x="1" y="13" width="8" height="8" rx="1.5" fill="white" opacity="0.7" />
              <rect x="13" y="13" width="8" height="8" rx="1.5" fill="white" opacity="0.4" />
            </svg>
          </div>
          <div>
            <p className="font-extrabold text-sm leading-none" style={{ color: "#FF6600" }}>Orange Tunisie</p>
            <p className="text-xs mt-0.5" style={{ color: "#555" }}>Network Operations</p>
          </div>
        </div>
        <div className="mt-3 w-full rounded-lg px-3 py-2"
          style={{ background: "#FF660010", border: "1px solid #FF660025" }}>
          <p className="text-xs font-semibold text-center leading-tight" style={{ color: "#FF8C00" }}>
            Détection Anomalies &<br />Prédiction Congestion
          </p>
        </div>
      </div>

      {/* Live status */}
      <div className="mx-3 mt-3 px-3 py-2 rounded-lg flex items-center gap-2"
        style={{ background: "#111", border: "1px solid #1f1f1f" }}>
        <span className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse inline-block flex-shrink-0" />
        <div className="min-w-0">
          <p className="text-xs font-medium text-emerald-400">Surveillance Active</p>
          <p className="text-xs truncate" style={{ color: "#444" }}>Dernière analyse: il y a 2 min</p>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-2 mt-3 overflow-y-auto space-y-4 pb-4">
        {navGroups.map((group) => (
          <div key={group.label}>
            <p className="text-xs uppercase font-semibold tracking-widest px-3 py-1.5" style={{ color: "#333" }}>
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map(({ id, label, icon: Icon, badge, alert }) => {
                const isActive = activeSection === id;
                return (
                  <button key={id} onClick={() => onSectionChange(id)}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 group"
                    style={isActive ? {
                      background: "linear-gradient(135deg, #FF6600, #FF8C00)",
                      color: "white",
                      boxShadow: "0 3px 10px rgba(255,102,0,0.3)",
                    } : { color: "#666" }}
                    onMouseEnter={e => { if (!isActive) { (e.currentTarget as HTMLButtonElement).style.background = "#1f1f1f"; (e.currentTarget as HTMLButtonElement).style.color = "#ccc"; } }}
                    onMouseLeave={e => { if (!isActive) { (e.currentTarget as HTMLButtonElement).style.background = "transparent"; (e.currentTarget as HTMLButtonElement).style.color = "#666"; } }}
                  >
                    <Icon size={16} style={{ color: isActive ? "white" : "#555", flexShrink: 0 }} />
                    <span className="flex-1 text-left text-xs">{label}</span>
                    {isActive && <ChevronRight size={13} style={{ color: "#FFD0A0" }} />}
                    {!isActive && badge && (
                      <span className="text-white text-xs px-1.5 py-0.5 rounded-full font-bold"
                        style={{ background: badge === "NEW" ? "#6366f1" : "#FF6600", fontSize: "9px" }}>
                        {badge}
                      </span>
                    )}
                    {!isActive && alert && (
                      <span className="text-white text-xs px-1.5 py-0.5 rounded-full font-bold"
                        style={{ background: "#ef4444", fontSize: "9px" }}>6</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className="px-2 pb-3 pt-3" style={{ borderTop: "1px solid #1f1f1f" }}>
        <button className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-all mb-2"
          style={{ color: "#555" }}
          onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.background = "#1f1f1f"; (e.currentTarget as HTMLButtonElement).style.color = "#ccc"; }}
          onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.background = "transparent"; (e.currentTarget as HTMLButtonElement).style.color = "#555"; }}>
          <Settings size={15} style={{ color: "#444" }} />
          <span>Paramètres système</span>
        </button>
        <div className="flex items-center gap-3 px-3">
          <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0"
            style={{ background: "linear-gradient(135deg, #FF6600, #FF8C00)" }}>
            <span className="text-white text-xs font-bold">OT</span>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium truncate" style={{ color: "#999" }}>Admin Réseau</p>
            <p className="text-xs truncate" style={{ color: "#444" }}>noc@orange.tn</p>
          </div>
        </div>
      </div>
    </aside>
  );
}
