import { useState, useEffect, useCallback, useRef } from "react";
import {
  LogIn, Activity, AlertTriangle, RefreshCw, Search,
  ChevronLeft, ChevronRight, Shield, Wrench, Eye, X,
  Download, FileText, FileSpreadsheet, File,
  Calendar,
} from "lucide-react";
import { api, type ActivityLog, type LogsPageResponse } from "../api/client";

const ORANGE = "#FF6600";

const PAGE_SIZES = [10, 25, 50, 100];

const ACTION_OPTIONS = [
  "Connexion", "Déconnexion",
  "Vue Globale consultée", "Analyse Réseau consultée",
  "Détection Anomalies consultée", "Prédiction Congestion consultée",
  "Alertes consultées", "Gestion Comptes consultée", "Journal d'activité consulté",
  "Création compte", "Suppression compte",
];

const STATUS_COLORS: Record<string, { bg: string; border: string; text: string; label: string }> = {
  success: { bg: "rgba(34,197,94,0.1)",  border: "rgba(34,197,94,0.25)",  text: "#22c55e", label: "Succès"  },
  error:   { bg: "rgba(239,68,68,0.1)",  border: "rgba(239,68,68,0.25)",  text: "#ef4444", label: "Erreur"  },
  warning: { bg: "rgba(234,179,8,0.1)",  border: "rgba(234,179,8,0.25)",  text: "#eab308", label: "Warning" },
};

const ROLE_MAP: Record<string, string> = {
  admin: "Administrateur", engineer: "Ingénieur", monitor: "Moniteur",
};
const STATUS_MAP: Record<string, string> = {
  success: "Succès", error: "Erreur", warning: "Warning",
};

// ── Sub-components ────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: string }) {
  const s = STATUS_COLORS[status] ?? STATUS_COLORS.success;
  return (
    <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
      style={{ background: s.bg, border: `1px solid ${s.border}`, color: s.text }}>
      {s.label}
    </span>
  );
}

function RoleBadge({ role }: { role: string }) {
  const isAdmin   = role === "admin";
  const isMonitor = role === "monitor";
  return (
    <span className="text-xs font-semibold px-2 py-0.5 rounded-full flex items-center gap-1 w-fit"
      style={{
        background: isAdmin ? "rgba(239,68,68,0.1)" : isMonitor ? "rgba(34,197,94,0.1)" : "rgba(59,130,246,0.1)",
        border: `1px solid ${isAdmin ? "rgba(239,68,68,0.2)" : isMonitor ? "rgba(34,197,94,0.2)" : "rgba(59,130,246,0.2)"}`,
        color: isAdmin ? "#ef4444" : isMonitor ? "#22c55e" : "#3b82f6",
      }}>
      {isAdmin ? <Shield size={10} /> : isMonitor ? <Eye size={10} /> : <Wrench size={10} />}
      {isAdmin ? "Admin" : isMonitor ? "Moniteur" : "Ingénieur"}
    </span>
  );
}

function formatTs(ts: string): string {
  try {
    return new Date(ts).toLocaleString("fr-FR", {
      day: "2-digit", month: "2-digit", year: "numeric",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
    });
  } catch { return ts; }
}

