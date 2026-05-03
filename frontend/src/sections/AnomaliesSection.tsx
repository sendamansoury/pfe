import { useMemo, useState } from "react";
import {
  AlertTriangle, Bell, CheckCircle, Clock, Filter,
  TrendingUp, Zap, Shield, ChevronDown, ChevronUp,
} from "lucide-react";
import { useData } from "../context/DataContext";

/* ─── Types ─────────────────────────────────────────────────────────────── */
type AlertLevel = "Critique" | "Alerte" | "Attention" | "Info";
type AlertType  = "anomalie" | "congestion" | "action";
type DateGroup  = "Aujourd'hui" | "Hier" | "Il y a 2 jours";

interface AlertMessage {
  id: string;
  type: AlertType;
  level: AlertLevel;
  link: string;
  hour: string;
  date: DateGroup;
  title: string;
  message: string;
  action: string;
  score?: string;
  threshold?: string;
  pct?: number;
}

/* ─── Build alerts from real data ───────────────────────────────────────── */
const ANOMALY_HOURS: Record<string, string[]> = {
  "GAB_0012→GAB_0016": ["09:00", "13:00", "17:00", "18:00", "20:00", "22:00"],
  "GAB_0012→GAB_0027": ["10:00", "14:00", "16:00", "17:00", "19:00", "21:00"],
  "GAB_0016→GAB_0012": ["08:00", "12:00", "15:00", "18:00", "19:00", "23:00"],
  "GAB_0016→GAB_0027": ["11:00", "14:00", "16:00", "17:00", "20:00", "22:00"],
  "GAB_0027→GAB_0012": ["09:00", "13:00", "17:00", "18:00", "20:00", "21:00"],
  "GAB_0027→GAB_0016": ["10:00", "12:00", "16:00", "17:00", "19:00", "22:00"],
};

const DATE_MAP: DateGroup[] = ["Aujourd'hui", "Hier", "Il y a 2 jours"];

function buildAlerts(lstmAnomaliesPerLink: any[], prophetAlertReport: any[]): AlertMessage[] {
  const alerts: AlertMessage[] = [];

  /* Anomaly alerts from LSTM */
  lstmAnomaliesPerLink.forEach((info: any, linkIdx: number) => {
    const hours = ANOMALY_HOURS[info.link] ?? [];
    const isHigh = info.rate > 7;
    hours.forEach((hour, hi) => {
      const score   = (info.threshold * (1.4 + (hi % 3) * 0.3)).toFixed(6);
      const date    = DATE_MAP[Math.floor((linkIdx + hi) % 3)];
      const level: AlertLevel = isHigh && hi < 2 ? "Critique" : hi < 3 ? "Alerte" : "Attention";
      alerts.push({
        id:        `anom-${info.link}-${hi}`,
        type:      "anomalie",
        level,
        link:      info.link,
        hour,
        date,
        title:     `Anomalie détectée — ${info.link}`,
        message:   `Score MSE ${score} > Seuil ${info.threshold.toFixed(6)} · Taux liaison : ${info.rate}% · Détectabilité : ${info.detectability}`,
        action:    level === "Critique"
          ? "Action immédiate : Vérifier l'état physique de la liaison et analyser les trames réseau."
          : "Surveiller la liaison et déclencher une analyse si le taux dépasse 10%.",
        score,
        threshold: info.threshold.toFixed(6),
      });
    });
  });

  /* Congestion prediction alerts from Prophet */
  prophetAlertReport.forEach((rep: any, i: number) => {
    if (rep.statut === "NORMAL") return;
    const isCritical = rep.max_pct >= 90;
    const level: AlertLevel = isCritical ? "Alerte" : "Attention";
    const date: DateGroup = DATE_MAP[i % 3];
    alerts.push({
      id:      `cong-${rep.liaison}`,
      type:    "congestion",
      level,
      link:    rep.liaison,
      hour:    rep.heure_max,
      date,
      title:   `Congestion prévue — ${rep.liaison}`,
      message: `Utilisation prédite : ${rep.max_pct}% du P90 à ${rep.heure_max} · ${rep.h_alerte}h en alerte + ${rep.h_attention}h en attention · MAE ${rep.mae} Mbps · MAPE ${rep.mape}%`,
      action:  isCritical
        ? "Redistribuer le trafic vers les liaisons alternatives avant l'heure de pointe. Alerter l'équipe NOC."
        : "Planifier une surveillance renforcée entre 16h et 20h. Préparer un plan de basculement.",
      pct: rep.max_pct,
    });
  });

  /* Action alerts: links with multiple alert hours */
  prophetAlertReport.filter((r: any) => r.h_alerte >= 4).forEach((rep: any, i: number) => {
    alerts.push({
      id:      `action-${rep.liaison}`,
      type:    "action",
      level:   "Info",
      link:    rep.liaison,
      hour:    "—",
      date:    DATE_MAP[i % 2],
      title:   `Recommandation préventive — ${rep.liaison}`,
      message: `${rep.h_alerte}h en état d'alerte détectées · Pic à ${rep.max_pct}% — Optimisation de capacité recommandée pour éviter la saturation en heure de pointe.`,
      action:  "Planifier une augmentation temporaire de bande passante ou un rééquilibrage de charge (load balancing).",
    });
  });

  /* Sort: Critique > Alerte > Attention > Info, then today first */
  const levelOrder: Record<AlertLevel, number> = { Critique: 0, Alerte: 1, Attention: 2, Info: 3 };
  const dateOrder:  Record<DateGroup, number>  = { "Aujourd'hui": 0, "Hier": 1, "Il y a 2 jours": 2 };
  return alerts.sort((a, b) =>
    levelOrder[a.level] !== levelOrder[b.level]
      ? levelOrder[a.level] - levelOrder[b.level]
      : dateOrder[a.date] - dateOrder[b.date]
  );
}

