// ─── Network Overview Stats ────────────────────────────────────────────────
export const networkStats = {
  totalInterfaces: 120,
  anomaliesDetected: 5,
  totalTraffic: "3.42 TB",
  availability: 98.2,
  activeAlerts: 3,
  monitoredDevices: 28,
};

// ─── Traffic Data (24 hours) ───────────────────────────────────────────────
export const trafficData24h = [
  { time: "00:00", inbound: 120, outbound: 95 },
  { time: "01:00", inbound: 98, outbound: 78 },
  { time: "02:00", inbound: 85, outbound: 62 },
  { time: "03:00", inbound: 72, outbound: 55 },
  { time: "04:00", inbound: 68, outbound: 50 },
  { time: "05:00", inbound: 80, outbound: 60 },
  { time: "06:00", inbound: 145, outbound: 110 },
  { time: "07:00", inbound: 210, outbound: 185 },
  { time: "08:00", inbound: 320, outbound: 275 },
  { time: "09:00", inbound: 380, outbound: 310 },
  { time: "10:00", inbound: 420, outbound: 340 },
  { time: "10:30", inbound: 850, outbound: 120, anomaly: true },
  { time: "11:00", inbound: 440, outbound: 355 },
  { time: "12:00", inbound: 395, outbound: 320 },
  { time: "13:00", inbound: 410, outbound: 330 },
  { time: "14:00", inbound: 460, outbound: 375 },
  { time: "15:00", inbound: 490, outbound: 400 },
  { time: "16:00", inbound: 520, outbound: 430 },
  { time: "16:45", inbound: 780, outbound: 85, anomaly: true },
  { time: "17:00", inbound: 480, outbound: 395 },
  { time: "18:00", inbound: 350, outbound: 280 },
  { time: "19:00", inbound: 290, outbound: 230 },
  { time: "20:00", inbound: 250, outbound: 200 },
  { time: "21:00", inbound: 210, outbound: 165 },
  { time: "22:00", inbound: 178, outbound: 140 },
  { time: "23:00", inbound: 145, outbound: 115 },
];

export const trafficData7d = [
  { time: "Lun", inbound: 2800, outbound: 2200 },
  { time: "Mar", inbound: 3200, outbound: 2600 },
  { time: "Mer", inbound: 3800, outbound: 3100 },
  { time: "Jeu", inbound: 3420, outbound: 2800 },
  { time: "Ven", inbound: 4100, outbound: 3400 },
  { time: "Sam", inbound: 2100, outbound: 1700 },
  { time: "Dim", inbound: 1850, outbound: 1500 },
];

// ─── Anomalies List ────────────────────────────────────────────────────────
export type AnomalyType = "Traffic Spike" | "Port Scan" | "DDoS" | "Latence élevée" | "Packet Loss";
export type AnomalySeverity = "critical" | "high" | "medium" | "low";

export interface Anomaly {
  id: string;
  timestamp: string;
  interface: string;
  device: string;
  score: number;
  type: AnomalyType;
  severity: AnomalySeverity;
  model: string;
  status: "active" | "resolved" | "investigating";
  description: string;
}

export const anomalies: Anomaly[] = [
  {
    id: "ANO-001",
    timestamp: "2025-06-14 10:30:22",
    interface: "Gi0/1",
    device: "Router-Core-01",
    score: 0.97,
    type: "Traffic Spike",
    severity: "critical",
    model: "LSTM Autoencoder",
    status: "active",
    description: "Pic de trafic entrant anormal détecté — 850 Mbps vs moyenne de 420 Mbps",
  },
  {
    id: "ANO-002",
    timestamp: "2025-06-14 16:45:08",
    interface: "Gi0/2",
    device: "Router-Edge-02",
    score: 0.91,
    type: "DDoS",
    severity: "critical",
    model: "Isolation Forest",
    status: "investigating",
    description: "Trafic entrant massif suspect — potentielle attaque DDoS volumétrique",
  },
  {
    id: "ANO-003",
    timestamp: "2025-06-14 08:12:45",
    interface: "Fa0/3",
    device: "Switch-Dist-03",
    score: 0.78,
    type: "Port Scan",
    severity: "high",
    model: "Isolation Forest",
    status: "resolved",
    description: "Balayage de ports détecté depuis une IP externe non autorisée",
  },
  {
    id: "ANO-004",
    timestamp: "2025-06-13 22:05:33",
    interface: "Gi1/0",
    device: "Firewall-01",
    score: 0.65,
    type: "Latence élevée",
    severity: "medium",
    model: "LSTM Autoencoder",
    status: "resolved",
    description: "Latence réseau anormalement élevée — 340ms vs seuil de 50ms",
  },
  {
    id: "ANO-005",
    timestamp: "2025-06-13 14:30:11",
    interface: "Gi0/4",
    device: "Switch-Access-07",
    score: 0.58,
    type: "Packet Loss",
    severity: "medium",
    model: "Isolation Forest",
    status: "resolved",
    description: "Taux de perte de paquets élevé — 8.4% vs seuil de 1%",
  },
  {
    id: "ANO-006",
    timestamp: "2025-06-13 09:18:55",
    interface: "Te0/1",
    device: "Router-Core-01",
    score: 0.42,
    type: "Traffic Spike",
    severity: "low",
    model: "LSTM Autoencoder",
    status: "resolved",
    description: "Légère augmentation de trafic durant les heures de pointe",
  },
];

