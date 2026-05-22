import { useState, useEffect, useMemo } from "react";
import {
  UserPlus, Users, Shield, Wrench, Eye,
  RefreshCw, Search, X, Pencil, Trash2,
  ToggleLeft, ToggleRight, CheckCircle, XCircle, ChevronDown,
} from "lucide-react";
import { api } from "../api/client";

const ORANGE = "#FF6600";

// ── Role config (Admin=red, Engineer=blue, Monitor=green) ─────────────────────
const ROLE_CFG: Record<string, {
  color: string; bg: string; border: string; label: string; Icon: React.ElementType;
}> = {
  admin:    { color: "#ef4444", bg: "rgba(239,68,68,0.1)",  border: "rgba(239,68,68,0.25)",  label: "Admin",     Icon: Shield },
  engineer: { color: "#3b82f6", bg: "rgba(59,130,246,0.1)", border: "rgba(59,130,246,0.25)", label: "Ingénieur", Icon: Wrench },
  monitor:  { color: "#22c55e", bg: "rgba(34,197,94,0.1)",  border: "rgba(34,197,94,0.25)",  label: "Moniteur",  Icon: Eye   },
};

function RoleBadge({ role }: { role: string }) {
  const cfg = ROLE_CFG[role] ?? ROLE_CFG.engineer;
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full"
      style={{ background: cfg.bg, border: `1px solid ${cfg.border}`, color: cfg.color }}>
      <cfg.Icon size={10} /> {cfg.label}
    </span>
  );
}

function StatusBadge({ active }: { active: boolean }) {
  return active ? (
    <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full"
      style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)", color: "#22c55e" }}>
      <CheckCircle size={10} /> Actif
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full"
      style={{ background: "rgba(100,100,100,0.1)", border: "1px solid rgba(100,100,100,0.2)", color: "#555" }}>
      <XCircle size={10} /> Inactif
    </span>
  );
}

interface UserRow {
  id: number;
  username: string;
  email: string;
  role: string;
  is_active: boolean;
  created_at: string | null;
}

type ModalType = "create" | "edit" | "delete" | null;

const EMPTY_FORM = { username: "", email: "", password: "", role: "engineer" };

const inputCls = "w-full px-3 py-2 rounded-lg text-xs outline-none";
const inputStyle = { background: "#0d0d0d", color: "#ddd", border: "1px solid #2a2a2a" };
const labelStyle = { color: "#555" };
const selectStyle = { ...inputStyle, appearance: "none" as const };

// ── Form fields shared between create and edit ─────────────────────────────
function FormFields({ form, setForm, isCreate }: {
  form: typeof EMPTY_FORM;
  setForm: React.Dispatch<React.SetStateAction<typeof EMPTY_FORM>>;
  isCreate: boolean;
}) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold" style={labelStyle}>Nom d'utilisateur</label>
          <input value={form.username} onChange={e => setForm(f => ({ ...f, username: e.target.value }))}
            placeholder="ex: john.doe" className={inputCls} style={inputStyle} />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold" style={labelStyle}>Email</label>
          <input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
            placeholder="john@orange.tn" className={inputCls} style={inputStyle} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold" style={labelStyle}>
            {isCreate ? "Mot de passe" : "Nouveau mot de passe (optionnel)"}
          </label>
          <input type="password" value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
            placeholder="••••••••" className={inputCls} style={inputStyle} />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs font-semibold" style={labelStyle}>Rôle</label>
          <div className="relative">
            <select value={form.role} onChange={e => setForm(f => ({ ...f, role: e.target.value }))}
              className={`${inputCls} pr-7`} style={selectStyle}>
              <option value="engineer">Ingénieur</option>
              <option value="monitor">Moniteur</option>
              <option value="admin">Admin</option>
            </select>
            <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: "#555" }} />
          </div>
        </div>
      </div>
      <div className="rounded-lg px-3 py-2 flex items-center gap-2"
        style={{ background: "#0d0d0d", border: "1px solid #1f1f1f" }}>
        <span className="text-xs" style={{ color: "#555" }}>Aperçu du rôle :</span>
        <RoleBadge role={form.role} />
        <span className="text-xs ml-auto" style={{ color: "#444" }}>
          {form.role === "admin"    ? "Accès complet + logs + gestion users"
         : form.role === "engineer" ? "Accès analyses + détection + prédiction"
         :                            "Accès limité : Vue globale, Analyse, Dashboard"}
        </span>
      </div>
    </div>
  );
}

