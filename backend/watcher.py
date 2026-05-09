"""
File watcher — monitors notebook output CSVs and re-seeds affected DB tables
automatically whenever a notebook saves new results.
"""
import threading
from datetime import datetime, timezone
from pathlib import Path

# ── Shared state (read by /api/last-updated endpoint) ─────────────────────────

_last_updated: str = datetime.now(timezone.utc).isoformat()
_state_lock   = threading.Lock()


def get_last_updated() -> str:
    with _state_lock:
        return _last_updated


def _touch():
    global _last_updated
    with _state_lock:
        _last_updated = datetime.now(timezone.utc).isoformat()


# ── Partial re-seed helpers ───────────────────────────────────────────────────

_reseed_lock = threading.Lock()


def _reseed_forecast(db_factory, mdl, seed_mod):
    """Re-seed ARIMA + SARIMA forecast_series and sarima_history."""
    db = db_factory()
    try:
        db.query(mdl.ForecastSeries).delete()
        db.query(mdl.SarimaHistory).delete()
        db.commit()
        seed_mod.seed_forecast_series(db)
        seed_mod.seed_sarima_history(db)
        db.commit()
        print("[WATCH] forecast_series + sarima_history refreshed")
        _touch()
    except Exception as exc:
        db.rollback()
        print(f"[WATCH ERROR] forecast: {exc}")
    finally:
        db.close()


def _reseed_lstm_forecast(db_factory, mdl, seed_mod):
    """Re-seed LSTM forecast alerts + predictions (future + historical)."""
    db = db_factory()
    try:
        db.query(mdl.LSTMForecastAlert).delete()
        db.query(mdl.LSTMForecastPrediction).delete()
        db.commit()
        seed_mod.seed_lstm_forecast_alerts(db)
        seed_mod.seed_lstm_forecast_predictions(db)
        db.commit()
        print("[WATCH] lstm_forecast_alerts + lstm_forecast_predictions refreshed")
        _touch()
    except Exception as exc:
        db.rollback()
        print(f"[WATCH ERROR] lstm_forecast: {exc}")
    finally:
        db.close()


def _reseed_prophet(db_factory, mdl, seed_mod):
    """Re-seed prophet alerts + predictions."""
    db = db_factory()
    try:
        db.query(mdl.ProphetAlert).delete()
        db.query(mdl.Prediction).delete()
        db.commit()
        seed_mod.seed_prophet_alerts(db)
        seed_mod.seed_predictions(db)
        db.commit()
        print("[WATCH] prophet_alerts + predictions refreshed")
        _touch()
    except Exception as exc:
        db.rollback()
        print(f"[WATCH ERROR] prophet: {exc}")
    finally:
        db.close()


def _reseed_autoencoder(db_factory, mdl, seed_mod):
    """Re-seed traffic, autoencoder results, anomaly events, historical anomalies."""
    db = db_factory()
    try:
        db.query(mdl.TrafficHourly).delete()
        db.query(mdl.AutoencoderResult).delete()
        db.query(mdl.AnomalyEvent).delete()
        db.query(mdl.HistoricalAnomaly).delete()
        db.commit()
        hourly = seed_mod.compute_hourly_traffic()
        seed_mod.seed_traffic_hourly(db, hourly)
        seed_mod.seed_autoencoder_results(db)
        seed_mod.seed_anomaly_events(db)
        seed_mod.seed_historical_anomalies(db)
        db.commit()
        print("[WATCH] traffic + autoencoder + anomaly tables refreshed")
        _touch()
    except Exception as exc:
        db.rollback()
        print(f"[WATCH ERROR] autoencoder: {exc}")
    finally:
        db.close()


def _reseed_anomalies(db_factory, mdl, seed_mod):
    """Re-seed anomaly_events + historical_anomalies (LSTM-AE, IF, Z-Score outputs)."""
    if not _reseed_lock.acquire(blocking=False):
        return  # another reseed already running — skip duplicate
    db = db_factory()
    try:
        db.query(mdl.AnomalyEvent).delete()
        db.query(mdl.HistoricalAnomaly).delete()
        db.commit()
        seed_mod.seed_anomaly_events(db)
        seed_mod.seed_historical_anomalies(db)
        db.commit()
        print("[WATCH] anomaly_events + historical_anomalies refreshed")
        _touch()
    except Exception as exc:
        db.rollback()
        print(f"[WATCH ERROR] anomalies: {exc}")
    finally:
        db.close()
        _reseed_lock.release()


def _reseed_lstm_anomalies(db_factory, mdl, seed_mod):
    """Re-seed lstm_anomalies from anomalies_detectees_par_lien.csv."""
    db = db_factory()
    try:
        db.query(mdl.LSTMAnomaly).delete()
        db.commit()
        seed_mod.seed_lstm_anomalies(db)
        db.commit()
        print("[WATCH] lstm_anomalies refreshed")
        _touch()
    except Exception as exc:
        db.rollback()
        print(f"[WATCH ERROR] lstm_anomalies: {exc}")
    finally:
        db.close()