// ─── ML Models Performance ────────────────────────────────────────────────
export const mlModels = [
  {
    name: "Isolation Forest",
    accuracy: 0.95,
    precision: 0.93,
    recall: 0.87,
    f1Score: 0.90,
    trainedOn: "45,000 échantillons",
    lastUpdate: "2025-06-10",
    status: "active",
    color: "#6366f1",
  },
  {
    name: "LSTM Autoencoder",
    accuracy: 0.77,
    precision: 0.82,
    recall: 0.74,
    f1Score: 0.78,
    trainedOn: "45,000 séquences",
    lastUpdate: "2025-06-10",
    status: "active",
    color: "#06b6d4",
  },
];

// ─── Confusion Matrix Data ────────────────────────────────────────────────
export const confusionMatrixIF = {
  tp: 412, fp: 22, fn: 61, tn: 1505,
};
export const confusionMatrixLSTM = {
  tp: 352, fp: 78, fn: 121, tn: 1449,
};

// ─── Anomaly Score Over Time ───────────────────────────────────────────────
export const anomalyScoreData = [
  { time: "00:00", isolation: 0.12, lstm: 0.09 },
  { time: "02:00", isolation: 0.08, lstm: 0.07 },
  { time: "04:00", isolation: 0.06, lstm: 0.05 },
  { time: "06:00", isolation: 0.14, lstm: 0.11 },
  { time: "08:00", isolation: 0.21, lstm: 0.18 },
  { time: "08:12", isolation: 0.78, lstm: 0.65 },
  { time: "09:00", isolation: 0.22, lstm: 0.20 },
  { time: "10:00", isolation: 0.25, lstm: 0.23 },
  { time: "10:30", isolation: 0.91, lstm: 0.97 },
  { time: "11:00", isolation: 0.28, lstm: 0.25 },
  { time: "12:00", isolation: 0.20, lstm: 0.18 },
  { time: "13:00", isolation: 0.22, lstm: 0.21 },
  { time: "14:00", isolation: 0.24, lstm: 0.22 },
  { time: "15:00", isolation: 0.26, lstm: 0.24 },
  { time: "16:00", isolation: 0.30, lstm: 0.28 },
  { time: "16:45", isolation: 0.97, lstm: 0.91 },
  { time: "17:00", isolation: 0.29, lstm: 0.27 },
  { time: "18:00", isolation: 0.22, lstm: 0.19 },
  { time: "20:00", isolation: 0.16, lstm: 0.13 },
  { time: "22:00", isolation: 0.12, lstm: 0.10 },
  { time: "23:59", isolation: 0.10, lstm: 0.08 },
];

// ─── Devices List ─────────────────────────────────────────────────────────
export type DeviceStatus = "normal" | "anomalie" | "warning" | "offline";

export interface Device {
  id: string;
  name: string;
  type: "Router" | "Switch" | "Firewall" | "Server";
  ip: string;
  interfaces: number;
  status: DeviceStatus;
  uptime: string;
  traffic: string;
  lastSeen: string;
}

