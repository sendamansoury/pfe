from sqlalchemy import Column, Integer, String, Float, Text
from database import Base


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
    hour = Column(String)
    link = Column(String)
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
    hour = Column(String)        # "07:00"
    inbound_mbps = Column(Float)
    outbound_mbps = Column(Float)
    mcast_in = Column(Float)
    mcast_out = Column(Float)
    discard_in = Column(Float)
    discard_out = Column(Float)
    availability = Column(Float)
