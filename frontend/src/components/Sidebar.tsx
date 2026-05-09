import { useState, useEffect, useRef } from "react";
import {
  LayoutDashboard, Activity, Brain,
  ChevronRight, TrendingUp, Bell, LogOut, Shield, Wrench, Users,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

interface SidebarProps {
  activeSection: string;
  onSectionChange: (section: string) => void;
  allowedSections: string[];
}

const ALL_NAV_GROUPS = [
  {
    label: "Surveillance",
    items: [
      { id: "overview",   label: "Vue Globale et Topologie Réseaux", icon: LayoutDashboard },
      { id: "traffic",    label: "Analyse Réseaux",                  icon: Activity },
    ],
  },
  {
    label: "Détection & Prédiction",
    items: [
      { id: "ml-models",  label: "Détection Anomalie",     icon: Brain },
      { id: "prediction", label: "Prédiction Congestion",  icon: TrendingUp },
      { id: "anomalies",  label: "Alertes",                icon: Bell },
    ],
  },
  {
    label: "Administration",
    items: [
      { id: "users", label: "Gestion des Comptes", icon: Users },
    ],
  },
];

function useClockAndActivation() {
  const activationRef = useRef(new Date());
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const fmtDate = (d: Date) =>
    d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });
  const fmtTime = (d: Date) =>
    d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

  const elapsedSec = Math.floor((now.getTime() - activationRef.current.getTime()) / 1000);
  const hh = Math.floor(elapsedSec / 3600);
  const mm = Math.floor((elapsedSec % 3600) / 60);
  const ss = elapsedSec % 60;
  const uptime = hh > 0
    ? `${hh}h ${String(mm).padStart(2,"0")}m ${String(ss).padStart(2,"0")}s`
    : `${String(mm).padStart(2,"0")}m ${String(ss).padStart(2,"0")}s`;

  return {
    dateStr: fmtDate(now),
    timeStr: fmtTime(now),
    startTime: fmtTime(activationRef.current),
    startDate: fmtDate(activationRef.current),
    uptime,
  };
}

export default function Sidebar({ activeSection, onSectionChange, allowedSections }: SidebarProps) {
  const { user, logout } = useAuth();
  const { dateStr, timeStr, startTime, startDate, uptime } = useClockAndActivation();

  const visibleGroups = ALL_NAV_GROUPS.map(group => ({
    ...group,
    items: group.items.filter(item => allowedSections.includes(item.id)),
  })).filter(group => group.items.length > 0);

  const isAdmin = user?.role === "admin";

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
      <div className="mx-3 mt-3 px-3 py-2 rounded-lg"
        style={{ background: "#0d1a0d", border: "1px solid #1a2e1a" }}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse flex-shrink-0" />
            <span className="text-xs font-bold text-emerald-400">Surveillance Active</span>
          </div>
          <span className="text-xs font-mono font-bold" style={{ color: "#4ade80" }}>{uptime}</span>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-2 mt-3 overflow-y-auto space-y-4 pb-4">
        {visibleGroups.map((group) => (
          <div key={group.label}>
            <p className="text-xs uppercase font-semibold tracking-widest px-3 py-1.5" style={{ color: "#333" }}>
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map(({ id, label, icon: Icon }) => {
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
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* User footer */}
      <div className="px-2 pb-3 pt-3 space-y-2" style={{ borderTop: "1px solid #1f1f1f" }}>
        {/* Role badge */}
        <div className="mx-1 px-3 py-1.5 rounded-lg flex items-center gap-2"
          style={{
            background: isAdmin ? "rgba(255,102,0,0.08)" : "rgba(34,197,94,0.08)",
            border: `1px solid ${isAdmin ? "rgba(255,102,0,0.2)" : "rgba(34,197,94,0.2)"}`,
          }}>
          {isAdmin
            ? <Shield size={12} style={{ color: "#FF8C00" }} />
            : <Wrench size={12} style={{ color: "#22c55e" }} />}
          <span className="text-xs font-semibold" style={{ color: isAdmin ? "#FF8C00" : "#22c55e" }}>
            {isAdmin ? "Administrateur" : "Ingénieur"}
          </span>
        </div>

        {/* User info + logout */}
        <div className="flex items-center gap-2 px-1">
          <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0"
            style={{ background: "linear-gradient(135deg, #FF6600, #FF8C00)" }}>
            <span className="text-white text-xs font-bold">
              {user?.username?.slice(0, 2).toUpperCase() ?? "OT"}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium truncate" style={{ color: "#999" }}>{user?.username ?? "Utilisateur"}</p>
            <p className="text-xs truncate" style={{ color: "#444" }}>{user?.email ?? ""}</p>
          </div>
          <button
            onClick={logout}
            title="Se déconnecter"
            className="p-1.5 rounded-lg transition-all flex-shrink-0"
            style={{ color: "#444", background: "#111", border: "1px solid #222" }}
            onMouseEnter={e => { e.currentTarget.style.color = "#ef4444"; e.currentTarget.style.borderColor = "rgba(239,68,68,0.3)"; }}
            onMouseLeave={e => { e.currentTarget.style.color = "#444"; e.currentTarget.style.borderColor = "#222"; }}>
            <LogOut size={13} />
          </button>
        </div>
      </div>
    </aside>
  );
}
