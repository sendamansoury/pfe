from contextlib import asynccontextmanager
import csv
from datetime import datetime
from pathlib import Path

from fastapi import FastAPI, Depends, Query, HTTPException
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
    from .auth import (
        hash_password, verify_password, create_access_token,
        get_current_user, require_admin,
    )
except ImportError:
    import models  # type: ignore
    import schemas  # type: ignore
    from database import engine, get_db, Base, SessionLocal  # type: ignore
    from seed import seed  # type: ignore
    import watcher as _watcher  # type: ignore
    from auth import (  # type: ignore
        hash_password, verify_password, create_access_token,
        get_current_user, require_admin,
    )

Base.metadata.create_all(bind=engine)
seed()

# ── Seed initial admin user if no users exist ─────────────────────────────────
def _ensure_admin():
    """Ensure the default admin account always exists."""
    db = SessionLocal()
    try:
        if not db.query(models.User).filter(models.User.email == "admin@orange.tn").first():
            db.add(models.User(
                username="admin",
                email="admin@orange.tn",
                password_hash=hash_password("Admin2024!"),
                role="admin",
                created_at=datetime.utcnow().isoformat(),
            ))
            db.commit()
            print("Default admin created: admin@orange.tn / Admin2024!")
    finally:
        db.close()

_ensure_admin()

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
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

_OUTPUTS = Path(__file__).parent.parent / "outputs"
if _OUTPUTS.exists():
    app.mount("/static", StaticFiles(directory=str(_OUTPUTS)), name="static")


# ── Auth routes (public) ──────────────────────────────────────────────────────

@app.post("/api/auth/login", response_model=schemas.LoginResponse)
def login(body: schemas.LoginRequest, db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.email == body.email).first()
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Email ou mot de passe incorrect")
    token = create_access_token({
        "sub": str(user.id),
        "role": user.role,
        "email": user.email,
        "username": user.username,
    })
    return schemas.LoginResponse(
        access_token=token,
        user=schemas.UserOut.model_validate(user),
    )


@app.get("/api/auth/me", response_model=schemas.UserOut)
def get_me(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user = db.query(models.User).filter(models.User.id == current_user["id"]).first()
    if not user:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable")
    return user


@app.get("/api/auth/users", response_model=List[schemas.UserOut])
def list_users(
    _admin: dict = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return db.query(models.User).all()


@app.post("/api/auth/users", response_model=schemas.UserOut)
def create_user(
    body: schemas.UserCreate,
    _admin: dict = Depends(require_admin),
    db: Session = Depends(get_db),
):
    if db.query(models.User).filter(models.User.email == body.email).first():
        raise HTTPException(status_code=409, detail="Cet email est déjà utilisé")
    if body.role not in ("admin", "engineer"):
        raise HTTPException(status_code=400, detail="Rôle invalide. Utilisez 'admin' ou 'engineer'")
    user = models.User(
        username=body.username,
        email=body.email,
        password_hash=hash_password(body.password),
        role=body.role,
        created_at=datetime.utcnow().isoformat(),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@app.post("/api/auth/forgot-password")
def forgot_password(body: dict):
    email = body.get("email", "")
    if not email:
        raise HTTPException(status_code=400, detail="Email requis")
    return {
        "message": f"Si un compte existe pour {email}, un lien de réinitialisation a été envoyé. Contactez votre administrateur NOC."
    }


# ── Protected data routes ─────────────────────────────────────────────────────

@app.get("/api/lstm-anomalies", response_model=List[schemas.LSTMAnomalySchema])
def get_lstm_anomalies(
    _user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return db.query(models.LSTMAnomaly).all()


@app.get("/api/prophet-alerts", response_model=List[schemas.ProphetAlertSchema])
def get_prophet_alerts(
    _user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return db.query(models.ProphetAlert).all()


@app.get("/api/predictions", response_model=List[schemas.PredictionSchema])
def get_predictions(
    _user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return db.query(models.Prediction).all()


@app.get("/api/autoencoder-results", response_model=List[schemas.AutoencoderResultSchema])
def get_autoencoder_results(
    _user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return db.query(models.AutoencoderResult).all()


@app.get("/api/anomalies", response_model=List[schemas.AnomalyEventSchema])
def get_anomalies(
    _user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return db.query(models.AnomalyEvent).all()


@app.get("/api/historical-anomalies", response_model=List[schemas.HistoricalAnomalySchema])
def get_historical_anomalies(
    _user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return db.query(models.HistoricalAnomaly).all()


@app.get("/api/sarima-history", response_model=List[schemas.SarimaHistorySchema])
def get_sarima_history(
    interface: Optional[str] = Query(None),
    direction: Optional[str] = Query(None),
    _user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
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
    _user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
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
def get_devices(
    _user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return db.query(models.Device).all()


@app.get("/api/traffic", response_model=List[schemas.TrafficHourlySchema])
def get_traffic(
    link: Optional[str] = Query(None),
    limit: Optional[int] = Query(None),
    _user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(models.TrafficHourly)
    if link:
        q = q.filter(models.TrafficHourly.link == link)
    if limit:
        q = q.limit(limit)
    return q.all()


@app.get("/api/forecast-series", response_model=List[schemas.ForecastSeriesSchema])
def get_forecast_series(
    model_name: Optional[str] = Query(None),
    link: Optional[str] = Query(None),
    direction: Optional[str] = Query(None),
    limit: Optional[int] = Query(2000),
    _user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    def _query(m_name):
        q = db.query(models.ForecastSeries)
        q = q.filter(models.ForecastSeries.model_name == m_name)
        if link:
            q = q.filter(models.ForecastSeries.link == link)
        if direction:
            q = q.filter(models.ForecastSeries.direction == direction)
        if limit:
            q = q.order_by(models.ForecastSeries.id.desc()).limit(limit)
        return q.all()

    if model_name:
        rows = _query(model_name)
    else:
        # Fetch each model separately so the limit applies per model
        rows = _query("ARIMA") + _query("SARIMA")

    if rows:
        return rows
    csv_rows = _read_forecast_series_csv()
    if model_name:
        csv_rows = [r for r in csv_rows if r["model_name"] == model_name]
    if link:
        csv_rows = [r for r in csv_rows if _normalize_link(r["link"]) == _normalize_link(link)]
    if direction:
        csv_rows = [r for r in csv_rows if r.get("direction") == direction]
    return csv_rows[:limit] if limit else csv_rows


@app.get("/api/lstm-forecast-alerts", response_model=List[schemas.LSTMForecastAlertSchema])
def get_lstm_forecast_alerts(
    _user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return db.query(models.LSTMForecastAlert).all()


@app.get("/api/lstm-forecast-predictions", response_model=List[schemas.LSTMForecastPredictionSchema])
def get_lstm_forecast_predictions(
    link: Optional[str] = Query(None),
    direction: Optional[str] = Query(None),
    limit: Optional[int] = Query(2000),
    _user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(models.LSTMForecastPrediction).order_by(models.LSTMForecastPrediction.id.desc())
    if link:
        q = q.filter(models.LSTMForecastPrediction.link == link)
    if direction:
        q = q.filter(models.LSTMForecastPrediction.direction == direction)
    if limit:
        q = q.limit(limit)
    return q.all()


@app.get("/api/lstm-forecast-metrics", response_model=List[schemas.LSTMForecastMetricSchema])
def get_lstm_forecast_metrics(
    _user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return db.query(models.LSTMForecastMetric).all()


@app.get("/api/last-updated")
def last_updated():
    return {"ts": _watcher.get_last_updated()}


@app.get("/health")
def health():
    return {"status": "ok"}
