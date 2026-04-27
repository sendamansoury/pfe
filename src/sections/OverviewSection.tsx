import { useMemo, useState } from "react";
import { Activity, Database, Link2, Network, Upload } from "lucide-react";
import { CircleMarker, MapContainer, Polyline, Popup, TileLayer, Tooltip as MapTooltip } from "react-leaflet";
import {
  prophetAlertReport, autoencoderResults,
  lstmForecastingInfo, LINK_STATUS, NODES,
} from "../data/realData";

const ORANGE = "#FF6600";

const totalPts   = autoencoderResults.reduce((s, r) => s + r.total, 0);

const LINK_DEFS = [
  { from: "GAB_0012", to: "GAB_0016", key: "GAB_0012→GAB_0016" },
  { from: "GAB_0012", to: "GAB_0027", key: "GAB_0012→GAB_0027" },
  { from: "GAB_0016", to: "GAB_0012", key: "GAB_0016→GAB_0012" },
  { from: "GAB_0016", to: "GAB_0027", key: "GAB_0016→GAB_0027" },
  { from: "GAB_0027", to: "GAB_0012", key: "GAB_0027→GAB_0012" },
  { from: "GAB_0027", to: "GAB_0016", key: "GAB_0027→GAB_0016" },
] as const;

function parseCsvPreview(content: string) {
  const lines = content.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length === 0) return { rowCount: 0, columnCount: 0, headers: [] as string[] };
  const headers = lines[0].split(",").map((h) => h.trim()).filter(Boolean);
  return {
    rowCount: Math.max(0, lines.length - 1),
    columnCount: headers.length,
    headers: headers.slice(0, 5),
  };
}

