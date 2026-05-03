from contextlib import asynccontextmanager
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


@asynccontextmanager
async def lifespan(app: FastAPI):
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
    db: Session = Depends(get_db)
):
    q = db.query(models.ProphetHistory)
    if interface:
        q = q.filter(models.ProphetHistory.interface == interface)
    return q.all()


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
    return q.all()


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
