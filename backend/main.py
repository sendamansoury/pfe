from fastapi import FastAPI, Depends, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from typing import List, Optional

import models
import schemas
from database import engine, get_db, Base
from seed import seed

Base.metadata.create_all(bind=engine)
seed()

app = FastAPI(title="Network Dashboard API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:4173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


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


@app.get("/health")
def health():
    return {"status": "ok"}
