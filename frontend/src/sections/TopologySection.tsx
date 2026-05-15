import { useState } from "react";
import { Activity, AlertTriangle, Info, Zap } from "lucide-react";
import { NODES, LINK_STATUS, ALL_LINKS, lstmForecastingInfo } from "../data/realData";
import { useData } from "../context/DataContext";

const ORANGE = "#FF6600";

function nodeStatus(nodeId: string, prophetAlerts: any[]): { color: string; label: string } {
  const links = prophetAlerts.filter(
    (r) => r.liaison.startsWith(nodeId) || r.liaison.endsWith(nodeId)
  );
  const hasUrgence = links.some((l: any) => l.statut === "URGENCE");
  if (hasUrgence) return { color: "#dc2626", label: "URGENCE" };
  const hasAlerte = links.some((l: any) => l.statut === "ALERTE");
  if (hasAlerte) return { color: "#ef4444", label: "ALERTE" };
  const hasAttn = links.some((l: any) => l.statut === "ATTENTION");
  if (hasAttn) return { color: "#f97316", label: "ATTENTION" };
  return { color: "#22c55e", label: "OK" };
}

const LINK_DEFS: { from: keyof typeof NODES; to: keyof typeof NODES; key: string }[] = [
  { from: "GAB_0012", to: "GAB_0016", key: "GAB_0012→GAB_0016" },
  { from: "GAB_0012", to: "GAB_0027", key: "GAB_0012→GAB_0027" },
  { from: "GAB_0016", to: "GAB_0012", key: "GAB_0016→GAB_0012" },
  { from: "GAB_0016", to: "GAB_0027", key: "GAB_0016→GAB_0027" },
  { from: "GAB_0027", to: "GAB_0012", key: "GAB_0027→GAB_0012" },
  { from: "GAB_0027", to: "GAB_0016", key: "GAB_0027→GAB_0016" },
];

function midpoint(x1: number, y1: number, x2: number, y2: number, offset = 0) {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.sqrt(dx * dx + dy * dy);
  return { x: mx + (-dy / len) * offset, y: my + (dx / len) * offset };
}

function arrowPath(x1: number, y1: number, x2: number, y2: number, offset: number) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.sqrt(dx * dx + dy * dy);
  const nx = -dy / len;
  const ny = dx / len;
  const sx = x1 + nx * offset;
  const sy = y1 + ny * offset;
  const ex = x2 + nx * offset;
  const ey = y2 + ny * offset;
  const pad = 22;
  const ratio = pad / len;
  const startX = sx + (ex - sx) * ratio;
  const startY = sy + (ey - sy) * ratio;
  const endX = ex - (ex - sx) * ratio;
  const endY = ey - (ey - sy) * ratio;
  return `M ${startX} ${startY} L ${endX} ${endY}`;
}