export default function OverviewSection() {
  const [dataUrl, setDataUrl] = useState("");
  const [loadingUrl, setLoadingUrl] = useState(false);
  const [loadedSource, setLoadedSource] = useState<string>("Data interne (realData.ts)");
  const [preview, setPreview] = useState<{ rowCount: number; columnCount: number; headers: string[] } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [periodStartRaw, periodEndRaw] = lstmForecastingInfo.period.split("→").map((v) => v.trim());
  const datasetStart = `${periodStartRaw} 00:00`;
  const datasetEnd = `${periodEndRaw} 23:55`;

  const interfacesRows = useMemo(() => {
    return prophetAlertReport.map((item) => {
      const [from, to] = item.liaison.split("→");
      const idx = prophetAlertReport.findIndex((row) => row.liaison === item.liaison);
      const trafficMbps = Number((item.max_pct * 1.25 + idx * 2.1).toFixed(1));
      const latencyMs = Number((11 + idx * 2.7 + (item.statut === "ALERTE" ? 5 : 2)).toFixed(1));
      const packetLossPct = Number((0.12 + idx * 0.09 + (item.statut === "ALERTE" ? 0.35 : 0.15)).toFixed(2));
      const availabilityPct = Number((100 - packetLossPct).toFixed(2));
      const active = packetLossPct <= 10;

      return {
        interface: item.liaison,
        from,
        to,
        trafficMbps,
        latencyMs,
        packetLossPct,
        availabilityPct,
        dataStart: datasetStart,
        dataEnd: datasetEnd,
        active,
      };
    });
  }, [datasetEnd, datasetStart]);

  const handleLoadUrl = async () => {
    if (!dataUrl.trim()) return;
    setLoadingUrl(true);
    setLoadError(null);
    try {
      const response = await fetch(dataUrl.trim());
      if (!response.ok) throw new Error("URL inaccessible");
      const text = await response.text();
      const p = parseCsvPreview(text);
      setPreview(p);
      setLoadedSource(`URL: ${dataUrl.trim()}`);
    } catch {
      setLoadError("Impossible de charger cette URL. Vérifiez le lien et le CORS.");
    } finally {
      setLoadingUrl(false);
    }
  };

  const handleFileChange: React.ChangeEventHandler<HTMLInputElement> = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setLoadError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : "";
      const p = parseCsvPreview(content);
      setPreview(p);
      setLoadedSource(`Fichier local: ${file.name}`);
    };
    reader.onerror = () => setLoadError("Lecture du fichier impossible.");
    reader.readAsText(file);
  };

  return (
    <div className="space-y-4">

      {/* Banner */}
      <div className="rounded-2xl px-5 py-3 flex items-center gap-4"
        style={{ background: "linear-gradient(135deg,rgba(255,102,0,0.10),rgba(255,140,0,0.04))", border: "1px solid rgba(255,102,0,0.2)" }}>
        <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ background: "linear-gradient(135deg,#FF6600,#FF8C00)", boxShadow: "0 4px 12px rgba(255,102,0,0.35)" }}>
          <span className="text-white font-black text-xs">OT</span>
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-sm" style={{ color: "#FF8C00" }}>Orange Tunisie — Network Operations Center</p>
          <p className="text-xs mt-0.5" style={{ color: "#555" }}>
            Réseau Backhaul/Backbone · 3 nœuds · 6 liaisons GAB · Période {lstmForecastingInfo.period}
          </p>
        </div>
        <div className="hidden md:flex items-center gap-2 flex-shrink-0">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-xs font-semibold text-emerald-400">Surveillance active</span>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-4">
        <div className="xl:col-span-3 rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #1f1f1f" }}>
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-semibold" style={{ color: "#f5f5f5" }}>Acceul — Topologie Tunisie</p>
            <span className="text-xs px-2 py-1 rounded-full" style={{ background: "#1a1a1a", color: "#555", border: "1px solid #2a2a2a" }}>
              Interfaces routeurs
            </span>
          </div>
          <div className="rounded-xl overflow-hidden" style={{ border: "1px solid #2a2a2a", height: "520px" }}>
            <MapContainer
              center={[34.1, 10.35]}
              zoom={7}
              minZoom={6}
              maxZoom={11}
              style={{ height: "100%", width: "100%" }}
              maxBounds={[[30.8, 7.5], [37.8, 12.8]]}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />

              {LINK_DEFS.map(({ from, to, key }) => {
                const status = LINK_STATUS[key];
                const row = interfacesRows.find((item) => item.interface === key);
                return (
                  <Polyline
                    key={key}
                    positions={[
                      [NODES[from].lat, NODES[from].lon],
                      [NODES[to].lat, NODES[to].lon],
                    ]}
                    pathOptions={{
                      color: status.color,
                      weight: 3,
                      opacity: 0.85,
                      dashArray: status.statut === "ALERTE" ? undefined : "7 5",
                    }}
                  >
                    <MapTooltip sticky>
                      <span style={{ fontSize: "11px", fontWeight: 700 }}>{key} — {status.statut}</span>
                    </MapTooltip>
                    {row && (
                      <Popup>
                        <div style={{ minWidth: "220px", fontSize: "12px", lineHeight: 1.4 }}>
                          <p style={{ fontWeight: 700, marginBottom: "6px" }}>{row.interface}</p>
                          <p><b>Routeurs:</b> {row.from} {"->"} {row.to}</p>
                          <p><b>Trafic:</b> {row.trafficMbps} Mbps</p>
                          <p><b>Latence:</b> {row.latencyMs} ms</p>
                          <p><b>Packet loss:</b> {row.packetLossPct}%</p>
                          <p><b>Disponibilite:</b> {row.availabilityPct}%</p>
                          <p><b>Statut:</b> {row.active ? "Active" : "Non active"}</p>
                          <p><b>Debut data:</b> {row.dataStart}</p>
                          <p><b>Fin data:</b> {row.dataEnd}</p>
                        </div>
                      </Popup>
                    )}
                  </Polyline>
                );
              })}

              {LINK_DEFS.map(({ from, to, key }) => {
                const row = interfacesRows.find((item) => item.interface === key);
                if (!row) return null;
                const midLat = (NODES[from].lat + NODES[to].lat) / 2;
                const midLon = (NODES[from].lon + NODES[to].lon) / 2;
                return (
                  <CircleMarker
                    key={`mid-${key}`}
                    center={[midLat, midLon]}
                    radius={6}
                    pathOptions={{
                      color: row.active ? "#22c55e" : "#ef4444",
                      fillColor: row.active ? "#22c55e" : "#ef4444",
                      fillOpacity: 0.9,
                      weight: 1.5,
                    }}
                  >
                    <MapTooltip direction="top" permanent>
                      <span style={{ fontSize: "10px", fontWeight: 700 }}>{row.interface}</span>
                    </MapTooltip>
                  </CircleMarker>
                );
              })}

              {Object.values(NODES).map((node) => (
                <CircleMarker
                  key={node.id}
                  center={[node.lat, node.lon]}
                  radius={10}
                  pathOptions={{ color: ORANGE, fillColor: "#111", fillOpacity: 0.9, weight: 3 }}
                >
                  <MapTooltip direction="top" offset={[0, -8]}>
                    <span style={{ fontSize: "11px", fontWeight: 700 }}>
                      {node.id} ({node.city})
                    </span>
                  </MapTooltip>
                </CircleMarker>
              ))}
            </MapContainer>
          </div>
        </div>

        <div className="xl:col-span-2 rounded-2xl p-4 space-y-3" style={{ background: "#141414", border: "1px solid #1f1f1f" }}>
          <div className="flex items-center gap-2">
            <Database size={14} style={{ color: ORANGE }} />
            <p className="text-sm font-semibold" style={{ color: "#f5f5f5" }}>Source de données</p>
          </div>

          <div className="rounded-xl p-3" style={{ background: "#111", border: "1px solid #202020" }}>
            <div className="flex items-center gap-2 mb-2">
              <Link2 size={13} style={{ color: "#6366f1" }} />
              <p className="text-xs font-semibold" style={{ color: "#888" }}>Partie 1 — Charger depuis URL</p>
            </div>
            <div className="flex gap-2">
              <input
                value={dataUrl}
                onChange={(e) => setDataUrl(e.target.value)}
                placeholder="https://.../data.csv"
                className="flex-1 px-3 py-2 rounded-lg text-xs"
                style={{ background: "#0d0d0d", color: "#ddd", border: "1px solid #2a2a2a" }}
              />
              <button
                type="button"
                onClick={handleLoadUrl}
                disabled={loadingUrl}
                className="px-3 py-2 rounded-lg text-xs font-semibold"
                style={{ background: "#FF6600", color: "white", opacity: loadingUrl ? 0.7 : 1 }}
              >
                {loadingUrl ? "Chargement..." : "Importer"}
              </button>
            </div>
          </div>

          <div className="rounded-xl p-3" style={{ background: "#111", border: "1px solid #202020" }}>
            <div className="flex items-center gap-2 mb-2">
              <Upload size={13} style={{ color: "#06b6d4" }} />
              <p className="text-xs font-semibold" style={{ color: "#888" }}>Partie 2 — Ouvrir depuis bureau</p>
            </div>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={handleFileChange}
              className="w-full text-xs"
              style={{ color: "#666" }}
            />
          </div>

          <div className="rounded-xl p-3" style={{ background: "#111", border: "1px solid #202020" }}>
            <p className="text-xs" style={{ color: "#555" }}>Source active</p>
            <p className="text-xs font-semibold mt-1 truncate" style={{ color: ORANGE }}>{loadedSource}</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <div className="rounded-lg p-2" style={{ background: "#0d0d0d" }}>
                <p className="text-xs" style={{ color: "#444" }}>Debut data</p>
                <p className="text-xs font-semibold" style={{ color: "#ddd" }}>{datasetStart}</p>
              </div>
              <div className="rounded-lg p-2" style={{ background: "#0d0d0d" }}>
                <p className="text-xs" style={{ color: "#444" }}>Fin data</p>
                <p className="text-xs font-semibold" style={{ color: "#ddd" }}>{datasetEnd}</p>
              </div>
            </div>
            {preview && (
              <div className="mt-2 grid grid-cols-3 gap-2">
                <div className="rounded-lg p-2" style={{ background: "#0d0d0d" }}>
                  <p className="text-xs" style={{ color: "#444" }}>Lignes</p>
                  <p className="text-xs font-bold" style={{ color: "#ddd" }}>{preview.rowCount}</p>
                </div>
                <div className="rounded-lg p-2" style={{ background: "#0d0d0d" }}>
                  <p className="text-xs" style={{ color: "#444" }}>Colonnes</p>
                  <p className="text-xs font-bold" style={{ color: "#ddd" }}>{preview.columnCount}</p>
                </div>
                <div className="rounded-lg p-2" style={{ background: "#0d0d0d" }}>
                  <p className="text-xs" style={{ color: "#444" }}>En-têtes</p>
                  <p className="text-xs font-bold truncate" style={{ color: "#ddd" }}>{preview.headers.join(" | ") || "-"}</p>
                </div>
              </div>
            )}
            {loadError && <p className="text-xs mt-2" style={{ color: "#ef4444" }}>{loadError}</p>}
          </div>
        </div>
      </div>

      <div className="rounded-2xl p-4" style={{ background: "#141414", border: "1px solid #1f1f1f" }}>
        <p className="text-xs font-semibold mb-3" style={{ color: "#888" }}>Interfaces des routeurs — Acceul</p>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr style={{ borderBottom: "1px solid #1f1f1f" }}>
                {["Interface", "Routeur A", "Routeur B", "Trafic", "Latence", "Packet Loss", "Actif"].map((h) => (
                  <th key={h} className="text-left pb-2 pr-4 text-xs font-semibold uppercase tracking-wide" style={{ color: "#444" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {interfacesRows.map((row) => (
                <tr key={row.interface} style={{ borderBottom: "1px solid #111" }}>
                  <td className="py-2 pr-4"><span className="text-xs font-mono font-bold" style={{ color: "#ccc" }}>{row.interface}</span></td>
                  <td className="py-2 pr-4"><span className="text-xs" style={{ color: "#666" }}>{row.from}</span></td>
                  <td className="py-2 pr-4"><span className="text-xs" style={{ color: "#666" }}>{row.to}</span></td>
                  <td className="py-2 pr-4"><span className="text-xs font-mono" style={{ color: "#06b6d4" }}>{row.trafficMbps} Mbps</span></td>
                  <td className="py-2 pr-4"><span className="text-xs font-mono" style={{ color: "#a78bfa" }}>{row.latencyMs} ms</span></td>
                  <td className="py-2 pr-4"><span className="text-xs font-mono" style={{ color: "#f59e0b" }}>{row.packetLossPct}%</span></td>
                  <td className="py-2">
                    <span className="text-xs font-bold px-2 py-0.5 rounded" style={{ background: row.active ? "#22c55e22" : "#ef444422", color: row.active ? "#22c55e" : "#ef4444" }}>
                      {row.active ? "Active" : "Non active"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-3 gap-3">
        {[
          { label: "Nœuds réseau",       value: "3",                    sub: "GAB_0012 · 0016 · 0027", icon: Network,      color: ORANGE },
          { label: "Liaisons actives",    value: "6",                    sub: "Bidirectionnelles",       icon: Activity,     color: "#6366f1" },
          { label: "Points collectés",    value: totalPts.toLocaleString(), sub: "Mesures 5min (12 jours)", icon: Database,  color: "#06b6d4" },
        ].map(({ label, value, sub, icon: Icon, color }) => (
          <div key={label} className="rounded-xl p-3" style={{ background: "#141414", border: "1px solid #1f1f1f" }}>
            <div className="flex items-center gap-2 mb-2">
              <Icon size={13} style={{ color }} />
              <p className="text-xs" style={{ color: "#444" }}>{label}</p>
            </div>
            <p className="font-bold text-xl leading-none" style={{ color }}>{value}</p>
            <p className="text-xs mt-1 truncate" style={{ color: "#333" }}>{sub}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
