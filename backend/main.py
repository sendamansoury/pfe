from contextlib import asynccontextmanager
import csv
from pathlib import Path

from fastapi import FastAPI, Depends, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session
from typing import List, Optional

try:
    from . import models
    from . import schemas
    from .database import engine, get_db, Base, SessionLocal
    from .seed import seed
    from . import watcher as _watcher
except ImportError:
    import models  # type: ignore
    import schemas  # type: ignore
    from database import engine, get_db, Base, SessionLocal  # type: ignore
    from seed import seed  # type: ignore
    import watcher as _watcher  # type: ignore

Base.metadata.create_all(bind=engine)
seed()

_BASE = Path(__file__).parent.parent


def _normalize_link(link: str) -> str:
    import re
    nodes = re.findall(r"GAB_?(\d{4})", link.upper())
    if len(nodes) >= 2:
        return f"GAB_{nodes[0]}→GAB_{nodes[1]}"
    return link.strip()


def _split_ts(ts: str) -> tuple[str, str]:
    cleaned = ts.strip().replace("T", " ")
    return cleaned[:10], cleaned[11:16]


def _read_prophet_history_csv() -> list[dict]:
    path = _BASE / "notebooks" / "outputs" / "prophet" / "prophet_history.csv"
    if not path.exists():
        return []
    rows: list[dict] = []
    with open(path, encoding="utf-8-sig", errors="replace", newline="") as f:
        for row in csv.DictReader(f):
            try:
                traffic = float(row.get("traffic_mbps", 0) or 0)
            except (TypeError, ValueError):
                continue
            rows.append({
                "interface": _normalize_link(row.get("link", "")),
                "timestamp": row.get("ds", "").strip(),
                "direction": row.get("direction", "Inbound").strip() or "Inbound",
                "traffic_mbps": round(traffic, 6),
            })
    return rows


def _read_forecast_series_csv() -> list[dict]:
    sources = [
        ("ARIMA", _BASE / "outputs" / "arima" / "arima_results.csv"),
        ("SARIMA", _BASE / "outputs" / "sarima" / "sarima_results.csv"),
    ]
    rows: list[dict] = []
    for model_name, path in sources:
        if not path.exists():
            continue
        with open(path, encoding="utf-8-sig", errors="replace", newline="") as f:
            for row in csv.DictReader(f):
                try:
                    date, hour = _split_ts(row.get("timestamp", ""))
                    forecast = float(row.get("forecast_mbps", 0) or 0)
                    ci_lower = row.get("ci_lower", "") or None
                    ci_upper = row.get("ci_upper", "") or None
                    p90 = row.get("p90", "") or None
                except (TypeError, ValueError):
                    continue
                rows.append({
                    "model_name": model_name,
                    "link": _normalize_link(row.get("interface", "")),
                    "date": date,
                    "hour": hour,
                    "forecast_mbps": round(forecast, 6),
                    "direction": row.get("direction", "Inbound").strip() or "Inbound",
                    "ci_lower": round(float(ci_lower), 6) if ci_lower is not None else None,
                    "ci_upper": round(float(ci_upper), 6) if ci_upper is not None else None,
                    "p90": round(float(p90), 6) if p90 is not None else None,
                })
    return rows


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        from . import seed as seed_mod
    except ImportError:
        import seed as seed_mod  # type: ignore
    _watcher.start_watcher(SessionLocal, models, seed_mod, _BASE)
    yield


app = FastAPI(title="Network Dashboard API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:4173", "http://localhost:5174"],
    allow_methods=["*"],
    allow_headers=["*"],
)

_OUTPUTS = Path(__file__).parent.parent / "outputs"
if _OUTPUTS.exists():
    app.mount("/static", StaticFiles(directory=str(_OUTPUTS)), name="static")


@app.get("/api/lstm-anomalies", response_model=List[schemas.LSTMAnomalySchema])
def get_lstm_anomalies(db: Session = Depends(get_db)):
    return db.query(models.LSTMAnomaly).all()


@app.get("/api/prophet-alerts", response_model=List[schemas.ProphetAlertSchema])
def get_prophet_alerts(db: Session = Depends(get_db)):
    return db.query(models.ProphetAlert).all()


