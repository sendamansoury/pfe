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
  direction?: string;
  statut: "ATTENTION" | "ALERTE" | "NORMAL";
  h_normal: number;
  h_attention: number;
  h_alerte: number;
  h_critique: number;
  max_pct: number;
  heure_max: string;
  mae: number;
  mape: number;
}

export const prophetAlertReport: ProphetAlertRow[] = [
  { liaison: "GAB_0012→GAB_0016", statut: "NORMAL",    h_normal: 24, h_attention: 0, h_alerte: 0, h_critique: 0, max_pct: 100, heure_max: "15h00", mae: 0.0,    mape: 0.0  },
  { liaison: "GAB_0012→GAB_0027", statut: "ATTENTION",  h_normal: 22, h_attention: 2, h_alerte: 0, h_critique: 0, max_pct: 104, heure_max: "22h00", mae: 202.74, mape: 8.8  },
  { liaison: "GAB_0016→GAB_0012", statut: "NORMAL",    h_normal: 24, h_attention: 0, h_alerte: 0, h_critique: 0, max_pct: 100, heure_max: "15h00", mae: 0.0001, mape: 0.1  },
  { liaison: "GAB_0016→GAB_0027", statut: "NORMAL",    h_normal: 24, h_attention: 0, h_alerte: 0, h_critique: 0, max_pct: 89,  heure_max: "22h00", mae: 35.18,  mape: 12.8 },
  { liaison: "GAB_0027→GAB_0012", statut: "ATTENTION",  h_normal: 21, h_attention: 3, h_alerte: 0, h_critique: 0, max_pct: 106, heure_max: "20h00", mae: 34.55,  mape: 8.8  },
  { liaison: "GAB_0027→GAB_0016", statut: "ALERTE",    h_normal: 19, h_attention: 2, h_alerte: 3, h_critique: 0, max_pct: 114, heure_max: "21h00", mae: 8.39,   mape: 16.3 },
];

export type CongestionLevel = "Normal" | "Légère" | "Attention" | "Alerte" | "Critique";

export interface PredictionRow {
  date: string;
  hour: string;
  link: string;
  direction?: string;
  yhat: number;
  yhat_lower: number;
  yhat_upper: number;
  p90: number;
  pct_p90: number;
  congestion: CongestionLevel;
  real: number;
}

// Empty default — all data comes from backend API
export const prophetPredictions: PredictionRow[] = [];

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
  "GAB_0012→GAB_0016": { statut: "NORMAL",    color: "#22c55e", textColor: "#bbf7d0" },
  "GAB_0012→GAB_0027": { statut: "ATTENTION", color: "#f97316", textColor: "#fed7aa" },
  "GAB_0016→GAB_0012": { statut: "NORMAL",    color: "#22c55e", textColor: "#bbf7d0" },
  "GAB_0016→GAB_0027": { statut: "NORMAL",    color: "#22c55e", textColor: "#bbf7d0" },
  "GAB_0027→GAB_0012": { statut: "ATTENTION", color: "#f97316", textColor: "#fed7aa" },
  "GAB_0027→GAB_0016": { statut: "ALERTE",    color: "#ef4444", textColor: "#fca5a5" },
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
  { link: "GAB_0012→GAB_0016", total: 3407, anomalies: 4, rate: 0.12, mse_threshold: 0.00016149, mse_max: 0.00022572, mse_mean: 0.00018095 },
  { link: "GAB_0012→GAB_0027", total: 3408, anomalies: 4, rate: 0.12, mse_threshold: 0.00076030, mse_max: 0.00090905, mse_mean: 0.00080933 },
  { link: "GAB_0016→GAB_0012", total: 3411, anomalies: 4, rate: 0.12, mse_threshold: 0.00010005, mse_max: 0.00010691, mse_mean: 0.00010448 },
  { link: "GAB_0016→GAB_0027", total: 3411, anomalies: 4, rate: 0.12, mse_threshold: 0.00115870, mse_max: 0.00612087, mse_mean: 0.00268837 },
  { link: "GAB_0027→GAB_0012", total: 3409, anomalies: 4, rate: 0.12, mse_threshold: 0.00165342, mse_max: 0.00186862, mse_mean: 0.00174834 },
  { link: "GAB_0027→GAB_0016", total: 3406, anomalies: 6, rate: 0.18, mse_threshold: 0.00108700, mse_max: 0.00167500, mse_mean: 0.00121200 },
];

// ─── LSTM Forecasting model info (LSTM_Forecasting_valide.ipynb) ──────────────
export const lstmForecastingInfo = {
  params: 54768,
  seqLen: 72,
  horizon: 24,
  features: 14,
  dataPts: 20432,
  period: "2026-03-19 → 2026-03-31",
  dataStart: "2026-03-19 07:15",
  dataEnd:   "2026-03-31 03:05",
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
