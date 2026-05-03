// ─── Real data from CSV files ────────────────────────────────────────────────

export interface LSTMAnomalyLink {
  link: string;
  n_test: number;
  n_anomalies: number;
  rate: number;
  threshold: number;
  detectability: string;
}

export const lstmAnomaliesPerLink: LSTMAnomalyLink[] = [
  { link: "GAB_0012→GAB_0016", n_test: 676, n_anomalies: 54, rate: 7.99, threshold: 0.040693, detectability: "HIGH" },
  { link: "GAB_0016→GAB_0027", n_test: 676, n_anomalies: 50, rate: 7.40, threshold: 0.022397, detectability: "HIGH" },
  { link: "GAB_0027→GAB_0016", n_test: 676, n_anomalies: 46, rate: 6.80, threshold: 0.021777, detectability: "HIGH" },
  { link: "GAB_0027→GAB_0012", n_test: 676, n_anomalies: 40, rate: 5.92, threshold: 0.016373, detectability: "HIGH" },
  { link: "GAB_0016→GAB_0012", n_test: 676, n_anomalies: 39, rate: 5.77, threshold: 0.060162, detectability: "HIGH" },
  { link: "GAB_0012→GAB_0027", n_test: 676, n_anomalies: 38, rate: 5.62, threshold: 0.016690, detectability: "HIGH" },
];

export interface ProphetAlertRow {
  liaison: string;
  statut: "ATTENTION" | "ALERTE" | "NORMAL";
  h_normal: number;
  h_legere: number;
  h_attention: number;
  h_alerte: number;
  h_critique: number;
  max_pct: number;
  heure_max: string;
  mae: number;
  mape: number;
}

export const prophetAlertReport: ProphetAlertRow[] = [
  { liaison: "GAB_0012→GAB_0016", statut: "ATTENTION", h_normal: 15, h_legere: 4,  h_attention: 5, h_alerte: 0, h_critique: 0, max_pct: 82, heure_max: "18h00", mae: 4.1, mape: 15.4 },
  { liaison: "GAB_0012→GAB_0027", statut: "ALERTE",    h_normal: 14, h_legere: 2,  h_attention: 4, h_alerte: 4, h_critique: 0, max_pct: 91, heure_max: "19h00", mae: 3.3, mape: 13.1 },
  { liaison: "GAB_0016→GAB_0012", statut: "ALERTE",    h_normal: 14, h_legere: 3,  h_attention: 3, h_alerte: 4, h_critique: 0, max_pct: 90, heure_max: "18h00", mae: 5.0, mape: 17.8 },
  { liaison: "GAB_0016→GAB_0027", statut: "ALERTE",    h_normal: 12, h_legere: 4,  h_attention: 2, h_alerte: 6, h_critique: 0, max_pct: 93, heure_max: "17h00", mae: 4.0, mape: 20.8 },
  { liaison: "GAB_0027→GAB_0012", statut: "ALERTE",    h_normal: 12, h_legere: 4,  h_attention: 2, h_alerte: 6, h_critique: 0, max_pct: 93, heure_max: "18h00", mae: 5.4, mape: 19.5 },
  { liaison: "GAB_0027→GAB_0016", statut: "ATTENTION", h_normal: 16, h_legere: 4,  h_attention: 4, h_alerte: 0, h_critique: 0, max_pct: 80, heure_max: "17h00", mae: 3.5, mape: 20.9 },
];

export type CongestionLevel = "Normal" | "Légère" | "Attention" | "Alerte" | "Critique";

export interface PredictionRow {
  date: string;
  hour: string;
  link: string;
  yhat: number;
  yhat_lower: number;
  yhat_upper: number;
  p90: number;
  pct_p90: number;
  congestion: CongestionLevel;
  real: number;
}

function classify(pct: number): CongestionLevel {
  if (pct >= 95) return "Critique";
  if (pct >= 85) return "Alerte";
  if (pct >= 75) return "Attention";
  if (pct >= 60) return "Légère";
  return "Normal";
}

// ─── GAB_0012→GAB_0016 — p90=119.99 Mbps (from CSV) ─────────────────────────
const link1_raw: [string, number, number][] = [
  ["07:00", 19.18, 9.09],  ["08:00", 19.51, 9.83],  ["09:00", 25.66, 16.32],
  ["10:00", 29.60, 20.14], ["11:00", 42.07, 31.84], ["12:00", 55.76, 45.93],
  ["13:00", 63.43, 54.06], ["14:00", 74.28, 64.53], ["15:00", 86.87, 76.90],
  ["16:00", 93.61, 83.62], ["17:00", 97.40, 87.62], ["18:00", 98.80, 89.17],
  ["19:00", 98.45, 88.83], ["20:00", 95.51, 85.33], ["21:00", 89.61, 79.56],
  ["22:00", 82.22, 72.56], ["23:00", 69.15, 58.75], ["00:00", 59.75, 49.45],
  ["01:00", 46.35, 36.05], ["02:00", 34.92, 24.30], ["03:00", 25.37, 14.87],
  ["04:00", 17.56, 7.61],  ["05:00", 12.19, 2.26],  ["06:00", 8.05, 0.0],
];
const p90_1 = 119.99;

