import { useState, type FormEvent } from "react";
import { Eye, EyeOff, Lock, Mail, AlertCircle, CheckCircle } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function LoginPage() {
  const { login } = useAuth();

  const [email,         setEmail]         = useState("");
  const [password,      setPassword]      = useState("");
  const [showPass,      setShowPass]      = useState(false);
  const [loading,       setLoading]       = useState(false);
  const [error,         setError]         = useState<string | null>(null);
  const [forgotMode,    setForgotMode]    = useState(false);
  const [forgotEmail,   setForgotEmail]   = useState("");
  const [forgotMsg,     setForgotMsg]     = useState<string | null>(null);
  const [forgotLoading, setForgotLoading] = useState(false);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(email, password);
    } catch (err: any) {
      setError(err.message ?? "Erreur de connexion");
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e: FormEvent) => {
    e.preventDefault();
    setForgotLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: forgotEmail }),
      });
      const data = await res.json();
      setForgotMsg(data.message ?? "Message envoyé.");
    } catch {
      setForgotMsg("Contactez votre administrateur système NOC.");
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center"
      style={{ background: "linear-gradient(135deg, #0a0a0a 0%, #111 50%, #0f0f0f 100%)", fontFamily: "'Inter', sans-serif" }}
    >
      {/* Background glow */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full opacity-5"
          style={{ background: "radial-gradient(circle, #FF6600, transparent)", filter: "blur(80px)" }} />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 rounded-full opacity-5"
          style={{ background: "radial-gradient(circle, #FF8C00, transparent)", filter: "blur(80px)" }} />
      </div>

      <div className="relative w-full max-w-md mx-4">

        {/* Card */}
        <div className="rounded-2xl overflow-hidden"
          style={{ background: "#141414", border: "1px solid #2a2a2a", boxShadow: "0 25px 60px rgba(0,0,0,0.6)" }}>

          {/* Header */}
          <div className="px-8 pt-8 pb-6 text-center" style={{ borderBottom: "1px solid #1f1f1f" }}>
            <div className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4"
              style={{ background: "linear-gradient(135deg, #FF6600, #FF8C00)", boxShadow: "0 8px 25px rgba(255,102,0,0.4)" }}>
              <svg width="32" height="32" viewBox="0 0 22 22" fill="none">
                <rect x="1" y="1" width="8" height="8" rx="1.5" fill="white" />
                <rect x="13" y="1" width="8" height="8" rx="1.5" fill="white" opacity="0.7" />
                <rect x="1" y="13" width="8" height="8" rx="1.5" fill="white" opacity="0.7" />
                <rect x="13" y="13" width="8" height="8" rx="1.5" fill="white" opacity="0.4" />
              </svg>
            </div>
            <p className="text-lg font-extrabold" style={{ color: "#FF6600" }}>Orange Tunisie NOC</p>
            <p className="text-xs mt-1" style={{ color: "#555" }}>Network Operations Center — Accès sécurisé</p>
          </div>

          <div className="px-8 py-7">
            {!forgotMode ? (
              <>
                <h2 className="text-base font-bold mb-5" style={{ color: "#e5e5e5" }}>Connexion</h2>

                <form onSubmit={handleLogin} className="space-y-4">
                  {/* Email */}
                  <div>
                    <label className="text-xs font-semibold block mb-1.5" style={{ color: "#666" }}>
                      Adresse email
                    </label>
                    <div className="relative">
                      <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "#555" }} />
                      <input
                        type="email"
                        value={email}
                        onChange={e => setEmail(e.target.value)}
                        placeholder="vous@orange.tn"
                        required
                        autoComplete="email"
                        className="w-full pl-9 pr-4 py-2.5 rounded-xl text-sm focus:outline-none transition-all"
                        style={{ background: "#0d0d0d", border: "1px solid #2a2a2a", color: "#e5e5e5" }}
                        onFocus={e => (e.target.style.borderColor = "#FF6600")}
                        onBlur={e => (e.target.style.borderColor = "#2a2a2a")}
                      />
                    </div>
                  </div>

                  {/* Password */}
                  <div>
                    <label className="text-xs font-semibold block mb-1.5" style={{ color: "#666" }}>
                      Mot de passe
                    </label>
                    <div className="relative">
                      <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "#555" }} />
                      <input
                        type={showPass ? "text" : "password"}
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        placeholder="••••••••"
                        required
                        autoComplete="current-password"
                        className="w-full pl-9 pr-10 py-2.5 rounded-xl text-sm focus:outline-none transition-all"
                        style={{ background: "#0d0d0d", border: "1px solid #2a2a2a", color: "#e5e5e5" }}
                        onFocus={e => (e.target.style.borderColor = "#FF6600")}
                        onBlur={e => (e.target.style.borderColor = "#2a2a2a")}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass(v => !v)}
                        className="absolute right-3 top-1/2 -translate-y-1/2"
                        style={{ color: "#555" }}>
                        {showPass ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </div>

                  {/* Error */}
                  {error && (
                    <div className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-xs"
                      style={{ background: "rgba(220,38,38,0.1)", border: "1px solid rgba(220,38,38,0.3)", color: "#fca5a5" }}>
                      <AlertCircle size={13} className="flex-shrink-0" />
                      {error}
                    </div>
                  )}

                  {/* Submit */}
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 rounded-xl text-sm font-bold transition-all mt-1"
                    style={{
                      background: loading ? "#333" : "linear-gradient(135deg, #FF6600, #FF8C00)",
                      color: loading ? "#666" : "white",
                      boxShadow: loading ? "none" : "0 4px 15px rgba(255,102,0,0.35)",
                    }}>
                    {loading ? "Connexion en cours…" : "Se connecter"}
                  </button>
                </form>

                <button
                  onClick={() => { setForgotMode(true); setError(null); }}
                  className="text-xs mt-4 block text-center w-full transition-all"
                  style={{ color: "#555" }}
                  onMouseEnter={e => (e.currentTarget.style.color = "#FF8C00")}
                  onMouseLeave={e => (e.currentTarget.style.color = "#555")}>
                  Mot de passe oublié ?
                </button>
              </>
            ) : (
              <>
                <button onClick={() => { setForgotMode(false); setForgotMsg(null); }}
                  className="text-xs mb-4 flex items-center gap-1"
                  style={{ color: "#555" }}>
                  ← Retour à la connexion
                </button>

                <h2 className="text-base font-bold mb-1" style={{ color: "#e5e5e5" }}>Mot de passe oublié</h2>
                <p className="text-xs mb-5" style={{ color: "#555" }}>
                  Entrez votre email pour recevoir les instructions.
                </p>

                {forgotMsg ? (
                  <div className="flex items-start gap-2 rounded-lg px-3 py-3 text-xs"
                    style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.25)", color: "#86efac" }}>
                    <CheckCircle size={13} className="flex-shrink-0 mt-0.5" />
                    {forgotMsg}
                  </div>
                ) : (
                  <form onSubmit={handleForgot} className="space-y-4">
                    <div className="relative">
                      <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "#555" }} />
                      <input
                        type="email"
                        value={forgotEmail}
                        onChange={e => setForgotEmail(e.target.value)}
                        placeholder="vous@orange.tn"
                        required
                        className="w-full pl-9 pr-4 py-2.5 rounded-xl text-sm focus:outline-none"
                        style={{ background: "#0d0d0d", border: "1px solid #2a2a2a", color: "#e5e5e5" }}
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={forgotLoading}
                      className="w-full py-2.5 rounded-xl text-sm font-bold"
                      style={{ background: "linear-gradient(135deg, #FF6600, #FF8C00)", color: "white" }}>
                      {forgotLoading ? "Envoi…" : "Envoyer les instructions"}
                    </button>
                  </form>
                )}
              </>
            )}
          </div>

          {/* Footer */}
          <div className="px-8 py-4 text-center" style={{ borderTop: "1px solid #1a1a1a" }}>
            <p className="text-xs" style={{ color: "#333" }}>
              Accès réservé au personnel Orange Tunisie NOC
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