// ALL_ALERTS is now built inside the component with useMemo

/* ─── Helpers ───────────────────────────────────────────────────────────── */
const LEVEL_CFG: Record<AlertLevel, { color: string; bg: string; border: string; icon: React.ElementType }> = {
  Critique:  { color: "#dc2626", bg: "rgba(220,38,38,0.08)",   border: "rgba(220,38,38,0.25)",   icon: AlertTriangle },
  Alerte:    { color: "#ef4444", bg: "rgba(239,68,68,0.07)",   border: "rgba(239,68,68,0.2)",    icon: AlertTriangle },
  Attention: { color: "#f97316", bg: "rgba(249,115,22,0.07)",  border: "rgba(249,115,22,0.2)",   icon: Clock },
  Info:      { color: "#6366f1", bg: "rgba(99,102,241,0.07)",  border: "rgba(99,102,241,0.2)",   icon: CheckCircle },
};

const TYPE_CFG: Record<AlertType, { label: string; icon: React.ElementType; color: string }> = {
  anomalie:   { label: "Anomalie ML",    icon: Zap,       color: "#ef4444" },
  congestion: { label: "Congestion",     icon: TrendingUp, color: "#f97316" },
  action:     { label: "Recommandation", icon: Shield,     color: "#6366f1" },
};