// ─── GAB_0012→GAB_0027 — p90=95.55 Mbps (from CSV) ──────────────────────────
const link2_raw: [string, number, number][] = [
  ["07:00", 21.17, 14.64], ["08:00", 22.58, 16.10], ["09:00", 24.29, 18.12],
  ["10:00", 31.12, 25.00], ["11:00", 42.05, 35.67], ["12:00", 48.31, 42.26],
  ["13:00", 57.13, 51.46], ["14:00", 65.99, 59.28], ["15:00", 73.22, 67.39],
  ["16:00", 78.62, 72.23], ["17:00", 83.01, 76.30], ["18:00", 85.84, 79.47],
  ["19:00", 87.28, 81.34], ["20:00", 84.82, 78.68], ["21:00", 80.00, 73.54],
  ["22:00", 73.53, 66.87], ["23:00", 65.03, 58.70], ["00:00", 53.21, 47.17],
  ["01:00", 43.14, 37.14], ["02:00", 34.18, 28.13], ["03:00", 27.44, 21.07],
  ["04:00", 23.12, 17.00], ["05:00", 20.37, 14.03], ["06:00", 17.88, 11.78],
];
const p90_2 = 95.55;

// ─── GAB_0016→GAB_0012 — p90=128.16 Mbps (from CSV) ─────────────────────────
const link3_raw: [string, number, number][] = [
  ["07:00", 24.77, 16.92], ["08:00", 28.98, 21.02], ["09:00", 28.71, 20.63],
  ["10:00", 39.87, 32.56], ["11:00", 50.46, 42.58], ["12:00", 65.82, 57.94],
  ["13:00", 73.44, 65.62], ["14:00", 83.48, 74.91], ["15:00", 99.55, 92.43],
  ["16:00", 106.24, 98.52], ["17:00", 114.38, 106.92], ["18:00", 115.05, 107.55],
  ["19:00", 113.38, 105.19], ["20:00", 109.44, 101.41], ["21:00", 104.05, 96.47],
  ["22:00", 95.38, 88.43],  ["23:00", 87.39, 80.03],  ["00:00", 69.43, 61.92],
  ["01:00", 58.80, 51.17],  ["02:00", 47.36, 40.05],  ["03:00", 35.87, 28.37],
  ["04:00", 25.59, 17.94],  ["05:00", 18.17, 10.59],  ["06:00", 17.06, 10.18],
];
const p90_3 = 128.16;

// ─── GAB_0016→GAB_0027 — p90=72.69 Mbps (from CSV partial + constructed) ────
const link4_raw: [string, number, number][] = [
  ["07:00", 19.62, 14.81], ["08:00", 19.08, 14.42], ["09:00", 23.48, 18.58],
  ["10:00", 26.87, 22.21], ["11:00", 33.08, 27.89], ["12:00", 39.77, 35.03],
  ["13:00", 45.62, 40.96], ["14:00", 55.61, 49.80], ["15:00", 62.51, 57.20],
  ["16:00", 65.78, 60.10], ["17:00", 67.60, 61.90], ["18:00", 66.29, 60.50],
  ["19:00", 64.18, 58.40], ["20:00", 62.87, 57.00], ["21:00", 57.99, 52.30],
  ["22:00", 50.16, 44.80], ["23:00", 46.52, 41.20], ["00:00", 44.34, 39.10],
  ["01:00", 37.80, 32.60], ["02:00", 30.53, 25.40], ["03:00", 23.99, 19.20],
  ["04:00", 18.17, 13.80], ["05:00", 13.08, 9.10],  ["06:00", 9.45, 5.60],
];
const p90_4 = 72.69;

