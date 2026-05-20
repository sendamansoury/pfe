from sqlalchemy import Column, Integer, String, Float, Text, Boolean
try:
    from .database import Base
except ImportError:
    from database import Base


class ActivityLog(Base):
    __tablename__ = "activity_logs"
    id = Column(Integer, primary_key=True, autoincrement=True)
    username = Column(String, nullable=False)
    user_role = Column(String, nullable=False)
    action = Column(String, nullable=False)
    details = Column(Text, nullable=True)
    status = Column(String, default="success")   # "success" | "error" | "warning"
    ip_address = Column(String, nullable=True)
    timestamp = Column(String, nullable=False)


class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, autoincrement=True)
    username = Column(String, nullable=False)
    email = Column(String, unique=True, nullable=False)
    password_hash = Column(String, nullable=False)
    role = Column(String, default="engineer")  # "admin" | "engineer" | "monitor"
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(String)


class LSTMAnomaly(Base):
    __tablename__ = "lstm_anomalies"
    id = Column(Integer, primary_key=True, autoincrement=True)
    link = Column(String, nullable=False)
    n_test = Column(Integer)
    n_anomalies = Column(Integer)
    rate = Column(Float)
    threshold = Column(Float)
    detectability = Column(String)


class ProphetAlert(Base):
    __tablename__ = "prophet_alerts"
    id = Column(Integer, primary_key=True, autoincrement=True)
    liaison = Column(String, nullable=False)
    statut = Column(String)
    h_normal = Column(Integer)
    h_legere = Column(Integer)
    h_attention = Column(Integer)
    h_alerte = Column(Integer)
    h_critique = Column(Integer)
    max_pct = Column(Float)
    heure_max = Column(String)
    mae = Column(Float)
    mape = Column(Float)


class Prediction(Base):
    __tablename__ = "predictions"
    id = Column(Integer, primary_key=True, autoincrement=True)
    date = Column(String)         # "2026-03-19"
    hour = Column(String)
    link = Column(String)
    direction = Column(String)    # "Inbound" | "Outbound"
    yhat = Column(Float)
    yhat_lower = Column(Float)
    yhat_upper = Column(Float)
    p90 = Column(Float)
    pct_p90 = Column(Float)
    congestion = Column(String)
    real = Column(Float)


class AutoencoderResult(Base):
    __tablename__ = "autoencoder_results"
    id = Column(Integer, primary_key=True, autoincrement=True)
    link = Column(String, nullable=False)
    total = Column(Integer)
    anomalies = Column(Integer)
    rate = Column(Float)
    mse_threshold = Column(Float)
    mse_max = Column(Float)
    mse_mean = Column(Float)


class AnomalyEvent(Base):
    __tablename__ = "anomaly_events"
    id = Column(Integer, primary_key=True, autoincrement=True)
    id_str = Column(String, unique=True)
    timestamp = Column(String)
    interface = Column(String)
    device = Column(String)
    score = Column(Float)
    type = Column(String)
    severity = Column(String)
    model = Column(String)
    status = Column(String)
    description = Column(Text)


class HistoricalAnomaly(Base):
    __tablename__ = "historical_anomalies"
    id = Column(Integer, primary_key=True, autoincrement=True)
    date = Column(String)
    count = Column(Integer)


class SarimaHistory(Base):
    __tablename__ = "sarima_history"
    id = Column(Integer, primary_key=True, autoincrement=True)
    interface = Column(String, nullable=False)
    timestamp = Column(String)
    direction = Column(String, default="Inbound")
    traffic_mbps = Column(Float)


class ProphetHistory(Base):
    __tablename__ = "prophet_history"
    id = Column(Integer, primary_key=True, autoincrement=True)
    interface = Column(String, nullable=False)
    timestamp = Column(String)
    direction = Column(String, default="Inbound")
    traffic_mbps = Column(Float)


class Device(Base):
    __tablename__ = "devices"
    id = Column(String, primary_key=True)
    name = Column(String)
    type = Column(String)
    ip = Column(String)
    interfaces = Column(Integer)
    status = Column(String)
    uptime = Column(String)
    traffic = Column(String)
    last_seen = Column(String)


class TrafficHourly(Base):
    __tablename__ = "traffic_hourly"
    id = Column(Integer, primary_key=True, autoincrement=True)
    link = Column(String, nullable=False)
    date = Column(String)
    hour = Column(String)
    inbound_mbps = Column(Float)
    outbound_mbps = Column(Float)
    mcast_in = Column(Float)
    mcast_out = Column(Float)
    discard_in = Column(Float)
    discard_out = Column(Float)
    availability = Column(Float)


class ForecastSeries(Base):
    __tablename__ = "forecast_series"
    id = Column(Integer, primary_key=True, autoincrement=True)
    model_name = Column(String)       # "ARIMA" | "SARIMA"
    link = Column(String)
    date = Column(String)
    hour = Column(String)
    forecast_mbps = Column(Float)
    direction = Column(String)        # "Inbound" | "Outbound"
    ci_lower = Column(Float, nullable=True)
    ci_upper = Column(Float, nullable=True)
    p90 = Column(Float, nullable=True)


class LSTMForecastAlert(Base):
    __tablename__ = "lstm_forecast_alerts"
    id = Column(Integer, primary_key=True, autoincrement=True)
    link = Column(String)
    direction = Column(String)
    alert = Column(String)
    n_hours_congested = Column(Integer)
    pct = Column(Float)
    threshold_mbps = Column(Float)


class LSTMForecastPrediction(Base):
    __tablename__ = "lstm_forecast_predictions"
    id = Column(Integer, primary_key=True, autoincrement=True)
    link = Column(String)
    date = Column(String)
    hour = Column(String)
    direction = Column(String)
    predicted_mbps = Column(Float)


class LSTMForecastMetric(Base):
    __tablename__ = "lstm_forecast_metrics"
    id = Column(Integer, primary_key=True, autoincrement=True)
    link = Column(String)
    direction = Column(String)   # "Inbound" | "Outbound"
    mae_mbps = Column(Float)
    rmse_mbps = Column(Float)
    mape_pct = Column(Float)
