import { ShieldOff, ArrowLeft } from "lucide-react";

interface AccessDeniedProps {
  onBack: () => void;
}

export default function AccessDenied({ onBack }: AccessDeniedProps) {
  return (
    <div
      className="flex flex-col items-center justify-center min-h-96 rounded-2xl"
      style={{ background: "#141414", border: "1px solid #1f1f1f" }}
    >
      <div
        className="rounded-full p-5 mb-5"
        style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.15)" }}
      >
        <ShieldOff size={40} style={{ color: "#ef4444" }} />
      </div>

      <h2 className="text-lg font-bold mb-2" style={{ color: "#f5f5f5" }}>
        Accès Refusé
      </h2>
      <p className="text-sm text-center max-w-sm mb-1" style={{ color: "#666" }}>
        Vous n'êtes pas autorisé à accéder à cette page.
      </p>
      <p className="text-xs text-center max-w-sm mb-6" style={{ color: "#444" }}>
        Cette section est réservée aux rôles avec des permissions supérieures.
        Contactez votre administrateur si vous pensez que c'est une erreur.
      </p>

      <button
        onClick={onBack}
        className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold"
        style={{ background: "#1f1f1f", border: "1px solid #2a2a2a", color: "#888" }}
        onMouseEnter={e => {
          e.currentTarget.style.background = "#FF660015";
          e.currentTarget.style.borderColor = "rgba(255,102,0,0.3)";
          e.currentTarget.style.color = "#FF8C00";
        }}
        onMouseLeave={e => {
          e.currentTarget.style.background = "#1f1f1f";
          e.currentTarget.style.borderColor = "#2a2a2a";
          e.currentTarget.style.color = "#888";
        }}
      >
        <ArrowLeft size={13} />
        Retour à l'accueil
      </button>
    </div>
  );
}