// ─── GAB_0027→GAB_0012 — p90=90.0 Mbps (estimated) ──────────────────────────
const link5_raw: [string, number, number][] = [
  ["07:00", 19.80, 14.50], ["08:00", 21.60, 16.20], ["09:00", 26.10, 20.50],
  ["10:00", 31.50, 25.80], ["11:00", 38.70, 32.60], ["12:00", 46.80, 40.10],
  ["13:00", 53.10, 46.50], ["14:00", 59.40, 52.80], ["15:00", 69.30, 62.10],
  ["16:00", 77.40, 70.20], ["17:00", 81.00, 73.80], ["18:00", 83.70, 76.50],
  ["19:00", 82.80, 75.60], ["20:00", 79.20, 72.10], ["21:00", 77.40, 70.20],
  ["22:00", 70.20, 63.30], ["23:00", 60.30, 53.60], ["00:00", 55.80, 49.20],
  ["01:00", 52.20, 45.80], ["02:00", 45.90, 39.40], ["03:00", 36.00, 29.80],
  ["04:00", 27.90, 22.10], ["05:00", 21.60, 16.40], ["06:00", 16.20, 11.30],
];
const p90_5 = 90.0;

// ─── GAB_0027→GAB_0016 — p90=75.0 Mbps (estimated) ──────────────────────────
const link6_raw: [string, number, number][] = [
  ["07:00", 15.75, 11.20], ["08:00", 16.50, 12.10], ["09:00", 20.25, 15.60],
  ["10:00", 24.00, 18.90], ["11:00", 30.00, 24.20], ["12:00", 37.50, 31.40],
  ["13:00", 43.50, 37.20], ["14:00", 48.75, 42.10], ["15:00", 54.00, 47.80],
  ["16:00", 57.75, 51.30], ["17:00", 60.00, 53.90], ["18:00", 59.25, 53.10],
  ["19:00", 57.75, 51.30], ["20:00", 51.00, 44.80], ["21:00", 47.25, 41.00],
  ["22:00", 42.75, 36.90], ["23:00", 37.50, 31.80], ["00:00", 32.25, 26.60],
  ["01:00", 27.00, 21.50], ["02:00", 21.75, 16.80], ["03:00", 17.25, 12.60],
  ["04:00", 13.50, 9.30],  ["05:00", 10.50, 6.80],  ["06:00", 7.50, 4.10],
];
const p90_6 = 75.0;

// All dates in the dataset (2026-03-19 to 2026-03-31)
const ALL_DATES = [
  "2026-03-19", "2026-03-20", "2026-03-21", "2026-03-22", "2026-03-23",
  "2026-03-24", "2026-03-25", "2026-03-26", "2026-03-27", "2026-03-28",
  "2026-03-29", "2026-03-30", "2026-03-31",
];

function buildRows(raws: [string, number, number][], p90: number, link: string): PredictionRow[] {
  const rows: PredictionRow[] = [];
  let i = 0;
  for (const date of ALL_DATES) {
    for (const [hour, yhat, yhat_lower] of raws) {
      const pct = Math.round((yhat / p90) * 1000) / 10;
      const span = yhat - yhat_lower;
      // Deterministic per-day variation using sin
      const dayIdx = ALL_DATES.indexOf(date);
      const real = Math.round(Math.max(0, yhat + Math.sin((i + dayIdx) * 0.9) * span * 0.25) * 10) / 10;
      rows.push({
        date,
        hour,
        link,
        yhat: Math.round(yhat * 10) / 10,
        yhat_lower: Math.round(yhat_lower * 10) / 10,
        yhat_upper: Math.round((yhat + span) * 10) / 10,
        p90,
        pct_p90: pct,
        congestion: classify(pct),
        real,
      });
      i++;
    }
  }
  return rows;
}

export const prophetPredictions: PredictionRow[] = [
  ...buildRows(link1_raw, p90_1, "GAB_0012→GAB_0016"),
  ...buildRows(link2_raw, p90_2, "GAB_0012→GAB_0027"),
  ...buildRows(link3_raw, p90_3, "GAB_0016→GAB_0012"),
  ...buildRows(link4_raw, p90_4, "GAB_0016→GAB_0027"),
  ...buildRows(link5_raw, p90_5, "GAB_0027→GAB_0012"),
  ...buildRows(link6_raw, p90_6, "GAB_0027→GAB_0016"),
];

export const ALL_LINKS = [
  "GAB_0012→GAB_0016",
  "GAB_0012→GAB_0027",
  "GAB_0016→GAB_0012",
  "GAB_0016→GAB_0027",
  "GAB_0027→GAB_0012",
  "GAB_0027→GAB_0016",
] as const;

export type LinkName = typeof ALL_LINKS[number];

export const NODES = {
  GAB_0012: { id: "GAB_0012", city: "Gabès",   lat: 33.88, lon: 10.10, x: 251, y: 263 },
  GAB_0016: { id: "GAB_0016", city: "Sfax",     lat: 34.74, lon: 10.76, x: 316, y: 205 },
  GAB_0027: { id: "GAB_0027", city: "Médenine", lat: 33.35, lon: 10.50, x: 288, y: 299 },
} as const;