# ── Watcher setup ─────────────────────────────────────────────────────────────

def start_watcher(db_factory, mdl, seed_mod, base_path: Path):
    """
    Start background file watcher using watchdog.
    Returns the Observer (already started), or None if watchdog is missing.
    """
    try:
        from watchdog.observers import Observer
        from watchdog.events import FileSystemEventHandler
    except ImportError:
        print("[WATCH] watchdog not installed — run:  pip install watchdog")
        print("[WATCH] Auto-reload disabled.")
        return None

    outputs = base_path / "outputs"

    def _bg(fn, *args):
        threading.Thread(target=fn, args=args, daemon=True).start()

    # Map resolved CSV path → reseed action
    FILE_MAP: dict[Path, callable] = {
        # ── Forecasting models ────────────────────────────────────────────────
        (outputs / "arima"           / "arima_results.csv"         ).resolve(): lambda: _bg(_reseed_forecast,       db_factory, mdl, seed_mod),
        (outputs / "sarima"          / "sarima_results.csv"        ).resolve(): lambda: _bg(_reseed_forecast,       db_factory, mdl, seed_mod),
        (outputs / "sarima"          / "sarima_history.csv"        ).resolve(): lambda: _bg(_reseed_forecast,       db_factory, mdl, seed_mod),
        (outputs / "lstm_forecasting"/ "lstm_alerts.csv"           ).resolve(): lambda: _bg(_reseed_lstm_forecast,  db_factory, mdl, seed_mod),
        (outputs / "lstm_forecasting"/ "lstm_predictions.csv"      ).resolve(): lambda: _bg(_reseed_lstm_forecast,  db_factory, mdl, seed_mod),
        (outputs / "lstm_forecasting"/ "lstm_history.csv"          ).resolve(): lambda: _bg(_reseed_lstm_forecast,  db_factory, mdl, seed_mod),
        # ── Prophet ───────────────────────────────────────────────────────────
        (base_path / "prophet_predictions_24h.csv"                 ).resolve(): lambda: _bg(_reseed_prophet,        db_factory, mdl, seed_mod),
        (base_path / "prophet_rapport_alertes.csv"                 ).resolve(): lambda: _bg(_reseed_prophet,        db_factory, mdl, seed_mod),
        # ── Autoencoder (traffic source + anomalies) ──────────────────────────
        (outputs / "autoencoder"     / "ae_results.csv"            ).resolve(): lambda: _bg(_reseed_autoencoder,    db_factory, mdl, seed_mod),
        (outputs / "autoencoder"     / "anomalies_ae.csv"          ).resolve(): lambda: _bg(_reseed_autoencoder,    db_factory, mdl, seed_mod),
        # ── Anomaly detection models (shared anomaly tables) ──────────────────
        (outputs / "lstm_autoencoder"/ "anomalies_lstm.csv"        ).resolve(): lambda: _bg(_reseed_anomalies,      db_factory, mdl, seed_mod),
        (outputs / "isolation_forest"/ "anomalies_if.csv"          ).resolve(): lambda: _bg(_reseed_anomalies,      db_factory, mdl, seed_mod),
        (outputs / "zscore"          / "anomalies_zscore.csv"      ).resolve(): lambda: _bg(_reseed_anomalies,      db_factory, mdl, seed_mod),
        # ── LSTM Anomaly detection (separate table) ───────────────────────────
        (base_path / "anomalies_detectees_par_lien.csv"            ).resolve(): lambda: _bg(_reseed_lstm_anomalies, db_factory, mdl, seed_mod),
    }

    # Debounce: fire 2 s after the last write event (notebooks write in chunks)
    _pending: dict[Path, threading.Timer] = {}
    _pending_lock = threading.Lock()

    class CSVHandler(FileSystemEventHandler):
        def _schedule(self, path_str: str):
            p = Path(path_str).resolve()
            if p.suffix.lower() != ".csv" or p not in FILE_MAP:
                return
            with _pending_lock:
                if p in _pending:
                    _pending[p].cancel()
                t = threading.Timer(2.0, self._fire, args=(p,))
                _pending[p] = t
                t.start()

        def on_modified(self, event):
            if not event.is_directory:
                self._schedule(event.src_path)

        def on_created(self, event):
            if not event.is_directory:
                self._schedule(event.src_path)

        def on_moved(self, event):
            # atomic writes: pandas writes tmp then renames → dest_path is the real file
            if not event.is_directory:
                self._schedule(event.dest_path)

        def _fire(self, p: Path):
            print(f"[WATCH] {p.name} changed — reseeding...")
            FILE_MAP[p]()

    handler  = CSVHandler()
    observer = Observer()

    if outputs.exists():
        observer.schedule(handler, str(outputs), recursive=True)
    observer.schedule(handler, str(base_path), recursive=False)

    observer.daemon = True
    observer.start()
    print(f"[WATCH] Watching outputs/ + project root for CSV changes...")
    return observer