@app.get("/api/predictions", response_model=List[schemas.PredictionSchema])
def get_predictions(db: Session = Depends(get_db)):
    return db.query(models.Prediction).all()


@app.get("/api/autoencoder-results", response_model=List[schemas.AutoencoderResultSchema])
def get_autoencoder_results(db: Session = Depends(get_db)):
    return db.query(models.AutoencoderResult).all()


@app.get("/api/anomalies", response_model=List[schemas.AnomalyEventSchema])
def get_anomalies(db: Session = Depends(get_db)):
    return db.query(models.AnomalyEvent).all()


@app.get("/api/historical-anomalies", response_model=List[schemas.HistoricalAnomalySchema])
def get_historical_anomalies(db: Session = Depends(get_db)):
    return db.query(models.HistoricalAnomaly).all()


@app.get("/api/sarima-history", response_model=List[schemas.SarimaHistorySchema])
def get_sarima_history(
    interface: Optional[str] = Query(None),
    direction: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    q = db.query(models.SarimaHistory)
    if interface:
        q = q.filter(models.SarimaHistory.interface == interface)
    if direction:
        q = q.filter(models.SarimaHistory.direction == direction)
    return q.all()


@app.get("/api/prophet-history", response_model=List[schemas.ProphetHistorySchema])
def get_prophet_history(
    interface: Optional[str] = Query(None),
    direction: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    rows = []
    try:
        q = db.query(models.ProphetHistory)
        if interface:
            q = q.filter(models.ProphetHistory.interface == interface)
        if direction:
            q = q.filter(models.ProphetHistory.direction == direction)
        rows = q.all()
    except Exception:
        rows = []
    if rows:
        return rows
    csv_rows = _read_prophet_history_csv()
    if interface:
        csv_rows = [r for r in csv_rows if _normalize_link(r["interface"]) == _normalize_link(interface)]
    if direction:
        csv_rows = [r for r in csv_rows if r.get("direction") == direction]
    return csv_rows


@app.get("/api/devices", response_model=List[schemas.DeviceSchema])
def get_devices(db: Session = Depends(get_db)):
    return db.query(models.Device).all()


@app.get("/api/traffic", response_model=List[schemas.TrafficHourlySchema])
def get_traffic(
    link: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    q = db.query(models.TrafficHourly)
    if link:
        q = q.filter(models.TrafficHourly.link == link)
    return q.all()


@app.get("/api/forecast-series", response_model=List[schemas.ForecastSeriesSchema])
def get_forecast_series(
    model_name: Optional[str] = Query(None),
    link: Optional[str] = Query(None),
    direction: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    q = db.query(models.ForecastSeries)
    if model_name:
        q = q.filter(models.ForecastSeries.model_name == model_name)
    if link:
        q = q.filter(models.ForecastSeries.link == link)
    if direction:
        q = q.filter(models.ForecastSeries.direction == direction)
    rows = q.all()
    if rows:
        return rows
    # Fallback to CSV only when DB table is completely empty
    csv_rows = _read_forecast_series_csv()
    if model_name:
        csv_rows = [r for r in csv_rows if r["model_name"] == model_name]
    if link:
        csv_rows = [r for r in csv_rows if _normalize_link(r["link"]) == _normalize_link(link)]
    if direction:
        csv_rows = [r for r in csv_rows if r.get("direction") == direction]
    return csv_rows


@app.get("/api/lstm-forecast-alerts", response_model=List[schemas.LSTMForecastAlertSchema])
def get_lstm_forecast_alerts(db: Session = Depends(get_db)):
    return db.query(models.LSTMForecastAlert).all()


@app.get("/api/lstm-forecast-predictions", response_model=List[schemas.LSTMForecastPredictionSchema])
def get_lstm_forecast_predictions(
    link: Optional[str] = Query(None),
    direction: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    q = db.query(models.LSTMForecastPrediction)
    if link:
        q = q.filter(models.LSTMForecastPrediction.link == link)
    if direction:
        q = q.filter(models.LSTMForecastPrediction.direction == direction)
    return q.all()


@app.get("/api/last-updated")
def last_updated():
    return {"ts": _watcher.get_last_updated()}


@app.get("/health")
def health():
    return {"status": "ok"}