interface StatCardProps { icon: React.ElementType; label: string; value: number; color: string }
function StatCard({ icon: Icon, label, value, color }: StatCardProps) {
  return (
    <div className="rounded-2xl p-4 flex items-center gap-4"
      style={{ background: "#141414", border: "1px solid #1f1f1f" }}>
      <div className="rounded-xl p-3 flex-shrink-0"
        style={{ background: `${color}18`, border: `1px solid ${color}30` }}>
        <Icon size={18} style={{ color }} />
      </div>
      <div>
        <p className="text-2xl font-bold" style={{ color: "#f5f5f5" }}>{value.toLocaleString()}</p>
        <p className="text-xs mt-0.5" style={{ color: "#555" }}>{label}</p>
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export default function LogsSection() {
  const [data, setData]       = useState<LogsPageResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState<string | null>(null);

  const [page, setPage]                 = useState(1);
  const [limit, setLimit]               = useState(25);
  const [search, setSearch]             = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterRole, setFilterRole]     = useState("");
  const [filterAction, setFilterAction] = useState("");
  const [filterDateFrom, setFilterDateFrom] = useState("");
  const [filterDateTo,   setFilterDateTo]   = useState("");

  const [exportLoading, setExportLoading] = useState<string | null>(null);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  // Close export dropdown on outside click
  useEffect(() => {
    if (!showExportMenu) return;
    const handler = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node))
        setShowExportMenu(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [showExportMenu]);

  const buildParams = useCallback(() => ({
    search:    search    || undefined,
    status:    filterStatus  || undefined,
    role:      filterRole    || undefined,
    action:    filterAction  || undefined,
    date_from: filterDateFrom || undefined,
    date_to:   filterDateTo   || undefined,
  }), [search, filterStatus, filterRole, filterAction, filterDateFrom, filterDateTo]);

  const fetchLogs = useCallback(async (p = page) => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.getLogs({ page: p, limit, ...buildParams() });
      setData(result);
    } catch (e: any) {
      setError(e.message ?? "Erreur de chargement");
    } finally {
      setLoading(false);
    }
  }, [page, limit, buildParams]);

  useEffect(() => { fetchLogs(page); }, [page, limit, filterStatus, filterRole, filterAction, filterDateFrom, filterDateTo]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchLogs(1);
  };

  // Build a human-readable filter summary
  const getFilterSummary = (): string => {
    const parts: string[] = [];
    if (search)        parts.push(`Recherche: "${search}"`);
    if (filterStatus)  parts.push(`Statut: ${STATUS_MAP[filterStatus] ?? filterStatus}`);
    if (filterRole)    parts.push(`Rôle: ${ROLE_MAP[filterRole] ?? filterRole}`);
    if (filterAction)  parts.push(`Action: ${filterAction}`);
    if (filterDateFrom) parts.push(`Du: ${filterDateFrom}`);
    if (filterDateTo)   parts.push(`Au: ${filterDateTo}`);
    return parts.join(" | ");
  };

  // ── Export handler ────────────────────────────────────────────────────────
  const handleExport = async (format: "pdf" | "excel" | "csv") => {
    setShowExportMenu(false);
    setExportLoading(format);
    try {
      await api.downloadLogsReport({ format, ...buildParams() });
    } catch (e: any) {
      setError(e.message ?? "Erreur lors de l'export");
    } finally {
      setExportLoading(null);
    }
  };

  const totalPages = data ? Math.max(1, Math.ceil(data.total / limit)) : 1;

  const inputStyle  = { background: "#0d0d0d", color: "#ddd", border: "1px solid #2a2a2a", outline: "none" };
  const selectStyle = { ...inputStyle, appearance: "none" as const, WebkitAppearance: "none" as const };

  return (
    <div className="space-y-4">

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard icon={LogIn}         label="Total Connexions"    value={data?.total_logins  ?? 0} color="#06b6d4" />
        <StatCard icon={Activity}      label="Actions Aujourd'hui" value={data?.actions_today ?? 0} color={ORANGE}  />
        <StatCard icon={AlertTriangle} label="Erreurs"             value={data?.errors        ?? 0} color="#ef4444" />
      </div>

      {/* Filters + Search */}
      <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #1f1f1f" }}>
        <form onSubmit={handleSearch} className="flex flex-wrap gap-3 items-end">

          {/* Search */}
          <div className="flex-1 min-w-48 flex flex-col gap-1">
            <label className="text-xs font-semibold" style={{ color: "#555" }}>Recherche</label>
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: "#444" }} />
              <input value={search} onChange={e => setSearch(e.target.value)}
                placeholder="Utilisateur, action, détails…"
                className="w-full pl-8 pr-3 py-2 rounded-lg text-xs" style={inputStyle} />
              {search && (
                <button type="button" onClick={() => { setSearch(""); setPage(1); setTimeout(() => fetchLogs(1), 0); }}
                  className="absolute right-2 top-1/2 -translate-y-1/2">
                  <X size={12} style={{ color: "#555" }} />
                </button>
              )}
            </div>
          </div>

          {/* Date from */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold flex items-center gap-1" style={{ color: "#555" }}>
              <Calendar size={11} />Du
            </label>
            <input type="date" value={filterDateFrom}
              onChange={e => { setFilterDateFrom(e.target.value); setPage(1); }}
              className="px-3 py-2 rounded-lg text-xs"
              style={{ ...inputStyle, colorScheme: "dark" }} />
          </div>

          {/* Date to */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold flex items-center gap-1" style={{ color: "#555" }}>
              <Calendar size={11} />Au
            </label>
            <input type="date" value={filterDateTo}
              onChange={e => { setFilterDateTo(e.target.value); setPage(1); }}
              className="px-3 py-2 rounded-lg text-xs"
              style={{ ...inputStyle, colorScheme: "dark" }} />
          </div>

          {/* Status filter */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold" style={{ color: "#555" }}>Statut</label>
            <select value={filterStatus} onChange={e => { setFilterStatus(e.target.value); setPage(1); }}
              className="px-3 py-2 rounded-lg text-xs pr-7" style={selectStyle}>
              <option value="">Tous</option>
              <option value="success">Succès</option>
              <option value="error">Erreur</option>
              <option value="warning">Warning</option>
            </select>
          </div>

          {/* Role filter */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold" style={{ color: "#555" }}>Rôle</label>
            <select value={filterRole} onChange={e => { setFilterRole(e.target.value); setPage(1); }}
              className="px-3 py-2 rounded-lg text-xs pr-7" style={selectStyle}>
              <option value="">Tous</option>
              <option value="admin">Admin</option>
              <option value="engineer">Ingénieur</option>
              <option value="monitor">Moniteur</option>
            </select>
          </div>

          {/* Action filter */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold" style={{ color: "#555" }}>Action</label>
            <select value={filterAction} onChange={e => { setFilterAction(e.target.value); setPage(1); }}
              className="px-3 py-2 rounded-lg text-xs pr-7" style={selectStyle}>
              <option value="">Toutes</option>
              {ACTION_OPTIONS.map(a => <option key={a} value={a}>{a}</option>)}
            </select>
          </div>

          {/* Page size */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold" style={{ color: "#555" }}>Par page</label>
            <select value={limit} onChange={e => { setLimit(Number(e.target.value)); setPage(1); }}
              className="px-3 py-2 rounded-lg text-xs pr-7" style={selectStyle}>
              {PAGE_SIZES.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          {/* Action buttons */}
          <div className="flex gap-2 items-end">
            {/* Search submit */}
            <button type="submit" className="px-4 py-2 rounded-lg text-xs font-bold"
              style={{ background: ORANGE, color: "white" }}>
              Chercher
            </button>

            {/* Refresh */}
            <button type="button" onClick={() => fetchLogs(page)}
              className="p-2 rounded-lg" title="Actualiser"
              style={{ background: "#1a1a1a", border: "1px solid #2a2a2a", color: "#555" }}
              onMouseEnter={e => (e.currentTarget.style.color = ORANGE)}
              onMouseLeave={e => (e.currentTarget.style.color = "#555")}>
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            </button>

            {/* Reset filters */}
            {(filterStatus || filterRole || filterAction || filterDateFrom || filterDateTo || search) && (
              <button type="button" title="Réinitialiser les filtres"
                onClick={() => {
                  setSearch(""); setFilterStatus(""); setFilterRole("");
                  setFilterAction(""); setFilterDateFrom(""); setFilterDateTo("");
                  setPage(1); setTimeout(() => fetchLogs(1), 0);
                }}
                className="p-2 rounded-lg text-xs"
                style={{ background: "#1a1a1a", border: "1px solid #2a2a2a", color: "#666" }}
                onMouseEnter={e => (e.currentTarget.style.color = "#ef4444")}
                onMouseLeave={e => (e.currentTarget.style.color = "#666")}>
                <X size={14} />
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Export / Print toolbar */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p className="text-xs" style={{ color: "#444" }}>
          {data ? `${data.total.toLocaleString()} entrée(s) au total` : ""}
          {getFilterSummary() && <span style={{ color: "#333" }}> — {getFilterSummary()}</span>}
        </p>

        <div className="flex items-center gap-2">

          {/* Export dropdown */}
          <div ref={exportMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setShowExportMenu(v => !v)}
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition-all"
              style={{ background: "#1a1a1a", border: "1px solid #2a2a2a", color: "#aaa" }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = ORANGE; e.currentTarget.style.color = ORANGE; }}
              onMouseLeave={e => { if (!showExportMenu) { e.currentTarget.style.borderColor = "#2a2a2a"; e.currentTarget.style.color = "#aaa"; }}}
              disabled={!!exportLoading}>
              {exportLoading
                ? <RefreshCw size={13} className="animate-spin" />
                : <Download size={13} />}
              <span>{exportLoading ? "Export en cours…" : "Télécharger"}</span>
              <svg width="9" height="9" viewBox="0 0 10 10" fill="currentColor">
                <path d="M5 7L1 3h8z"/>
              </svg>
            </button>

            {showExportMenu && (
              <div className="absolute right-0 top-10 rounded-xl shadow-2xl overflow-hidden z-50"
                style={{ width: 180, background: "#141414", border: "1px solid #2a2a2a",
                         boxShadow: "0 12px 40px rgba(0,0,0,0.6)" }}>

                <div className="px-3 py-2" style={{ borderBottom: "1px solid #1f1f1f" }}>
                  <span className="text-xs font-bold uppercase tracking-widest" style={{ color: "#555" }}>
                    Format d'export
                  </span>
                </div>

                {[
                  { fmt: "pdf"   as const, icon: FileText,        label: "PDF",   desc: "Rapport imprimable",   color: "#ef4444" },
                  { fmt: "excel" as const, icon: FileSpreadsheet, label: "Excel", desc: "Feuille de calcul",    color: "#22c55e" },
                  { fmt: "csv"   as const, icon: File,            label: "CSV",   desc: "Données brutes",       color: "#06b6d4" },
                ].map(({ fmt, icon: Icon, label, desc, color }) => (
                  <button key={fmt} type="button"
                    onClick={() => handleExport(fmt)}
                    className="w-full flex items-center gap-3 px-3 py-2.5 text-left transition-all"
                    style={{ color: "#999" }}
                    onMouseEnter={e => (e.currentTarget.style.background = "#1f1f1f")}
                    onMouseLeave={e => (e.currentTarget.style.background = "transparent")}>
                    <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                      style={{ background: `${color}18`, border: `1px solid ${color}30` }}>
                      <Icon size={13} style={{ color }} />
                    </div>
                    <div>
                      <p className="text-xs font-semibold" style={{ color: "#ddd" }}>{label}</p>
                      <p className="text-xs" style={{ color: "#444" }}>{desc}</p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl" style={{ background: "#141414", border: "1px solid #1f1f1f" }}>
        {error && (
          <div className="px-5 py-3 text-xs flex items-center gap-2" style={{ color: "#ef4444" }}>
            <AlertTriangle size={13} />
            {error}
            <button onClick={() => setError(null)} className="ml-auto">
              <X size={12} />
            </button>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr style={{ borderBottom: "1px solid #1f1f1f" }}>
                {["#", "Utilisateur", "Rôle", "Date & Heure", "Action", "Détails", "Statut", "Adresse IP"].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wide"
                    style={{ color: "#444", whiteSpace: "nowrap" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-xs" style={{ color: "#444" }}>
                    Chargement…
                  </td>
                </tr>
              ) : !data || data.items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-xs" style={{ color: "#444" }}>
                    Aucun log trouvé.
                  </td>
                </tr>
              ) : (
                data.items.map((log: ActivityLog) => (
                  <tr key={log.id}
                    style={{ borderBottom: "1px solid #111" }}
                    onMouseEnter={e => (e.currentTarget.style.background = "#181818")}
                    onMouseLeave={e => (e.currentTarget.style.background = "transparent")}>
                    <td className="px-4 py-3">
                      <span className="text-xs font-mono" style={{ color: "#444" }}>{log.id}</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0"
                          style={{ background: "linear-gradient(135deg,#FF6600,#FF8C00)" }}>
                          <span className="text-white text-xs font-bold" style={{ fontSize: 9 }}>
                            {log.username.slice(0, 2).toUpperCase()}
                          </span>
                        </div>
                        <span className="text-xs font-semibold" style={{ color: "#ddd" }}>{log.username}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3"><RoleBadge role={log.user_role} /></td>
                    <td className="px-4 py-3">
                      <span className="text-xs font-mono" style={{ color: "#888", whiteSpace: "nowrap" }}>
                        {formatTs(log.timestamp)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs font-medium" style={{ color: "#ccc", whiteSpace: "nowrap" }}>
                        {log.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 max-w-xs">
                      <span className="text-xs" style={{ color: "#666" }} title={log.details ?? ""}>
                        {log.details
                          ? log.details.length > 60 ? log.details.slice(0, 60) + "…" : log.details
                          : "—"}
                      </span>
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={log.status} /></td>
                    <td className="px-4 py-3">
                      <span className="text-xs font-mono" style={{ color: "#555" }}>{log.ip_address || "—"}</span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {data && data.total > 0 && (
          <div className="flex items-center justify-between px-5 py-3"
            style={{ borderTop: "1px solid #1f1f1f" }}>
            <span className="text-xs" style={{ color: "#555" }}>
              {((page - 1) * limit) + 1}–{Math.min(page * limit, data.total)} sur {data.total.toLocaleString()} entrées
            </span>
            <div className="flex items-center gap-2">
              <button disabled={page <= 1} onClick={() => setPage(p => p - 1)}
                className="p-1.5 rounded-lg text-xs disabled:opacity-30"
                style={{ background: "#1a1a1a", border: "1px solid #2a2a2a", color: "#888" }}>
                <ChevronLeft size={14} />
              </button>
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                const start = Math.max(1, Math.min(page - 2, totalPages - 4));
                const p = start + i;
                return (
                  <button key={p} onClick={() => setPage(p)}
                    className="w-7 h-7 rounded-lg text-xs font-semibold"
                    style={{
                      background: p === page ? ORANGE : "#1a1a1a",
                      border: `1px solid ${p === page ? ORANGE : "#2a2a2a"}`,
                      color: p === page ? "white" : "#888",
                    }}>
                    {p}
                  </button>
                );
              })}
              <button disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}
                className="p-1.5 rounded-lg text-xs disabled:opacity-30"
                style={{ background: "#1a1a1a", border: "1px solid #2a2a2a", color: "#888" }}>
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
