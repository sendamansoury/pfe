import { useEffect, useRef, useState } from "react";
import { RefreshCw, Download, Search } from "lucide-react";
import { useData } from "../context/DataContext";

interface HeaderProps {
  title: string;
  subtitle: string;
}

export default function Header({ title, subtitle }: HeaderProps) {
  const { prophetAlerts } = useData();
  const [openNotifications, setOpenNotifications] = useState(false);
  const [readAlerts, setReadAlerts] = useState<string[]>([]);
  const notifRef = useRef<HTMLDivElement | null>(null);
  const activeAlerts = prophetAlerts.filter((a) => a.statut === "ALERTE");
  const unreadAlerts = activeAlerts.filter((a) => !readAlerts.includes(a.liaison));
  const criticalCount = unreadAlerts.length;
  const latestAlert = activeAlerts[0];

  useEffect(() => {
    if (!openNotifications) return;
    const onClickOutside = (event: MouseEvent) => {
      if (!notifRef.current) return;
      const target = event.target as Node;
      if (!notifRef.current.contains(target)) {
        setOpenNotifications(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [openNotifications]);

  return (
    <header className="sticky top-0 z-40 px-6 py-4"
      style={{ background: "rgba(18,18,18,0.97)", backdropFilter: "blur(12px)", borderBottom: "1px solid #2a2a2a" }}>
      <div className="flex items-center justify-between">
        {/* Left */}
        <div className="flex items-center gap-4">
          {/* Orange accent bar */}
          <div className="w-1 h-10 rounded-full" style={{ background: "linear-gradient(180deg, #FF6600, #FF8C00)" }} />
          <div>
            <h1 className="font-bold text-xl leading-tight" style={{ color: "#f5f5f5" }}>{title}</h1>
            <p className="text-xs mt-0.5" style={{ color: "#666" }}>{subtitle}</p>
          </div>
        </div>

        {/* Right */}
        <div className="flex items-center gap-3">
          {/* Search */}
          <div className="relative hidden md:flex items-center">
            <Search size={14} className="absolute left-3" style={{ color: "#555" }} />
            <input
              type="text"
              placeholder="Rechercher..."
              className="text-sm rounded-lg pl-9 pr-4 py-2 w-52 focus:outline-none"
              style={{ background: "#222", border: "1px solid #333", color: "#ccc" }}
            />
          </div>

          {/* Live badge */}
          <div className="flex items-center gap-2 rounded-lg px-3 py-2"
            style={{ background: "#111", border: "1px solid #333" }}>
            <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
            <span className="text-xs font-medium" style={{ color: "#ccc" }}>Live</span>
          </div>

          {/* Refresh */}
          <button className="p-2 rounded-lg transition-all" style={{ background: "#222", border: "1px solid #333", color: "#888" }}
            onMouseEnter={e => (e.currentTarget.style.color = "#FF6600")}
            onMouseLeave={e => (e.currentTarget.style.color = "#888")}
          >
            <RefreshCw size={15} />
          </button>

          {/* Export */}
          <button className="p-2 rounded-lg transition-all" style={{ background: "#222", border: "1px solid #333", color: "#888" }}
            onMouseEnter={e => (e.currentTarget.style.color = "#FF6600")}
            onMouseLeave={e => (e.currentTarget.style.color = "#888")}
          >
            <Download size={15} />
          </button>

          {/* Bell */}
          <div ref={notifRef} className="relative flex items-center gap-2">
            {latestAlert && (
              <div
                className="hidden xl:flex items-center gap-2 rounded-lg px-3 py-2"
                style={{ background: "rgba(239,68,68,0.12)", border: "1px solid rgba(239,68,68,0.35)" }}
                title={`Pic ${latestAlert.max_pct}% a ${latestAlert.heure_max}`}
              >
                <span className="text-xs font-bold uppercase" style={{ color: "#ef4444" }}>Notification</span>
                <span className="text-xs font-mono px-2 py-0.5 rounded"
                  style={{ background: "rgba(239,68,68,0.15)", color: "#fca5a5" }}>
                  {latestAlert.liaison}
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={() => setOpenNotifications((prev) => !prev)}
              className="relative px-3 py-2 rounded-lg transition-all text-xs font-semibold"
              style={{ background: "#222", border: "1px solid #333", color: "#888" }}
              onMouseEnter={e => (e.currentTarget.style.color = "#FF6600")}
              onMouseLeave={e => (e.currentTarget.style.color = "#888")}
            >
              Notifications
              {criticalCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 text-white text-xs rounded-full flex items-center justify-center font-bold animate-pulse"
                  style={{ background: "#FF6600", fontSize: "9px", lineHeight: 1 }}>
                  {criticalCount}
                </span>
              )}
            </button>

            {openNotifications && (
              <div
                className="absolute right-0 top-12 w-80 rounded-xl p-3"
                style={{ background: "#141414", border: "1px solid #2a2a2a", boxShadow: "0 10px 30px rgba(0,0,0,0.45)" }}
              >
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-bold uppercase" style={{ color: "#FF8C00" }}>Notifications</p>
                  <span className="text-xs" style={{ color: "#666" }}>{unreadAlerts.length} non lue(s)</span>
                </div>
                <div className="max-h-72 overflow-y-auto space-y-2">
                  {unreadAlerts.length === 0 && (
                    <div className="rounded-lg p-3 text-xs" style={{ background: "#111", color: "#666" }}>
                      Aucune alerte active.
                    </div>
                  )}
                  {unreadAlerts.map((alert) => (
                    <div key={alert.liaison} className="rounded-lg p-3" style={{ background: "#111", border: "1px solid #252525" }}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono font-bold" style={{ color: "#fca5a5" }}>{alert.liaison}</span>
                        <span className="text-xs px-2 py-0.5 rounded" style={{ background: "rgba(239,68,68,0.15)", color: "#ef4444" }}>
                          {alert.statut}
                        </span>
                      </div>
                      <p className="text-xs mt-1" style={{ color: "#888" }}>
                        Pic {alert.max_pct}% a {alert.heure_max} - {alert.h_alerte}h en alerte
                      </p>
                      <div className="mt-2 flex justify-end">
                        <button
                          type="button"
                          onClick={() => setReadAlerts((prev) => [...prev, alert.liaison])}
                          className="text-xs px-2.5 py-1 rounded-md"
                          style={{ background: "#1f1f1f", border: "1px solid #333", color: "#ccc" }}
                        >
                          Marquer comme lu
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Orange Tunisie badge */}
          <div className="hidden lg:flex items-center gap-2 rounded-lg px-3 py-1.5"
            style={{ background: "#FF660015", border: "1px solid #FF660040" }}>
            <div className="w-2 h-2 rounded-full" style={{ background: "#FF6600" }} />
            <span className="text-xs font-bold" style={{ color: "#FF8C00" }}>Orange Tunisie</span>
          </div>
        </div>
      </div>
    </header>
  );
}