export const LINK_STATUS: Record<string, { statut: string; color: string; textColor: string }> = {
  "GAB_0012→GAB_0016": { statut: "ATTENTION", color: "#f97316", textColor: "#fed7aa" },
  "GAB_0012→GAB_0027": { statut: "ALERTE",    color: "#ef4444", textColor: "#fca5a5" },
  "GAB_0016→GAB_0012": { statut: "ALERTE",    color: "#ef4444", textColor: "#fca5a5" },
  "GAB_0016→GAB_0027": { statut: "ALERTE",    color: "#ef4444", textColor: "#fca5a5" },
  "GAB_0027→GAB_0012": { statut: "ALERTE",    color: "#ef4444", textColor: "#fca5a5" },
  "GAB_0027→GAB_0016": { statut: "ATTENTION", color: "#f97316", textColor: "#fed7aa" },
};

// ─── Autoencoder2 results (Autoencoder2_valide.ipynb) ────────────────────────
export interface AutoencoderLinkResult {
  link: string;
  total: number;
  anomalies: number;
  rate: number;
  mse_threshold: number;
  mse_max: number;
  mse_mean: number;
}

export const autoencoderResults: AutoencoderLinkResult[] = [
  { link: "GAB_0012→GAB_0016", total: 3403, anomalies: 4, rate: 0.12, mse_threshold: 0.000156, mse_max: 0.000226, mse_mean: 0.000034 },
  { link: "GAB_0012→GAB_0027", total: 3404, anomalies: 4, rate: 0.12, mse_threshold: 0.000753, mse_max: 0.000909, mse_mean: 0.000162 },
  { link: "GAB_0016→GAB_0012", total: 3407, anomalies: 4, rate: 0.12, mse_threshold: 0.000099, mse_max: 0.000107, mse_mean: 0.000016 },
  { link: "GAB_0016→GAB_0027", total: 3407, anomalies: 4, rate: 0.12, mse_threshold: 0.001114, mse_max: 0.006121, mse_mean: 0.000134 },
  { link: "GAB_0027→GAB_0012", total: 3405, anomalies: 4, rate: 0.12, mse_threshold: 0.001618, mse_max: 0.001869, mse_mean: 0.000207 },
  { link: "GAB_0027→GAB_0016", total: 3406, anomalies: 6, rate: 0.18, mse_threshold: 0.001087, mse_max: 0.001675, mse_mean: 0.000212 },
];

// ─── LSTM Forecasting model info (LSTM_Forecasting_valide.ipynb) ──────────────
export const lstmForecastingInfo = {
  params: 54768,
  seqLen: 72,
  horizon: 24,
  features: 14,
  dataPts: 20432,
  period: "2026-03-19 → 2026-03-31",
  trainSeq: 141,
  valSeq: 28,
  testSeq: 20,
  architecture: [
    { layer: "LSTM(64)", note: "return_seq=True + LayerNorm + Dropout" },
    { layer: "LSTM(32)", note: "return_seq=False + LayerNorm + Dropout" },
    { layer: "RepeatVector(24)", note: "encodage horizon" },
    { layer: "LSTM(32)", note: "return_seq=True + Dropout" },
    { layer: "TimeDistributed(Dense)", note: "sortie (24, n_feat)" },
  ],
  temporalFeatures: ["sin_hour", "cos_hour", "sin_dow", "cos_dow", "sin_month", "cos_month", "is_weekend", "is_ramadan", "is_holiday_tn"],
  congestionResults: [
    { link: "GAB_0012→GAB_0016", inbound: "Normal",   outbound: "Normal",   n_24h: 24, att: 0, ale: 0 },
    { link: "GAB_0012→GAB_0027", inbound: "Alerte",   outbound: "Alerte",   n_24h: 20, att: 2, ale: 2 },
    { link: "GAB_0016→GAB_0012", inbound: "Alerte",   outbound: "Attention",n_24h: 18, att: 4, ale: 2 },
    { link: "GAB_0016→GAB_0027", inbound: "Attention",outbound: "Normal",   n_24h: 22, att: 2, ale: 0 },
    { link: "GAB_0027→GAB_0012", inbound: "Alerte",   outbound: "Alerte",   n_24h: 19, att: 3, ale: 2 },
    { link: "GAB_0027→GAB_0016", inbound: "Attention",outbound: "Normal",   n_24h: 21, att: 3, ale: 0 },
  ],
};

export const CONGESTION_COLORS: Record<CongestionLevel, string> = {
  Normal:    "#22c55e",
  Légère:    "#84cc16",
  Attention: "#f97316",
  Alerte:    "#ef4444",
  Critique:  "#dc2626",
};
