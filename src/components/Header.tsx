import { Bell, RefreshCw, Download, Search } from "lucide-react";
import { realtimeAlerts } from "../data/mockData";

interface HeaderProps {
  title: string;
  subtitle: string;
}

export default function Header({ title, subtitle }: HeaderProps) {
  const criticalCount = realtimeAlerts.filter(a => a.severity === "critical").length;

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
          <button className="relative p-2 rounded-lg transition-all" style={{ background: "#222", border: "1px solid #333", color: "#888" }}
            onMouseEnter={e => (e.currentTarget.style.color = "#FF6600")}
            onMouseLeave={e => (e.currentTarget.style.color = "#888")}
          >
            <Bell size={15} />
            {criticalCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 text-white text-xs rounded-full flex items-center justify-center font-bold animate-pulse"
                style={{ background: "#FF6600", fontSize: "9px" }}>
                {criticalCount}
              </span>
            )}
          </button>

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
