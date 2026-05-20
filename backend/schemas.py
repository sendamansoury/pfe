from typing import Optional, List

from pydantic import BaseModel


# ── Auth schemas ──────────────────────────────────────────────────────────────

class LoginRequest(BaseModel):
    email: str
    password: str


class UserCreate(BaseModel):
    username: str
    email: str
    password: str
    role: str = "engineer"


class UserOut(BaseModel):
    id: int
    username: str
    email: str
    role: str
    is_active: bool = True
    created_at: Optional[str] = None
    model_config = {"from_attributes": True}


class UserUpdate(BaseModel):
    username: Optional[str] = None
    email: Optional[str] = None
    role: Optional[str] = None
    is_active: Optional[bool] = None
    password: Optional[str] = None


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class LSTMAnomalySchema(BaseModel):
    link: str
    n_test: int
    n_anomalies: int
    rate: float
    threshold: float
    detectability: str

    model_config = {"from_attributes": True}


class ProphetAlertSchema(BaseModel):
    liaison: str
    statut: str
    h_normal: int
    h_legere: int
    h_attention: int
    h_alerte: int
    h_critique: int
    max_pct: float
    heure_max: str
    mae: float
    mape: float

    model_config = {"from_attributes": True}


class PredictionSchema(BaseModel):
    date: str
    hour: str
    link: str
    direction: Optional[str] = None
    yhat: float
    yhat_lower: float
    yhat_upper: float
    p90: float
    pct_p90: float
    congestion: str
    real: float

    model_config = {"from_attributes": True}


class AutoencoderResultSchema(BaseModel):
    link: str
    total: int
    anomalies: int
    rate: float
    mse_threshold: float
    mse_max: float
    mse_mean: float

    model_config = {"from_attributes": True}


class AnomalyEventSchema(BaseModel):
    id_str: str
    timestamp: str
    interface: str
    device: str
    score: float
    type: str
    severity: str
    model: str
    status: str
    description: str

    model_config = {"from_attributes": True}


class HistoricalAnomalySchema(BaseModel):
    date: str
    count: int

    model_config = {"from_attributes": True}


class DeviceSchema(BaseModel):
    id: str
    name: str
    type: str
    ip: str
    interfaces: int
    status: str
    uptime: str
    traffic: str
    last_seen: str

    model_config = {"from_attributes": True}


class TrafficHourlySchema(BaseModel):
    link: str
    date: str
    hour: str
    inbound_mbps: float
    outbound_mbps: float
    mcast_in: float
    mcast_out: float
    discard_in: float
    discard_out: float
    availability: float

    model_config = {"from_attributes": True}


class ForecastSeriesSchema(BaseModel):
    model_name: str
    link: str
    date: str
    hour: str
    forecast_mbps: float
    direction: Optional[str] = None
    ci_lower: Optional[float] = None
    ci_upper: Optional[float] = None
    p90: Optional[float] = None

    model_config = {"from_attributes": True}


class LSTMForecastAlertSchema(BaseModel):
    link: str
    direction: str
    alert: str
    n_hours_congested: int
    pct: float
    threshold_mbps: float

    model_config = {"from_attributes": True}


class LSTMForecastPredictionSchema(BaseModel):
    link: str
    date: str
    hour: str
    direction: str
    predicted_mbps: float

    model_config = {"from_attributes": True}


class SarimaHistorySchema(BaseModel):
    interface: str
    timestamp: str
    direction: Optional[str] = "Inbound"
    traffic_mbps: float

    model_config = {"from_attributes": True}


class ProphetHistorySchema(BaseModel):
    interface: str
    timestamp: str
    direction: Optional[str] = "Inbound"
    traffic_mbps: float

    model_config = {"from_attributes": True}


class LSTMForecastMetricSchema(BaseModel):
    link: str
    direction: str
    mae_mbps: float
    rmse_mbps: float
    mape_pct: float

    model_config = {"from_attributes": True}


# ── Activity Logs schemas ─────────────────────────────────────────────────────

class ActivityLogOut(BaseModel):
    id: int
    username: str
    user_role: str
    action: str
    details: Optional[str] = None
    status: str
    ip_address: Optional[str] = None
    timestamp: str

    model_config = {"from_attributes": True}


class LogTrackRequest(BaseModel):
    action: str
    details: Optional[str] = None
    status: str = "success"


class LogsPageResponse(BaseModel):
    total: int
    items: List[ActivityLogOut]
    total_logins: int
    actions_today: int
    errors: int
