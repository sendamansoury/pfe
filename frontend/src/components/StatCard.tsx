import { LucideIcon, TrendingUp, TrendingDown } from "lucide-react";

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  color: string;
  bgColor: string;
  trend?: { value: number; label: string; positive: boolean };
  pulse?: boolean;
  highlight?: boolean;
}

export default function StatCard({
  title,
  value,
  subtitle,
  icon: Icon,
  color,
  bgColor,
  trend,
  pulse,
  highlight,
}: StatCardProps) {
  return (
    <div
      className="relative overflow-hidden rounded-2xl p-5 transition-all duration-300 hover:scale-[1.02]"
      style={{
        background: highlight ? "rgba(255,102,0,0.07)" : "#1a1a1a",
        border: highlight ? "1px solid rgba(255,102,0,0.35)" : "1px solid #2a2a2a",
        boxShadow: highlight ? "0 0 20px rgba(255,102,0,0.08)" : "none",
      }}
    >
      {/* BG decoration */}
      <div className="absolute -right-4 -top-4 w-20 h-20 rounded-full opacity-10"
        style={{ background: color }} />

      <div className="flex items-start justify-between mb-4">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center"
          style={{ background: bgColor }}>
          <Icon size={20} style={{ color }} />
        </div>
        {pulse && (
          <span className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full animate-ping" style={{ background: color }} />
            <span className="text-xs font-medium" style={{ color }}>Live</span>
          </span>
        )}
      </div>

      <div>
        <p className="text-xs font-medium uppercase tracking-wide mb-1" style={{ color: "#555" }}>{title}</p>
        <p className="font-bold text-3xl leading-none mb-1" style={{ color: "#f5f5f5" }}>{value}</p>
        {subtitle && <p className="text-xs mt-1" style={{ color: "#555" }}>{subtitle}</p>}
      </div>

      {trend && (
        <div className="flex items-center gap-1.5 mt-3 pt-3" style={{ borderTop: "1px solid #222" }}>
          {trend.positive ? (
            <TrendingUp size={13} style={{ color: "#22c55e" }} />
          ) : (
            <TrendingDown size={13} style={{ color: "#f43f5e" }} />
          )}
          <span className="text-xs font-medium" style={{ color: trend.positive ? "#22c55e" : "#f43f5e" }}>
            {trend.value > 0 ? "+" : ""}{trend.value}%
          </span>
          <span className="text-xs" style={{ color: "#444" }}>{trend.label}</span>
        </div>
      )}
    </div>
  );
}