export const devices: Device[] = [
  { id: "d1", name: "Router-Core-01", type: "Router", ip: "10.0.0.1", interfaces: 12, status: "anomalie", uptime: "99.8%", traffic: "850 Mbps", lastSeen: "Il y a 2 min" },
  { id: "d2", name: "Router-Edge-02", type: "Router", ip: "10.0.0.2", interfaces: 8, status: "anomalie", uptime: "98.5%", traffic: "780 Mbps", lastSeen: "Il y a 1 min" },
  { id: "d3", name: "Switch-Dist-03", type: "Switch", ip: "10.0.1.1", interfaces: 24, status: "normal", uptime: "100%", traffic: "245 Mbps", lastSeen: "Il y a 30 sec" },
  { id: "d4", name: "Switch-Access-04", type: "Switch", ip: "10.0.1.2", interfaces: 48, status: "normal", uptime: "100%", traffic: "180 Mbps", lastSeen: "Il y a 30 sec" },
  { id: "d5", name: "Firewall-01", type: "Firewall", ip: "10.0.0.254", interfaces: 4, status: "warning", uptime: "99.1%", traffic: "520 Mbps", lastSeen: "Il y a 1 min" },
  { id: "d6", name: "Switch-Access-05", type: "Switch", ip: "10.0.1.3", interfaces: 48, status: "normal", uptime: "100%", traffic: "165 Mbps", lastSeen: "Il y a 30 sec" },
  { id: "d7", name: "Switch-Access-06", type: "Switch", ip: "10.0.1.4", interfaces: 48, status: "normal", uptime: "99.9%", traffic: "192 Mbps", lastSeen: "Il y a 30 sec" },
  { id: "d8", name: "Switch-Access-07", type: "Switch", ip: "10.0.1.5", interfaces: 48, status: "normal", uptime: "99.7%", traffic: "208 Mbps", lastSeen: "Il y a 30 sec" },
  { id: "d9", name: "Server-NMS-01", type: "Server", ip: "10.0.2.1", interfaces: 2, status: "normal", uptime: "100%", traffic: "45 Mbps", lastSeen: "Il y a 10 sec" },
  { id: "d10", name: "Firewall-02", type: "Firewall", ip: "10.0.0.253", interfaces: 4, status: "normal", uptime: "99.9%", traffic: "310 Mbps", lastSeen: "Il y a 1 min" },
];

// ─── Anomaly Type Distribution ─────────────────────────────────────────────
export const anomalyTypeData = [
  { name: "Traffic Spike", value: 38, color: "#f43f5e" },
  { name: "DDoS", value: 22, color: "#f97316" },
  { name: "Port Scan", value: 20, color: "#eab308" },
  { name: "Latence élevée", value: 12, color: "#8b5cf6" },
  { name: "Packet Loss", value: 8, color: "#06b6d4" },
];

// ─── Real-time Alerts ─────────────────────────────────────────────────────
export const realtimeAlerts = [
  { id: 1, time: "10:30:22", message: "Anomalie critique détectée sur Gi0/1 — Router-Core-01", severity: "critical" },
  { id: 2, time: "16:45:08", message: "Possible attaque DDoS sur Gi0/2 — Router-Edge-02", severity: "critical" },
  { id: 3, time: "08:12:45", message: "Port Scan détecté sur Fa0/3 — Switch-Dist-03", severity: "high" },
];

// ─── Historical Anomalies (30 days) ───────────────────────────────────────
export const historicalAnomaliesPerDay = [
  { date: "15 Mai", count: 2 },
  { date: "16 Mai", count: 1 },
  { date: "17 Mai", count: 3 },
  { date: "18 Mai", count: 0 },
  { date: "19 Mai", count: 1 },
  { date: "20 Mai", count: 4 },
  { date: "21 Mai", count: 2 },
  { date: "22 Mai", count: 0 },
  { date: "23 Mai", count: 1 },
  { date: "24 Mai", count: 6 },
  { date: "25 Mai", count: 3 },
  { date: "26 Mai", count: 1 },
  { date: "27 Mai", count: 2 },
  { date: "28 Mai", count: 0 },
  { date: "29 Mai", count: 1 },
  { date: "30 Mai", count: 3 },
  { date: "31 Mai", count: 2 },
  { date: "01 Jun", count: 1 },
  { date: "02 Jun", count: 4 },
  { date: "03 Jun", count: 2 },
  { date: "04 Jun", count: 1 },
  { date: "05 Jun", count: 3 },
  { date: "06 Jun", count: 0 },
  { date: "07 Jun", count: 2 },
  { date: "08 Jun", count: 1 },
  { date: "09 Jun", count: 5 },
  { date: "10 Jun", count: 3 },
  { date: "11 Jun", count: 2 },
  { date: "12 Jun", count: 1 },
  { date: "13 Jun", count: 4 },
  { date: "14 Jun", count: 5 },
];