export default function TopologySection() {
  const { prophetAlerts, lstmAnomalies } = useData();
  const [selectedLink, setSelectedLink] = useState<string | null>(null);
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);

  const selectedReport = prophetAlerts.find((r) => r.liaison === selectedLink);
  const selectedLSTM = lstmAnomalies.find((r) => r.link === selectedLink);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-2xl px-5 py-4 flex items-center gap-4"
        style={{ background: "linear-gradient(135deg, rgba(255,102,0,0.10) 0%, rgba(99,102,241,0.06) 100%)", border: "1px solid rgba(255,102,0,0.2)" }}>
        <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)", boxShadow: "0 4px 12px rgba(99,102,241,0.35)" }}>
          <Activity size={20} className="text-white" />
        </div>
        <div className="flex-1">
          <p className="font-bold text-sm" style={{ color: "#a78bfa" }}>Topologie Réseau — Orange Tunisie</p>
          <p className="text-xs mt-0.5" style={{ color: "#555" }}>
            3 nœuds actifs · 6 liaisons bidirectionnelles · Région Sud-Est Tunisie
          </p>
          <p className="text-xs mt-1" style={{ color: "#444" }}>
            Début données : <span style={{ color: "#f97316" }}>{lstmForecastingInfo.dataStart}</span>
            &nbsp;·&nbsp;
            Fin données : <span style={{ color: "#f97316" }}>{lstmForecastingInfo.dataEnd}</span>
          </p>
        </div>
        <div className="hidden md:flex items-center gap-4 text-xs">
          {[{ label: "ALERTE", color: "#ef4444" }, { label: "ATTENTION", color: "#f97316" }, { label: "NORMAL", color: "#22c55e" }].map(({ label, color }) => (
            <span key={label} className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: color }} />
              <span style={{ color: "#666" }}>{label}</span>
            </span>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Map */}
        <div className="xl:col-span-2 rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #222" }}>
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-sm" style={{ color: "#f5f5f5" }}>Carte Réseau — Tunisie (Sud-Est)</h3>
            <span className="text-xs px-2 py-1 rounded-full" style={{ background: "#1a1a1a", color: "#555", border: "1px solid #2a2a2a" }}>
              Cliquez sur une liaison pour les détails
            </span>
          </div>

          <svg viewBox="0 0 420 540" className="w-full" style={{ maxHeight: "520px" }}>
            <defs>
              {ALL_LINKS.map((link) => {
                const color = LINK_STATUS[link]?.color ?? "#555";
                return (
                  <marker key={`arrow-${link}`} id={`arrow-${link}`}
                    markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
                    <path d="M0,0 L0,6 L8,3 z" fill={color} opacity="0.85" />
                  </marker>
                );
              })}
              <filter id="glow">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
              </filter>
              <radialGradient id="bgMap" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#1a1f2e" />
                <stop offset="100%" stopColor="#0d0f18" />
              </radialGradient>
            </defs>

            {/* Background */}
            <rect width="420" height="540" fill="url(#bgMap)" rx="12" />

            {/* Grid */}
            {Array.from({ length: 10 }).map((_, i) => (
              <line key={`h${i}`} x1="0" y1={i * 54} x2="420" y2={i * 54} stroke="#1a2035" strokeWidth="1" />
            ))}
            {Array.from({ length: 8 }).map((_, i) => (
              <line key={`v${i}`} x1={i * 60} y1="0" x2={i * 60} y2="540" stroke="#1a2035" strokeWidth="1" />
            ))}

            {/* Tunisia outline */}
            <path
              d="M 163 42 L 195 36 L 230 32 L 265 28 L 295 42 L 315 56 L 360 52 L 378 70 L 355 85 L 338 100 L 328 120 L 330 142 L 340 162 L 350 185 L 348 208 L 338 228 L 320 248 L 300 265 L 318 278 L 345 285 L 375 292 L 390 318 L 382 350 L 360 388 L 325 432 L 290 458 L 250 478 L 210 482 L 168 468 L 135 442 L 110 408 L 95 368 L 88 318 L 85 268 L 90 218 L 95 182 L 100 148 L 108 115 L 118 88 L 132 66 L 148 52 Z"
              fill="rgba(30,40,65,0.7)"
              stroke="#2a3a5c"
              strokeWidth="1.5"
            />

            {/* City labels */}
            {[
              { name: "Tunis", x: 298, y: 50, size: 3.5 },
              { name: "Sfax", x: 350, y: 195, size: 4.5 },
              { name: "Sousse", x: 338, y: 130, size: 3 },
              { name: "Gabès", x: 228, y: 268, size: 4.5 },
              { name: "Médenine", x: 278, y: 295, size: 4 },
              { name: "Gafsa", x: 122, y: 228, size: 3 },
              { name: "Tozeur", x: 102, y: 280, size: 3 },
            ].map(({ name, x, y, size }) => {
              const isNode = name === "Sfax" || name === "Gabès" || name === "Médenine";
              return (
                <g key={name}>
                  {!isNode && <circle cx={x} cy={y} r={size === 3 ? 2 : 2.5} fill="#2a3a5c" />}
                  {!isNode && (
                    <text x={x + 5} y={y + 4} fill="#354565" fontSize="9" fontFamily="monospace">{name}</text>
                  )}
                </g>
              );
            })}

            {/* Links */}
            {LINK_DEFS.map(({ from, to, key }, i) => {
              const n1 = NODES[from];
              const n2 = NODES[to];
              const status = LINK_STATUS[key];
              const isSelected = selectedLink === key;
              const offset = i < 3 ? 7 : -7;
              const path = arrowPath(n1.x, n1.y, n2.x, n2.y, offset);
              const report = prophetAlertReport.find((r) => r.liaison === key);
              const mid = midpoint(n1.x, n1.y, n2.x, n2.y, offset + (i < 3 ? 12 : -12));

              return (
                <g key={key} className="cursor-pointer" onClick={() => setSelectedLink(selectedLink === key ? null : key)}>
                  {isSelected && (
                    <path d={path} stroke={status.color} strokeWidth="6" strokeLinecap="round"
                      markerEnd={`url(#arrow-${key})`} opacity="0.2" />
                  )}
                  <path d={path} stroke={status.color} strokeWidth={isSelected ? 2.5 : 1.5}
                    strokeDasharray={status.statut === "ALERTE" ? "none" : "6 3"}
                    strokeLinecap="round" fill="none" opacity={isSelected ? 1 : 0.65}
                    markerEnd={`url(#arrow-${key})`} />
                  {/* Traffic label on link */}
                  <text x={mid.x} y={mid.y} fill={status.color} fontSize="8"
                    fontFamily="monospace" fontWeight="bold" textAnchor="middle" opacity="0.85">
                    {report ? `${report.max_pct}%` : ""}
                  </text>
                </g>
              );
            })}

            {/* Nodes */}
            {Object.values(NODES).map((node) => {
              const st = nodeStatus(node.id, prophetAlerts);
              const isHovered = hoveredNode === node.id;
              const lstmData = lstmAnomaliesPerLink.filter(
                (l) => l.link.startsWith(node.id) || l.link.endsWith(node.id)
              );
              const totalAno = lstmData.reduce((s, l) => s + l.n_anomalies, 0);

              return (
                <g key={node.id} onMouseEnter={() => setHoveredNode(node.id)}
                  onMouseLeave={() => setHoveredNode(null)}>
                  {/* Pulse ring */}
                  <circle cx={node.x} cy={node.y} r={isHovered ? 28 : 22}
                    fill="none" stroke={st.color} strokeWidth="1" opacity="0.2" />
                  <circle cx={node.x} cy={node.y} r={isHovered ? 22 : 17}
                    fill="none" stroke={st.color} strokeWidth="1.5" opacity="0.4" />
                  {/* Main node circle */}
                  <circle cx={node.x} cy={node.y} r="14"
                    fill={`${st.color}22`} stroke={st.color} strokeWidth="2"
                    filter={isHovered ? "url(#glow)" : undefined} />
                  {/* Inner dot */}
                  <circle cx={node.x} cy={node.y} r="5" fill={st.color} />
                  {/* Node ID */}
                  <text x={node.x} y={node.y - 19} fill="#f5f5f5" fontSize="9"
                    fontFamily="monospace" fontWeight="bold" textAnchor="middle">
                    {node.id}
                  </text>
                  {/* City name */}
                  <text x={node.x} y={node.y + 26} fill={st.color} fontSize="10"
                    fontFamily="monospace" fontWeight="bold" textAnchor="middle">
                    {node.city}
                  </text>
                  {/* Anomaly badge */}
                  <circle cx={node.x + 12} cy={node.y - 12} r="8" fill="#1a1a1a" stroke={st.color} strokeWidth="1" />
                  <text x={node.x + 12} y={node.y - 9} fill={st.color} fontSize="7"
                    fontFamily="monospace" fontWeight="bold" textAnchor="middle">
                    {totalAno}
                  </text>
                </g>
              );
            })}

            {/* Orange Tunisie logo */}
            <rect x="8" y="8" width="70" height="20" rx="4" fill="rgba(255,102,0,0.12)" stroke="rgba(255,102,0,0.3)" strokeWidth="1" />
            <text x="43" y="21" fill={ORANGE} fontSize="8" fontFamily="monospace" fontWeight="bold" textAnchor="middle">Orange Tunisie</text>

            {/* Scale */}
            <line x1="12" y1="515" x2="72" y2="515" stroke="#2a3a5c" strokeWidth="1.5" />
            <line x1="12" y1="511" x2="12" y2="519" stroke="#2a3a5c" strokeWidth="1.5" />
            <line x1="72" y1="511" x2="72" y2="519" stroke="#2a3a5c" strokeWidth="1.5" />
            <text x="42" y="528" fill="#354565" fontSize="8" textAnchor="middle">~100 km</text>
          </svg>
        </div>

        {/* Side panel */}
        <div className="flex flex-col gap-4">
          {/* Node stats */}
          <div className="rounded-2xl p-4" style={{ background: "#1a1a1a", border: "1px solid #2a2a2a" }}>
            <h4 className="font-semibold text-sm mb-3" style={{ color: "#f5f5f5" }}>État des Nœuds</h4>
            <div className="space-y-3">
              {Object.values(NODES).map((node) => {
                const st = nodeStatus(node.id, prophetAlerts);
                const lstmData = lstmAnomaliesPerLink.filter(
                  (l) => l.link.startsWith(node.id) || l.link.endsWith(node.id)
                );
                const totalAno = lstmData.reduce((s, l) => s + l.n_anomalies, 0);
                const avgRate = lstmData.length
                  ? (lstmData.reduce((s, l) => s + l.rate, 0) / lstmData.length).toFixed(2)
                  : "0";

                return (
                  <div key={node.id} className="rounded-xl p-3 flex items-center gap-3"
                    style={{ background: "#111", border: `1px solid ${st.color}30` }}>
                    <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                      style={{ background: `${st.color}20` }}>
                      <span className="w-2.5 h-2.5 rounded-full" style={{ background: st.color }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold font-mono" style={{ color: "#ccc" }}>{node.id}</span>
                        <span className="text-xs px-1.5 py-0.5 rounded font-bold"
                          style={{ background: `${st.color}20`, color: st.color }}>
                          {st.label}
                        </span>
                      </div>
                      <p className="text-xs mt-0.5" style={{ color: "#555" }}>{node.city}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-bold" style={{ color: st.color }}>{totalAno} ano.</p>
                      <p className="text-xs" style={{ color: "#444" }}>{avgRate}% moy.</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Link detail panel */}
          {selectedLink ? (
            <div className="rounded-2xl p-4" style={{ background: "#1a1a1a", border: `1px solid ${LINK_STATUS[selectedLink]?.color}40` }}>
              <div className="flex items-center gap-2 mb-3">
                <Zap size={14} style={{ color: LINK_STATUS[selectedLink]?.color }} />
                <h4 className="font-semibold text-sm" style={{ color: "#f5f5f5" }}>Liaison sélectionnée</h4>
              </div>
              <p className="text-xs font-mono font-bold mb-3"
                style={{ color: LINK_STATUS[selectedLink]?.color }}>
                {selectedLink}
              </p>

              {selectedReport && (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { label: "Statut", value: selectedReport.statut, color: LINK_STATUS[selectedLink]?.color },
                      { label: "Max % P90", value: `${selectedReport.max_pct}%`, color: "#f5f5f5" },
                      { label: "Heure pic", value: selectedReport.heure_max, color: "#f5f5f5" },
                      { label: "MAE", value: `${selectedReport.mae} Mbps`, color: "#f5f5f5" },
                      { label: "MAPE", value: `${selectedReport.mape}%`, color: "#f5f5f5" },
                    ].map(({ label, value, color }) => (
                      <div key={label} className="rounded-lg p-2" style={{ background: "#111" }}>
                        <p className="text-xs" style={{ color: "#555" }}>{label}</p>
                        <p className="text-xs font-bold mt-0.5" style={{ color }}>{value}</p>
                      </div>
                    ))}
                  </div>

                  <div className="mt-3 rounded-xl p-3" style={{ background: "#111" }}>
                    <p className="text-xs font-semibold mb-2" style={{ color: "#888" }}>Distribution heures (24h)</p>
                    <div className="flex gap-1 h-4">
                      {[
                        { h: selectedReport.h_normal, color: "#22c55e" },
                        { h: selectedReport.h_legere, color: "#84cc16" },
                        { h: selectedReport.h_attention, color: "#f97316" },
                        { h: selectedReport.h_alerte, color: "#ef4444" },
                        { h: selectedReport.h_critique, color: "#dc2626" },
                      ].map(({ h, color }, i) =>
                        h > 0 ? (
                          <div key={i} className="h-full rounded"
                            style={{ width: `${(h / 24) * 100}%`, background: color, minWidth: "4px" }}
                            title={`${h}h`} />
                        ) : null
                      )}
                    </div>
                    <div className="flex justify-between mt-1 text-xs" style={{ color: "#444" }}>
                      <span>N:{selectedReport.h_normal}h</span>
                      <span>L:{selectedReport.h_legere}h</span>
                      <span>A:{selectedReport.h_attention}h</span>
                      <span style={{ color: "#ef4444" }}>AL:{selectedReport.h_alerte}h</span>
                    </div>
                  </div>
                </div>
              )}

              {selectedLSTM && (
                <div className="mt-3 rounded-xl p-3" style={{ background: "#111" }}>
                  <p className="text-xs font-semibold mb-2" style={{ color: "#888" }}>LSTM Autoencoder</p>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <p className="text-xs" style={{ color: "#555" }}>Anomalies</p>
                      <p className="text-sm font-bold text-red-400">{selectedLSTM.n_anomalies} / {selectedLSTM.n_test}</p>
                    </div>
                    <div>
                      <p className="text-xs" style={{ color: "#555" }}>Taux</p>
                      <p className="text-sm font-bold text-orange-400">{selectedLSTM.rate}%</p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-xs" style={{ color: "#555" }}>Seuil détection</p>
                      <p className="text-xs font-mono font-bold" style={{ color: "#6366f1" }}>{selectedLSTM.threshold.toFixed(6)}</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl p-4 flex flex-col items-center justify-center gap-3"
              style={{ background: "#141414", border: "1px dashed #2a2a2a", minHeight: "160px" }}>
              <Info size={24} style={{ color: "#333" }} />
              <p className="text-xs text-center" style={{ color: "#444" }}>
                Cliquez sur une liaison dans la carte pour voir ses détails
              </p>
            </div>
          )}

          {/* Alert summary */}
          <div className="rounded-2xl p-4" style={{ background: "#1a1a1a", border: "1px solid #2a2a2a" }}>
            <div className="flex items-center gap-2 mb-3">
              <AlertTriangle size={14} style={{ color: "#ef4444" }} />
              <h4 className="font-semibold text-sm" style={{ color: "#f5f5f5" }}>Résumé Alertes Prophet</h4>
            </div>
            <div className="space-y-2">
              {prophetAlertReport.map((r) => {
                const st = LINK_STATUS[r.liaison];
                return (
                  <button key={r.liaison}
                    onClick={() => setSelectedLink(selectedLink === r.liaison ? null : r.liaison)}
                    className="w-full flex items-center gap-2 rounded-lg p-2.5 text-left transition-all"
                    style={{
                      background: selectedLink === r.liaison ? `${st.color}15` : "#111",
                      border: `1px solid ${selectedLink === r.liaison ? `${st.color}40` : "#222"}`,
                    }}>
                    <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: st.color }} />
                    <span className="text-xs font-mono flex-1 truncate" style={{ color: "#ccc" }}>{r.liaison}</span>
                    <span className="text-xs font-bold" style={{ color: st.color }}>{r.max_pct}%</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