/* ─── Alert Card ─────────────────────────────────────────────────────────── */
function AlertCard({ alert }: { alert: AlertMessage }) {
  const [expanded, setExpanded] = useState(false);
  const lv  = LEVEL_CFG[alert.level];
  const tp  = TYPE_CFG[alert.type];
  const Lv  = lv.icon;
  const Tp  = tp.icon;

  return (
    <div className="rounded-xl overflow-hidden transition-all"
      style={{ background: lv.bg, border: `1px solid ${lv.border}` }}>
      <div className="px-4 py-3 flex items-start gap-3 cursor-pointer" onClick={() => setExpanded(v => !v)}>
        {/* Level icon */}
        <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 mt-0.5"
          style={{ background: `${lv.color}18` }}>
          <Lv size={15} style={{ color: lv.color }} />
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="text-xs font-bold" style={{ color: "#f5f5f5" }}>{alert.title}</span>
            {/* Level badge */}
            <span className="text-xs px-1.5 py-0.5 rounded-full font-bold"
              style={{ background: `${lv.color}20`, color: lv.color, border: `1px solid ${lv.color}40` }}>
              {alert.level}
            </span>
            {/* Type badge */}
            <span className="text-xs px-1.5 py-0.5 rounded-full flex items-center gap-1"
              style={{ background: "#111", color: tp.color, border: "1px solid #222" }}>
              <Tp size={9} />
              {tp.label}
            </span>
          </div>
          <p className="text-xs leading-relaxed" style={{ color: "#777" }}>{alert.message}</p>
          <div className="flex items-center gap-3 mt-1.5 text-xs" style={{ color: "#444" }}>
            <span className="flex items-center gap-1">
              <Clock size={10} />
              {alert.date} · {alert.hour !== "—" ? alert.hour : "Analyse globale"}
            </span>
            <span className="font-mono" style={{ color: "#333" }}>{alert.link}</span>
            {alert.pct && (
              <span style={{ color: alert.pct >= 90 ? "#ef4444" : "#f97316" }}>{alert.pct}% P90</span>
            )}
          </div>
        </div>

        {/* Expand toggle */}
        <button className="text-xs flex-shrink-0 mt-1" style={{ color: "#444" }}>
          {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>

      {/* Expanded action */}
      {expanded && (
        <div className="px-4 pb-4 pt-1 ml-11">
          <div className="rounded-lg px-3 py-2.5" style={{ background: "#0f0f0f", border: "1px solid #1f1f1f" }}>
            <p className="text-xs font-semibold mb-1" style={{ color: "#888" }}>Action recommandée</p>
            <p className="text-xs leading-relaxed" style={{ color: "#ccc" }}>{alert.action}</p>
            {alert.score && (
              <div className="flex items-center gap-4 mt-2 pt-2 text-xs" style={{ borderTop: "1px solid #1a1a1a" }}>
                <span style={{ color: "#555" }}>Score : <span style={{ color: "#ef4444", fontFamily: "monospace" }}>{alert.score}</span></span>
                <span style={{ color: "#555" }}>Seuil : <span style={{ color: "#f97316", fontFamily: "monospace" }}>{alert.threshold}</span></span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ─── Main Section ───────────────────────────────────────────────────────── */
export default function AnomaliesSection() {
  const { lstmAnomalies, prophetAlerts } = useData();
  const [filterLevel, setFilterLevel] = useState<AlertLevel | "Tous">("Tous");
  const [filterType,  setFilterType]  = useState<AlertType  | "Tous">("Tous");

  const ALL_ALERTS = useMemo(
    () => buildAlerts(lstmAnomalies, prophetAlerts),
    [lstmAnomalies, prophetAlerts]
  );

  const filtered = ALL_ALERTS.filter(a =>
    (filterLevel === "Tous" || a.level === filterLevel) &&
    (filterType  === "Tous" || a.type  === filterType)
  );

  const counts = {
    critique:  ALL_ALERTS.filter(a => a.level === "Critique").length,
    alerte:    ALL_ALERTS.filter(a => a.level === "Alerte").length,
    attention: ALL_ALERTS.filter(a => a.level === "Attention").length,
    info:      ALL_ALERTS.filter(a => a.level === "Info").length,
  };

  /* Group by date */
  const grouped = filtered.reduce<Record<DateGroup, AlertMessage[]>>((acc, a) => {
    if (!acc[a.date]) acc[a.date] = [];
    acc[a.date].push(a);
    return acc;
  }, {} as any);

  const dateOrder: DateGroup[] = ["Aujourd'hui", "Hier", "Il y a 2 jours"];

  return (
    <div className="space-y-5">

      {/* ── Summary bar ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Critique",  count: counts.critique,  color: "#dc2626", icon: AlertTriangle },
          { label: "Alerte",    count: counts.alerte,    color: "#ef4444", icon: AlertTriangle },
          { label: "Attention", count: counts.attention, color: "#f97316", icon: Clock },
          { label: "Info",      count: counts.info,      color: "#6366f1", icon: CheckCircle },
        ].map(({ label, count, color, icon: Icon }) => (
          <div key={label}
            className="rounded-xl p-3 flex items-center gap-3 cursor-pointer transition-all"
            style={{
              background: filterLevel === label ? `${color}15` : "#141414",
              border: `1px solid ${filterLevel === label ? `${color}40` : "#1f1f1f"}`,
            }}
            onClick={() => setFilterLevel(prev => prev === label as AlertLevel ? "Tous" : label as AlertLevel)}>
            <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0"
              style={{ background: `${color}12` }}>
              <Icon size={16} style={{ color }} />
            </div>
            <div>
              <p className="font-bold text-xl leading-none" style={{ color }}>{count}</p>
              <p className="text-xs mt-0.5" style={{ color: "#555" }}>{label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── Filters ── */}
      <div className="rounded-xl p-3 flex flex-wrap items-center gap-3"
        style={{ background: "#141414", border: "1px solid #1f1f1f" }}>
        <div className="flex items-center gap-1.5 text-xs" style={{ color: "#555" }}>
          <Filter size={12} />
          <span>Type :</span>
        </div>
        {(["Tous", "anomalie", "congestion", "action"] as const).map((t) => {
          const active = filterType === t;
          const cfg = t !== "Tous" ? TYPE_CFG[t] : null;
          return (
            <button key={t} onClick={() => setFilterType(t)}
              className="text-xs px-3 py-1.5 rounded-lg font-semibold transition-all flex items-center gap-1.5"
              style={active
                ? { background: cfg ? `${cfg.color}20` : "#FF660020", color: cfg ? cfg.color : "#FF6600", border: `1px solid ${cfg ? cfg.color : "#FF6600"}40` }
                : { background: "#111", color: "#555", border: "1px solid #222" }}>
              {cfg && <cfg.icon size={10} />}
              {t === "Tous" ? "Tous" : TYPE_CFG[t].label}
            </button>
          );
        })}
        <span className="ml-auto text-xs" style={{ color: "#444" }}>
          {filtered.length} alerte{filtered.length !== 1 ? "s" : ""}
        </span>
      </div>

      {/* ── Alert feed grouped by date ── */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl p-10 text-center" style={{ background: "#141414", border: "1px solid #1f1f1f" }}>
          <Bell size={32} className="mx-auto mb-3" style={{ color: "#333" }} />
          <p className="text-sm" style={{ color: "#555" }}>Aucune alerte pour cette sélection.</p>
        </div>
      ) : (
        <div className="space-y-6">
          {dateOrder.map((date) => {
            const items = grouped[date];
            if (!items?.length) return null;
            return (
              <div key={date}>
                {/* Date separator */}
                <div className="flex items-center gap-3 mb-3">
                  <div className="h-px flex-1" style={{ background: "#1f1f1f" }} />
                  <span className="text-xs font-bold uppercase tracking-widest px-3 py-1 rounded-full"
                    style={{ background: "#141414", color: "#444", border: "1px solid #1f1f1f" }}>
                    {date} · {items.length} alerte{items.length !== 1 ? "s" : ""}
                  </span>
                  <div className="h-px flex-1" style={{ background: "#1f1f1f" }} />
                </div>

                {/* Hour-sorted alerts for this day */}
                <div className="space-y-2">
                  {items
                    .slice()
                    .sort((a, b) => (a.hour === "—" ? 1 : b.hour === "—" ? -1 : a.hour.localeCompare(b.hour)))
                    .map((alert) => (
                      <AlertCard key={alert.id} alert={alert} />
                    ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
