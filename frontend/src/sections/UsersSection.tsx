import { useState, useEffect } from "react";
import { UserPlus, Users, Shield, Wrench, Trash2, RefreshCw } from "lucide-react";
import { api } from "../api/client";

const ORANGE = "#FF6600";

interface UserRow {
  id: number;
  username: string;
  email: string;
  role: "admin" | "engineer";
}

export default function UsersSection() {
  const [users, setUsers]       = useState<UserRow[]>([]);
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState<string | null>(null);
  const [success, setSuccess]   = useState<string | null>(null);

  const [form, setForm] = useState({
    username: "",
    email: "",
    password: "",
    role: "engineer" as "admin" | "engineer",
  });
  const [submitting, setSubmitting] = useState(false);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const data = await api.getUsers();
      setUsers(data);
    } catch {
      // endpoint may not exist yet — silently ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchUsers(); }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!form.username.trim() || !form.email.trim() || !form.password.trim()) {
      setError("Tous les champs sont obligatoires.");
      return;
    }
    setSubmitting(true);
    try {
      await api.createUser(form);
      setSuccess(`Compte "${form.username}" créé avec succès.`);
      setForm({ username: "", email: "", password: "", role: "engineer" });
      fetchUsers();
    } catch (err: any) {
      setError(err.message ?? "Erreur lors de la création du compte.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">

      {/* Create form */}
      <div className="rounded-2xl p-5" style={{ background: "#141414", border: "1px solid #1f1f1f" }}>
        <div className="flex items-center gap-2 mb-4">
          <UserPlus size={15} style={{ color: ORANGE }} />
          <p className="text-sm font-semibold" style={{ color: "#f5f5f5" }}>Créer un compte utilisateur</p>
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-3">

          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold" style={{ color: "#555" }}>Nom d'utilisateur</label>
            <input
              value={form.username}
              onChange={e => setForm(f => ({ ...f, username: e.target.value }))}
              placeholder="ex: john.doe"
              className="px-3 py-2 rounded-lg text-xs"
              style={{ background: "#0d0d0d", color: "#ddd", border: "1px solid #2a2a2a" }}
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold" style={{ color: "#555" }}>Email</label>
            <input
              type="email"
              value={form.email}
              onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
              placeholder="ex: john@orange.tn"
              className="px-3 py-2 rounded-lg text-xs"
              style={{ background: "#0d0d0d", color: "#ddd", border: "1px solid #2a2a2a" }}
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold" style={{ color: "#555" }}>Mot de passe</label>
            <input
              type="password"
              value={form.password}
              onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
              placeholder="••••••••"
              className="px-3 py-2 rounded-lg text-xs"
              style={{ background: "#0d0d0d", color: "#ddd", border: "1px solid #2a2a2a" }}
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs font-semibold" style={{ color: "#555" }}>Rôle</label>
            <select
              value={form.role}
              onChange={e => setForm(f => ({ ...f, role: e.target.value as "admin" | "engineer" }))}
              className="px-3 py-2 rounded-lg text-xs"
              style={{ background: "#0d0d0d", color: "#ddd", border: "1px solid #2a2a2a" }}
            >
              <option value="engineer">Ingénieur</option>
              <option value="admin">Administrateur</option>
            </select>
          </div>

          <div className="sm:col-span-2 flex items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg text-xs font-bold"
              style={{ background: ORANGE, color: "white", opacity: submitting ? 0.7 : 1 }}
            >
              {submitting ? "Création..." : "Créer le compte"}
            </button>
            {error   && <p className="text-xs" style={{ color: "#ef4444" }}>{error}</p>}
            {success && <p className="text-xs" style={{ color: "#22c55e" }}>{success}</p>}
          </div>

        </form>
      </div>

      {/* Users list */}
      <div className="rounded-2xl p-5" style={{ background: "#141414", border: "1px solid #1f1f1f" }}>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Users size={15} style={{ color: ORANGE }} />
            <p className="text-sm font-semibold" style={{ color: "#f5f5f5" }}>Comptes existants</p>
          </div>
          <button
            onClick={fetchUsers}
            className="p-1.5 rounded-lg"
            style={{ background: "#1a1a1a", border: "1px solid #2a2a2a", color: "#555" }}
            onMouseEnter={e => (e.currentTarget.style.color = ORANGE)}
            onMouseLeave={e => (e.currentTarget.style.color = "#555")}
          >
            <RefreshCw size={12} className={loading ? "animate-spin" : ""} />
          </button>
        </div>

        {users.length === 0 ? (
          <p className="text-xs" style={{ color: "#444" }}>
            {loading ? "Chargement..." : "Aucun compte trouvé."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ borderBottom: "1px solid #1f1f1f" }}>
                  {["Utilisateur", "Email", "Rôle"].map(h => (
                    <th key={h} className="text-left pb-2 pr-4 text-xs font-semibold uppercase tracking-wide"
                      style={{ color: "#444" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {users.map(u => (
                  <tr key={u.id} style={{ borderBottom: "1px solid #111" }}>
                    <td className="py-2.5 pr-4">
                      <span className="text-xs font-semibold" style={{ color: "#ddd" }}>{u.username}</span>
                    </td>
                    <td className="py-2.5 pr-4">
                      <span className="text-xs" style={{ color: "#666" }}>{u.email}</span>
                    </td>
                    <td className="py-2.5">
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full flex items-center gap-1 w-fit"
                        style={{
                          background: u.role === "admin" ? "rgba(255,102,0,0.1)" : "rgba(34,197,94,0.1)",
                          color: u.role === "admin" ? "#FF8C00" : "#22c55e",
                          border: `1px solid ${u.role === "admin" ? "rgba(255,102,0,0.2)" : "rgba(34,197,94,0.2)"}`,
                        }}>
                        {u.role === "admin"
                          ? <><Shield size={10} /> Administrateur</>
                          : <><Wrench size={10} /> Ingénieur</>}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
}