// ── Stat card ─────────────────────────────────────────────────────────────────
function StatCard({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="rounded-xl px-4 py-3 flex flex-col gap-1"
      style={{ background: "#141414", border: "1px solid #1f1f1f" }}>
      <p className="text-2xl font-extrabold leading-none" style={{ color }}>{value}</p>
      <p className="text-xs" style={{ color: "#555" }}>{label}</p>
    </div>
  );
}

// ── Modal wrapper ─────────────────────────────────────────────────────────────
function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: "rgba(0,0,0,0.7)" }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="rounded-2xl w-full max-w-md mx-4 shadow-2xl"
        style={{ background: "#141414", border: "1px solid #2a2a2a" }}>
        <div className="flex items-center justify-between px-5 py-4"
          style={{ borderBottom: "1px solid #1f1f1f" }}>
          <p className="text-sm font-bold" style={{ color: "#f5f5f5" }}>{title}</p>
          <button onClick={onClose} className="p-1 rounded-lg"
            style={{ color: "#555" }}
            onMouseEnter={e => (e.currentTarget.style.color = "#ef4444")}
            onMouseLeave={e => (e.currentTarget.style.color = "#555")}>
            <X size={15} />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function UsersSection() {
  const [users, setUsers]       = useState<UserRow[]>([]);
  const [loading, setLoading]   = useState(false);
  const [modal, setModal]       = useState<ModalType>(null);
  const [editing, setEditing]   = useState<UserRow | null>(null);
  const [deleting, setDeleting] = useState<UserRow | null>(null);
  const [form, setForm]         = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const [modalFeedback, setModalFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  const [search, setSearch]           = useState("");
  const [filterRole, setFilterRole]   = useState("");
  const [filterStatus, setFilterStatus] = useState("");

  // ── Fetch ──────────────────────────────────────────────────────────────────
  const fetchUsers = async () => {
    setLoading(true);
    try {
      const data = await api.getUsers();
      setUsers(data as UserRow[]);
    } catch {
      // silently ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchUsers(); }, []);

  const flash = (type: "ok" | "err", msg: string) => {
    setFeedback({ type, msg });
    if (type === "err") setTimeout(() => setFeedback(null), 3500);
  };

  // ── Filtered list ──────────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return users.filter(u => {
      if (q && !u.username.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) return false;
      if (filterRole && u.role !== filterRole) return false;
      if (filterStatus === "active"   && !u.is_active) return false;
      if (filterStatus === "inactive" &&  u.is_active) return false;
      return true;
    });
  }, [users, search, filterRole, filterStatus]);

  // ── Stats ──────────────────────────────────────────────────────────────────
  const stats = useMemo(() => ({
    total:     users.length,
    admins:    users.filter(u => u.role === "admin").length,
    engineers: users.filter(u => u.role === "engineer").length,
    monitors:  users.filter(u => u.role === "monitor").length,
    active:    users.filter(u => u.is_active).length,
    inactive:  users.filter(u => !u.is_active).length,
  }), [users]);

  // ── Open modals ────────────────────────────────────────────────────────────
  const openCreate = () => { setForm(EMPTY_FORM); setModal("create"); };
  const openEdit   = (u: UserRow) => {
    setEditing(u);
    setForm({ username: u.username, email: u.email, password: "", role: u.role });
    setModal("edit");
  };
  const openDelete = (u: UserRow) => { setDeleting(u); setModal("delete"); };
  const closeModal = () => { setModal(null); setEditing(null); setDeleting(null); setModalFeedback(null); };

  // ── Submit create ──────────────────────────────────────────────────────────
  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.username.trim() || !form.email.trim() || !form.password.trim()) {
      flash("err", "Tous les champs sont obligatoires.");
      return;
    }
    setSubmitting(true);
    try {
      await api.createUser(form as any);
      setModalFeedback({ type: "ok", msg: `Compte "${form.username}" créé avec succès.` });
      fetchUsers();
    } catch (err: any) {
      setModalFeedback({ type: "err", msg: err.message ?? "Erreur lors de la création." });
    } finally {
      setSubmitting(false);
    }
  };

  // ── Submit edit ────────────────────────────────────────────────────────────
  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSubmitting(true);
    try {
      const body: any = {};
      if (form.username !== editing.username) body.username = form.username;
      if (form.email    !== editing.email)    body.email    = form.email;
      if (form.role     !== editing.role)     body.role     = form.role;
      if (form.password.trim())               body.password = form.password;
      await api.updateUser(editing.id, body);
      flash("ok", `Compte "${form.username}" modifié.`);
      closeModal();
      fetchUsers();
    } catch (err: any) {
      flash("err", err.message ?? "Erreur lors de la modification.");
    } finally {
      setSubmitting(false);
    }
  };

  // ── Delete ─────────────────────────────────────────────────────────────────
  const handleDelete = async () => {
    if (!deleting) return;
    setSubmitting(true);
    try {
      await api.deleteUser(deleting.id);
      flash("ok", `Compte "${deleting.username}" supprimé.`);
      closeModal();
      fetchUsers();
    } catch (err: any) {
      flash("err", err.message ?? "Erreur lors de la suppression.");
    } finally {
      setSubmitting(false);
    }
  };

  // ── Toggle active ──────────────────────────────────────────────────────────
  const handleToggle = async (u: UserRow) => {
    try {
      await api.toggleUserActive(u.id);
      flash("ok", `Compte "${u.username}" ${u.is_active ? "désactivé" : "activé"}.`);
      fetchUsers();
    } catch (err: any) {
      flash("err", err.message ?? "Erreur.");
    }
  };


  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-4">

      {/* Stats */}
      <div className="grid grid-cols-3 xl:grid-cols-6 gap-3">
        <StatCard label="Total"      value={stats.total}     color="#f5f5f5" />
        <StatCard label="Admins"     value={stats.admins}    color="#ef4444" />
        <StatCard label="Ingénieurs" value={stats.engineers} color="#3b82f6" />
        <StatCard label="Moniteurs"  value={stats.monitors}  color="#22c55e" />
        <StatCard label="Actifs"     value={stats.active}    color="#22c55e" />
        <StatCard label="Inactifs"   value={stats.inactive}  color="#555"    />
      </div>

      {/* Feedback banner */}
      {feedback && (
        <div className="rounded-xl px-4 py-2.5 flex items-center gap-2 text-xs font-semibold"
          style={{
            background: feedback.type === "ok" ? "rgba(34,197,94,0.08)" : "rgba(239,68,68,0.08)",
            border: `1px solid ${feedback.type === "ok" ? "rgba(34,197,94,0.2)" : "rgba(239,68,68,0.2)"}`,
            color: feedback.type === "ok" ? "#22c55e" : "#ef4444",
          }}>
          {feedback.type === "ok" ? <CheckCircle size={13} /> : <XCircle size={13} />}
          {feedback.msg}
        </div>
      )}

      {/* Toolbar */}
      <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #1f1f1f" }}>
        <div className="flex flex-wrap gap-3 items-end">

          {/* Search */}
          <div className="flex-1 min-w-48 flex flex-col gap-1">
            <label className="text-xs font-semibold" style={labelStyle}>Recherche</label>
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: "#444" }} />
              <input value={search} onChange={e => setSearch(e.target.value)}
                placeholder="Nom ou email..." className={`${inputCls} pl-8 pr-7`} style={inputStyle} />
              {search && (
                <button onClick={() => setSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2">
                  <X size={12} style={{ color: "#555" }} />
                </button>
              )}
            </div>
          </div>

          {/* Role filter */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold" style={labelStyle}>Rôle</label>
            <div className="relative">
              <select value={filterRole} onChange={e => setFilterRole(e.target.value)}
                className={`${inputCls} pr-7`} style={{ ...selectStyle, width: 130 }}>
                <option value="">Tous</option>
                <option value="admin">Admin</option>
                <option value="engineer">Ingénieur</option>
                <option value="monitor">Moniteur</option>
              </select>
              <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: "#555" }} />
            </div>
          </div>

          {/* Status filter */}
          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold" style={labelStyle}>Statut</label>
            <div className="relative">
              <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
                className={`${inputCls} pr-7`} style={{ ...selectStyle, width: 120 }}>
                <option value="">Tous</option>
                <option value="active">Actifs</option>
                <option value="inactive">Inactifs</option>
              </select>
              <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: "#555" }} />
            </div>
          </div>

          {/* Spacer */}
          <div className="flex-1" />

          {/* Refresh */}
          <button onClick={fetchUsers}
            className="p-2 rounded-lg" title="Actualiser"
            style={{ background: "#1a1a1a", border: "1px solid #2a2a2a", color: "#555" }}
            onMouseEnter={e => (e.currentTarget.style.color = ORANGE)}
            onMouseLeave={e => (e.currentTarget.style.color = "#555")}>
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          </button>

          {/* Create button */}
          <button onClick={openCreate}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold"
            style={{ background: ORANGE, color: "white" }}>
            <UserPlus size={13} /> Ajouter un utilisateur
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "#141414", border: "1px solid #1f1f1f" }}>
        <div className="px-5 py-3 flex items-center gap-2" style={{ borderBottom: "1px solid #1f1f1f" }}>
          <Users size={14} style={{ color: ORANGE }} />
          <p className="text-sm font-semibold" style={{ color: "#f5f5f5" }}>
            Comptes utilisateurs
          </p>
          <span className="ml-auto text-xs" style={{ color: "#444" }}>
            {filtered.length} / {users.length}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr style={{ borderBottom: "1px solid #1f1f1f" }}>
                {["Utilisateur", "Email", "Rôle", "Statut", "Créé le", "Actions"].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wide"
                    style={{ color: "#444" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-xs" style={{ color: "#444" }}>Chargement…</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-xs" style={{ color: "#444" }}>Aucun utilisateur trouvé.</td></tr>
              ) : filtered.map(u => (
                <tr key={u.id}
                  style={{ borderBottom: "1px solid #111", opacity: u.is_active ? 1 : 0.5 }}
                  onMouseEnter={e => (e.currentTarget.style.background = "#181818")}
                  onMouseLeave={e => (e.currentTarget.style.background = "transparent")}>

                  {/* Avatar + username */}
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0"
                        style={{ background: `linear-gradient(135deg, ${ROLE_CFG[u.role]?.color ?? ORANGE}, ${ORANGE})` }}>
                        <span className="text-white font-bold" style={{ fontSize: 10 }}>
                          {u.username.slice(0, 2).toUpperCase()}
                        </span>
                      </div>
                      <span className="text-xs font-semibold" style={{ color: "#ddd" }}>{u.username}</span>
                    </div>
                  </td>

                  {/* Email */}
                  <td className="px-4 py-3">
                    <span className="text-xs" style={{ color: "#666" }}>{u.email}</span>
                  </td>

                  {/* Role badge */}
                  <td className="px-4 py-3"><RoleBadge role={u.role} /></td>

                  {/* Status badge */}
                  <td className="px-4 py-3"><StatusBadge active={u.is_active} /></td>

                  {/* Created */}
                  <td className="px-4 py-3">
                    <span className="text-xs font-mono" style={{ color: "#555" }}>
                      {u.created_at ? u.created_at.slice(0, 10) : "—"}
                    </span>
                  </td>

                  {/* Actions */}
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">

                      {/* Edit */}
                      <button onClick={() => openEdit(u)} title="Modifier"
                        className="p-1.5 rounded-lg transition-all"
                        style={{ background: "rgba(59,130,246,0.08)", color: "#3b82f6", border: "1px solid rgba(59,130,246,0.15)" }}
                        onMouseEnter={e => (e.currentTarget.style.background = "rgba(59,130,246,0.18)")}
                        onMouseLeave={e => (e.currentTarget.style.background = "rgba(59,130,246,0.08)")}>
                        <Pencil size={12} />
                      </button>

                      {/* Toggle active */}
                      <button onClick={() => handleToggle(u)} title={u.is_active ? "Désactiver" : "Activer"}
                        disabled={u.email === "admin@orange.tn"}
                        className="p-1.5 rounded-lg transition-all disabled:opacity-30"
                        style={{
                          background: u.is_active ? "rgba(234,179,8,0.08)" : "rgba(34,197,94,0.08)",
                          color: u.is_active ? "#eab308" : "#22c55e",
                          border: `1px solid ${u.is_active ? "rgba(234,179,8,0.2)" : "rgba(34,197,94,0.2)"}`,
                        }}
                        onMouseEnter={e => (e.currentTarget.style.opacity = "0.75")}
                        onMouseLeave={e => (e.currentTarget.style.opacity = "1")}>
                        {u.is_active ? <ToggleRight size={12} /> : <ToggleLeft size={12} />}
                      </button>

                      {/* Delete */}
                      <button onClick={() => openDelete(u)} title="Supprimer"
                        disabled={u.email === "admin@orange.tn"}
                        className="p-1.5 rounded-lg transition-all disabled:opacity-30"
                        style={{ background: "rgba(239,68,68,0.08)", color: "#ef4444", border: "1px solid rgba(239,68,68,0.15)" }}
                        onMouseEnter={e => (e.currentTarget.style.background = "rgba(239,68,68,0.18)")}
                        onMouseLeave={e => (e.currentTarget.style.background = "rgba(239,68,68,0.08)")}>
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── RBAC Reference table ──────────────────────────────────────────── */}
      <div className="rounded-2xl p-5" style={{ background: "#141414", border: "1px solid #1f1f1f" }}>
        <div className="flex items-center gap-2 mb-4">
          <Shield size={14} style={{ color: ORANGE }} />
          <p className="text-sm font-semibold" style={{ color: "#f5f5f5" }}>Matrice des permissions RBAC</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr style={{ borderBottom: "1px solid #1f1f1f" }}>
                <th className="text-left pb-2 pr-6 text-xs font-semibold uppercase tracking-wide" style={{ color: "#444" }}>Page / Fonctionnalité</th>
                {["admin","engineer","monitor"].map(r => (
                  <th key={r} className="text-center pb-2 px-3 text-xs font-semibold" style={{ color: ROLE_CFG[r].color }}>
                    <RoleBadge role={r} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="text-xs">
              {[
                ["Vue Globale & Topologie",       true,  true,  true ],
                ["Analyse Réseau",                 true,  true,  true ],
                ["Dashboard (Alertes)",            true,  true,  true ],
                ["Détection Anomalies",            true,  true,  false],
                ["Prédiction Congestion",          true,  true,  false],
                ["Gestion Utilisateurs",           true,  false, false],
                ["Journaux d'activité (Logs)",     true,  false, false],
              ].map(([label, a, e, m], i) => (
                <tr key={i} style={{ borderBottom: "1px solid #111" }}
                  onMouseEnter={ev => (ev.currentTarget.style.background = "#181818")}
                  onMouseLeave={ev => (ev.currentTarget.style.background = "transparent")}>
                  <td className="py-2 pr-6" style={{ color: "#888" }}>{label as string}</td>
                  {[a, e, m].map((ok, j) => (
                    <td key={j} className="py-2 px-3 text-center">
                      {ok
                        ? <CheckCircle size={14} style={{ color: "#22c55e", margin: "0 auto" }} />
                        : <XCircle    size={14} style={{ color: "#2a2a2a", margin: "0 auto" }} />}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Modal : Create ────────────────────────────────────────────────── */}
      {modal === "create" && (
        <Modal title="Ajouter un utilisateur" onClose={closeModal}>
          <form onSubmit={handleCreate} className="space-y-4">
            <FormFields form={form} setForm={setForm} isCreate />
            {modalFeedback && (
              <div className="rounded-lg px-3 py-2 flex items-center gap-2 text-xs font-semibold"
                style={{
                  background: modalFeedback.type === "ok" ? "rgba(34,197,94,0.1)" : "rgba(239,68,68,0.1)",
                  border: `1px solid ${modalFeedback.type === "ok" ? "rgba(34,197,94,0.3)" : "rgba(239,68,68,0.3)"}`,
                  color: modalFeedback.type === "ok" ? "#22c55e" : "#ef4444",
                }}>
                {modalFeedback.type === "ok" ? <CheckCircle size={13} /> : <XCircle size={13} />}
                {modalFeedback.msg}
              </div>
            )}
            <div className="flex items-center gap-3 pt-1">
              <button type="submit" disabled={submitting}
                className="px-4 py-2 rounded-lg text-xs font-bold"
                style={{ background: ORANGE, color: "white", opacity: submitting ? 0.7 : 1 }}>
                {submitting ? "Création…" : "Créer le compte"}
              </button>
              <button type="button" onClick={closeModal}
                className="px-4 py-2 rounded-lg text-xs font-semibold"
                style={{ background: "#1a1a1a", color: "#666", border: "1px solid #2a2a2a" }}>
                Annuler
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ── Modal : Edit ──────────────────────────────────────────────────── */}
      {modal === "edit" && editing && (
        <Modal title={`Modifier — ${editing.username}`} onClose={closeModal}>
          <form onSubmit={handleEdit} className="space-y-4">
            <FormFields form={form} setForm={setForm} isCreate={false} />
            <div className="flex items-center gap-3 pt-1">
              <button type="submit" disabled={submitting}
                className="px-4 py-2 rounded-lg text-xs font-bold"
                style={{ background: "#3b82f6", color: "white", opacity: submitting ? 0.7 : 1 }}>
                {submitting ? "Enregistrement…" : "Enregistrer"}
              </button>
              <button type="button" onClick={closeModal}
                className="px-4 py-2 rounded-lg text-xs font-semibold"
                style={{ background: "#1a1a1a", color: "#666", border: "1px solid #2a2a2a" }}>
                Annuler
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ── Modal : Delete ────────────────────────────────────────────────── */}
      {modal === "delete" && deleting && (
        <Modal title="Confirmer la suppression" onClose={closeModal}>
          <div className="space-y-4">
            <div className="rounded-xl p-3 flex items-start gap-3"
              style={{ background: "rgba(239,68,68,0.06)", border: "1px solid rgba(239,68,68,0.15)" }}>
              <XCircle size={16} style={{ color: "#ef4444", flexShrink: 0, marginTop: 1 }} />
              <div>
                <p className="text-xs font-semibold" style={{ color: "#f5f5f5" }}>
                  Supprimer le compte <span style={{ color: "#ef4444" }}>"{deleting.username}"</span> ?
                </p>
                <p className="text-xs mt-1" style={{ color: "#666" }}>
                  Cette action est irréversible. L'utilisateur perdra tout accès au système.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button onClick={handleDelete} disabled={submitting}
                className="px-4 py-2 rounded-lg text-xs font-bold"
                style={{ background: "#ef4444", color: "white", opacity: submitting ? 0.7 : 1 }}>
                {submitting ? "Suppression…" : "Supprimer définitivement"}
              </button>
              <button onClick={closeModal}
                className="px-4 py-2 rounded-lg text-xs font-semibold"
                style={{ background: "#1a1a1a", color: "#666", border: "1px solid #2a2a2a" }}>
                Annuler
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
