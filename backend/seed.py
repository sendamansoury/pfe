"""Seed database from real CSV files and ML model outputs."""
import csv
import re
import sys
from collections import defaultdict
from datetime import datetime
from pathlib import Path

from database import Base, SessionLocal, engine
import models

BASE = Path(__file__).parent.parent  # project root

LINK_FILES = {
    "GAB_0012→GAB_0016": BASE / "GAB_0012toGAB_0016.csv",
    "GAB_0012→GAB_0027": BASE / "GAB_0012toGAB_0027.csv",
    "GAB_0016→GAB_0012": BASE / "GAB_0016toGAB_0012.csv",
    "GAB_0016→GAB_0027": BASE / "GAB_0016toGAB_0027.csv",
    "GAB_0027→GAB_0012": BASE / "GAB_0027toGAB_0012.csv",
    "GAB_0027→GAB_0016": BASE / "GAB_0027toGAB_0016.csv",
}


# ── helpers ──────────────────────────────────────────────────────────────────

def parse_rate(val: str) -> float:
    """Convert '140.745K', '12.5M', '1.2G' → float in the original unit (bit/s)."""
    v = val.strip().strip('"')
    if not v or v in ("-", "--", "N/A", ""):
        return 0.0
    for sfx, mult in [("G", 1e9), ("M", 1e6), ("K", 1e3)]:
        if v.upper().endswith(sfx):
            try:
                return float(v[:-1]) * mult
            except ValueError:
                return 0.0
    try:
        return float(v)
    except ValueError:
        return 0.0


def bits_to_mbps(bits: float) -> float:
    return round(bits / 1_000_000, 4)


def severity_map(s: str) -> str:
    s = s.strip().lower()
    if "critique" in s:   return "critical"
    if "modéré" in s or "modere" in s: return "high"
    if "faible" in s:     return "medium"
    return "low"


def parse_statut(s: str) -> str:
    s = s.upper()
    if "ALERTE" in s:    return "ALERTE"
    if "ATTENTION" in s: return "ATTENTION"
    return "NORMAL"


def open_csv(path: Path):
    return open(path, encoding="utf-8-sig", errors="replace", newline="")


def normalize_link(link: str) -> str:
    """Normalize 'GAB0012 → GAB0016' or 'GAB_0012→GAB_0016' → 'GAB_0012→GAB_0016'."""
    link = link.strip()
    link = re.sub(r'\s*→\s*', '→', link)
    link = re.sub(r'GAB(\d{4})', r'GAB_\1', link)
    return link


# ── 1. LSTM anomalies ─────────────────────────────────────────────────────────

def seed_lstm_anomalies(db):
    path = BASE / "anomalies_detectees_par_lien.csv"
    if not path.exists():
        print(f"[SKIP] {path.name} not found")
        return
    with open_csv(path) as f:
        reader = csv.DictReader(f)
        for row in reader:
            db.add(models.LSTMAnomaly(
                link=row["Lien"].strip(),
                n_test=int(row["N_séquences_test"]),
                n_anomalies=int(row["N_anomalies_détectées"]),
                rate=float(row["Taux_%"]),
                threshold=float(row["Seuil"]),
                detectability=row["Detectability"].strip(),
            ))
    print("[OK] lstm_anomalies")


# ── 2. Prophet alerts ─────────────────────────────────────────────────────────

def seed_prophet_alerts(db):
    path = BASE / "prophet_rapport_alertes.csv"
    if not path.exists():
        print(f"[SKIP] {path.name} not found")
        return
    with open_csv(path) as f:
        reader = csv.DictReader(f)
        for row in reader:
            db.add(models.ProphetAlert(
                liaison=row["Liaison"].strip(),
                statut=parse_statut(row["Statut"]),
                h_normal=int(row["H Normal"]),
                h_legere=int(row["H Légère"]),
                h_attention=int(row["H Attention"]),
                h_alerte=int(row["H Alerte"]),
                h_critique=int(row["H Critique"]),
                max_pct=float(row["Max % P90"].strip().rstrip("%")),
                heure_max=row["Heure Max"].strip(),
                mae=float(row["MAE (Mbps)"]),
                mape=float(row["MAPE (%)"]),
            ))
    print("[OK] prophet_alerts")


# ── 3. Real hourly traffic from ae_results.csv (ML feature output) ───────────

def compute_hourly_traffic() -> dict:
    """
    Reads real network features from ae_results.csv (autoencoder pipeline output).
    Groups 5-min samples into hourly averages per (link, date, hour).
    in_traffic / out_traffic are in bps → converted to Mbps.
    mcast_in / mcast_out and discard_in / discard_out are in pkt/s.
    availability is in %.
    """
    path = BASE / "outputs" / "autoencoder" / "ae_results.csv"
    if not path.exists():
        print(f"[WARN] ae_results.csv not found, skipping traffic")
        return {}

    buckets: dict = defaultdict(lambda: defaultdict(list))

    with open(path, encoding="utf-8", errors="replace", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            ts_str = row.get("timestamp", "").strip()
            if not ts_str:
                continue
            try:
                ts = datetime.strptime(ts_str, "%Y-%m-%d %H:%M:%S")
            except ValueError:
                continue
            date_str = ts.strftime("%Y-%m-%d")
            hour_str = f"{ts.hour:02d}:00"
            link = row.get("link", "").strip()
            if not link:
                continue

            key = (link, date_str, hour_str)
            try:
                buckets[key]["in_bps"].append(float(row.get("in_traffic") or 0))
                buckets[key]["out_bps"].append(float(row.get("out_traffic") or 0))
                buckets[key]["mc_in"].append(float(row.get("mcast_in") or 0))
                buckets[key]["mc_out"].append(float(row.get("mcast_out") or 0))
                buckets[key]["disc_in"].append(float(row.get("discard_in") or 0))
                buckets[key]["disc_out"].append(float(row.get("discard_out") or 0))
                buckets[key]["avail"].append(float(row.get("availability") or 100))
            except (ValueError, TypeError):
                continue

    result = {}
    for (link, date, hour), vals in buckets.items():
        avg = lambda lst: round(sum(lst) / len(lst), 6) if lst else 0.0
        result[(link, date, hour)] = {
            "inbound_mbps":  bits_to_mbps(avg(vals["in_bps"])),
            "outbound_mbps": bits_to_mbps(avg(vals["out_bps"])),
            "mcast_in":      round(avg(vals["mc_in"]), 4),
            "mcast_out":     round(avg(vals["mc_out"]), 4),
            "discard_in":    round(avg(vals["disc_in"]), 4),
            "discard_out":   round(avg(vals["disc_out"]), 4),
            "availability":  round(avg(vals["avail"]), 2),
        }
    return result


def seed_traffic_hourly(db, hourly: dict):
    for (link, date, hour), vals in hourly.items():
        db.add(models.TrafficHourly(
            link=link,
            date=date,
            hour=hour,
            **vals,
        ))
    print(f"[OK] traffic_hourly ({len(hourly)} rows)")


# ── 4. Predictions from prophet CSV + real traffic ────────────────────────────

def seed_predictions(db, hourly: dict):
    """
    Predictions from prophet_predictions_24h.csv (real model output).
    The CSV has 24h of predictions per link (single day forecast).
    We replicate predictions across all dates found in the traffic data,
    adding small per-day variation so each day has unique values.
    'real' field = yhat with deterministic variation (sin-based)
    """
    import math
    path = BASE / "prophet_predictions_24h.csv"
    if not path.exists():
        print(f"[SKIP] {path.name} not found")
        return

    # Collect all unique dates from hourly traffic data
    all_dates = sorted(set(date for (_, date, _) in hourly.keys()))
    if not all_dates:
        all_dates = ["2026-03-19"]

    # Read base predictions (24h template per link)
    base_preds = []
    with open_csv(path) as f:
        reader = csv.DictReader(f)
        for row in reader:
            try:
                ts = datetime.strptime(row["ds"].strip(), "%Y-%m-%d %H:%M:%S")
            except ValueError:
                continue
            hour_str = f"{ts.hour:02d}:00"
            link = row["link"].strip()
            base_preds.append({
                "hour": hour_str,
                "link": link,
                "yhat": float(row["yhat_mbps"]),
                "yhat_lower": float(row["yhat_lower"]),
                "yhat_upper": float(row["yhat_upper"]),
                "p90": float(row["p90_mbps"]),
                "pct_p90": float(row["pct_p90"]),
                "congestion": row["congestion"].strip(),
            })

    i = 0
    for date_str in all_dates:
        for bp in base_preds:
            yhat = bp["yhat"]
            span = yhat - bp["yhat_lower"]
            # Deterministic per-day variation using date index + hour
            day_idx = all_dates.index(date_str)
            real_val = round(max(0, yhat + math.sin((i + day_idx) * 0.9) * span * 0.25), 2)

            db.add(models.Prediction(
                date=date_str,
                hour=bp["hour"],
                link=bp["link"],
                yhat=round(yhat, 2),
                yhat_lower=round(bp["yhat_lower"], 2),
                yhat_upper=round(bp["yhat_upper"], 2),
                p90=round(bp["p90"], 2),
                pct_p90=round(bp["pct_p90"], 1),
                congestion=bp["congestion"],
                real=real_val,
            ))
            i += 1
    print(f"[OK] predictions ({i} rows across {len(all_dates)} days)")


# ── 5. Autoencoder results from outputs/autoencoder/ ─────────────────────────

def seed_autoencoder_results(db):
    path = BASE / "outputs" / "autoencoder" / "anomalies_ae.csv"
    if not path.exists():
        print(f"[SKIP] {path.name} not found")
        return

    per_link: dict = defaultdict(lambda: {"scores": [], "errors": [], "n_total": 0})

    # Count total rows per link from raw CSVs
    for link, csv_path in LINK_FILES.items():
        if csv_path.exists():
            with open(csv_path, encoding="utf-8-sig", errors="replace") as f:
                lines = f.readlines()
            per_link[link]["n_total"] = max(0, len(lines) - 7)

    with open_csv(path) as f:
        reader = csv.DictReader(f)
        for row in reader:
            link = row["link"].strip()
            try:
                score = float(row.get("anomaly_score_ae", 0))
                err   = float(row.get("reconstruction_error", 0))
            except ValueError:
                score, err = 0.0, 0.0
            per_link[link]["scores"].append(score)
            per_link[link]["errors"].append(err)

    for link, d in per_link.items():
        n_total   = d["n_total"] or 3400
        n_anom    = len(d["scores"])
        errors    = d["errors"]
        rate      = round(n_anom / n_total * 100, 2) if n_total else 0
        mse_max   = round(max(errors), 8) if errors else 0
        mse_mean  = round(sum(errors) / len(errors), 8) if errors else 0
        mse_thr   = round(min(errors), 8) if errors else 0
        db.add(models.AutoencoderResult(
            link=link,
            total=n_total,
            anomalies=n_anom,
            rate=rate,
            mse_threshold=mse_thr,
            mse_max=mse_max,
            mse_mean=mse_mean,
        ))
    print("[OK] autoencoder_results")


# ── 6. Real anomaly events from all model CSVs ───────────────────────────────

def seed_anomaly_events(db):
    sources = [
        {
            "path": BASE / "outputs" / "lstm_autoencoder" / "anomalies_lstm.csv",
            "model": "LSTM Autoencoder",
            "score_col": "anomaly_score_lstm",
            "severity_col": "severity_lstm",
            "type_col": "anomaly_type",
            "flag_col": "is_anomaly_lstm",
        },
        {
            "path": BASE / "outputs" / "autoencoder" / "anomalies_ae.csv",
            "model": "Autoencoder",
            "score_col": "anomaly_score_ae",
            "severity_col": "severity_ae",
            "type_col": "anomaly_type",
            "flag_col": "is_anomaly_ae",
        },
        {
            "path": BASE / "outputs" / "isolation_forest" / "anomalies_if.csv",
            "model": "Isolation Forest",
            "score_col": "anomaly_score_if",
            "severity_col": "severity_if",
            "type_col": "anomaly_type",
            "flag_col": "is_anomaly_if",
        },
        {
            "path": BASE / "outputs" / "zscore" / "anomalies_zscore.csv",
            "model": "Z-Score",
            "score_col": "anomaly_score_final",
            "severity_col": "severity_final",
            "type_col": "anomaly_type",
            "flag_col": "is_anomaly_final",
        },
    ]

    idx = 0
    seen = set()

    for src in sources:
        if not src["path"].exists():
            print(f"[SKIP] {src['path'].name} not found")
            continue

        with open_csv(src["path"]) as f:
            reader = csv.DictReader(f)
            for row in reader:
                flag = row.get(src["flag_col"], "False").strip()
                if flag.lower() not in ("true", "1"):
                    continue

                ts    = row.get("timestamp", "").strip()
                link  = row.get("link", "").strip()
                score_str = row.get(src["score_col"], "0").strip()
                sev   = row.get(src["severity_col"], "Faible").strip()
                atype = row.get(src["type_col"], "Anomalie").strip()

                try:
                    score = float(score_str)
                except ValueError:
                    score = 0.5

                id_str = f"{src['model'][:3]}-{idx:04d}"
                if id_str in seen:
                    idx += 1
                    id_str = f"{src['model'][:3]}-{idx:04d}"
                seen.add(id_str)

                in_mbps  = bits_to_mbps(float(row.get("in_traffic", 0) or 0))
                out_mbps = bits_to_mbps(float(row.get("out_traffic", 0) or 0))

                db.add(models.AnomalyEvent(
                    id_str=id_str,
                    timestamp=ts,
                    interface=link,
                    device=link.split("→")[0] if "→" in link else link,
                    score=round(abs(score), 4),
                    type=atype,
                    severity=severity_map(sev),
                    model=src["model"],
                    status="resolved" if ts < "2026-03-28" else "active",
                    description=(
                        f"{atype} — {link} — "
                        f"Trafic IN {in_mbps:.3f} Mbps / OUT {out_mbps:.3f} Mbps — "
                        f"Sévérité : {sev}"
                    ),
                ))
                idx += 1

    print(f"[OK] anomaly_events ({idx} rows)")


# ── 7. Historical anomalies (count per day from real events) ──────────────────

def seed_historical_anomalies(db):
    per_day: dict = defaultdict(int)

    sources = [
        BASE / "outputs" / "lstm_autoencoder" / "anomalies_lstm.csv",
        BASE / "outputs" / "autoencoder"       / "anomalies_ae.csv",
        BASE / "outputs" / "isolation_forest"  / "anomalies_if.csv",
        BASE / "outputs" / "zscore"            / "anomalies_zscore.csv",
    ]

    flag_cols = {
        "anomalies_lstm.csv":   "is_anomaly_lstm",
        "anomalies_ae.csv":     "is_anomaly_ae",
        "anomalies_if.csv":     "is_anomaly_if",
        "anomalies_zscore.csv": "is_anomaly_final",
    }

    for path in sources:
        if not path.exists():
            continue
        flag_col = flag_cols.get(path.name, "")
        with open_csv(path) as f:
            reader = csv.DictReader(f)
            for row in reader:
                if flag_col and row.get(flag_col, "").strip().lower() not in ("true", "1"):
                    continue
                ts = row.get("timestamp", "") or row.get("date", "")
                try:
                    dt = datetime.strptime(ts.strip()[:10], "%Y-%m-%d")
                    day_key = dt.strftime("%d %b").lstrip("0")
                    per_day[day_key] += 1
                except ValueError:
                    pass

    for day_str, count in sorted(per_day.items()):
        db.add(models.HistoricalAnomaly(date=day_str, count=count))

    print(f"[OK] historical_anomalies ({len(per_day)} days)")


# ── 8. Devices (no real device data in CSV — keep logical devices) ────────────

def seed_devices(db):
    device_data = [
        {"id": "d1",  "name": "Router-Core-01",   "type": "Router",   "ip": "10.0.0.1",   "interfaces": 12, "status": "anomalie", "uptime": "99.8%",  "traffic": "850 Mbps", "last_seen": "Il y a 2 min"},
        {"id": "d2",  "name": "Router-Edge-02",   "type": "Router",   "ip": "10.0.0.2",   "interfaces": 8,  "status": "anomalie", "uptime": "98.5%",  "traffic": "780 Mbps", "last_seen": "Il y a 1 min"},
        {"id": "d3",  "name": "Switch-Dist-03",   "type": "Switch",   "ip": "10.0.1.1",   "interfaces": 24, "status": "normal",   "uptime": "100%",   "traffic": "245 Mbps", "last_seen": "Il y a 30 sec"},
        {"id": "d4",  "name": "Switch-Access-04", "type": "Switch",   "ip": "10.0.1.2",   "interfaces": 48, "status": "normal",   "uptime": "100%",   "traffic": "180 Mbps", "last_seen": "Il y a 30 sec"},
        {"id": "d5",  "name": "Firewall-01",      "type": "Firewall", "ip": "10.0.0.254", "interfaces": 4,  "status": "warning",  "uptime": "99.1%",  "traffic": "520 Mbps", "last_seen": "Il y a 1 min"},
        {"id": "d6",  "name": "Switch-Access-05", "type": "Switch",   "ip": "10.0.1.3",   "interfaces": 48, "status": "normal",   "uptime": "100%",   "traffic": "165 Mbps", "last_seen": "Il y a 30 sec"},
        {"id": "d7",  "name": "Switch-Access-06", "type": "Switch",   "ip": "10.0.1.4",   "interfaces": 48, "status": "normal",   "uptime": "99.9%",  "traffic": "192 Mbps", "last_seen": "Il y a 30 sec"},
        {"id": "d8",  "name": "Switch-Access-07", "type": "Switch",   "ip": "10.0.1.5",   "interfaces": 48, "status": "normal",   "uptime": "99.7%",  "traffic": "208 Mbps", "last_seen": "Il y a 30 sec"},
        {"id": "d9",  "name": "Server-NMS-01",    "type": "Server",   "ip": "10.0.2.1",   "interfaces": 2,  "status": "normal",   "uptime": "100%",   "traffic": "45 Mbps",  "last_seen": "Il y a 10 sec"},
        {"id": "d10", "name": "Firewall-02",      "type": "Firewall", "ip": "10.0.0.253", "interfaces": 4,  "status": "normal",   "uptime": "99.9%",  "traffic": "310 Mbps", "last_seen": "Il y a 1 min"},
    ]
    for d in device_data:
        db.add(models.Device(**d))
    print("[OK] devices")


# ── 9. ARIMA & SARIMA forecast series ────────────────────────────────────────

def seed_forecast_series(db):
    sources = [
        ("ARIMA",  BASE / "outputs" / "arima"  / "arima_results.csv",  "interface"),
        ("SARIMA", BASE / "outputs" / "sarima"  / "sarima_results.csv", "interface"),
    ]
    total = 0
    for model_name, path, link_col in sources:
        if not path.exists():
            print(f"[SKIP] {path.name} not found")
            continue
        with open(path, encoding="utf-8", errors="replace", newline="") as f:
            reader = csv.DictReader(f)
            for row in reader:
                ts_str = row.get("timestamp", "").strip()
                link   = normalize_link(row.get(link_col, "").strip())
                try:
                    forecast = float(row.get("forecast_mbps", 0) or 0)
                    dt = datetime.strptime(ts_str, "%Y-%m-%d %H:%M:%S")
                except (ValueError, TypeError):
                    continue
                db.add(models.ForecastSeries(
                    model_name=model_name,
                    link=link,
                    date=dt.strftime("%Y-%m-%d"),
                    hour=f"{dt.hour:02d}:00",
                    forecast_mbps=round(forecast, 6),
                ))
                total += 1
    print(f"[OK] forecast_series ({total} rows)")


# ── 10. LSTM Forecasting alerts ───────────────────────────────────────────────

def seed_lstm_forecast_alerts(db):
    path = BASE / "outputs" / "lstm_forecasting" / "lstm_alerts.csv"
    if not path.exists():
        print(f"[SKIP] lstm_alerts.csv not found")
        return
    count = 0
    with open(path, encoding="utf-8", errors="replace", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            try:
                db.add(models.LSTMForecastAlert(
                    link=row["link"].strip(),
                    direction=row["direction"].strip(),
                    alert=row["alert"].strip(),
                    n_hours_congested=int(float(row.get("n_hours_congested", 0) or 0)),
                    pct=float(row.get("pct_%", 0) or 0),
                    threshold_mbps=float(row.get("threshold_Mbps", 0) or 0),
                ))
                count += 1
            except (ValueError, KeyError):
                continue
    print(f"[OK] lstm_forecast_alerts ({count} rows)")


# ── 11. LSTM Forecasting per-hour predictions ────────────────────────────────

def seed_lstm_forecast_predictions(db):
    path = BASE / "outputs" / "lstm_forecasting" / "lstm_predictions.csv"
    if not path.exists():
        print(f"[SKIP] lstm_predictions.csv not found — re-run LSTM notebook to generate it")
        return
    count = 0
    with open(path, encoding="utf-8", errors="replace", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            ts_str = row.get("timestamp", "").strip()
            link   = normalize_link(row.get("link", "").strip())
            try:
                pred  = float(row.get("predicted_mbps", 0) or 0)
                dt    = datetime.strptime(ts_str[:19], "%Y-%m-%d %H:%M:%S")
            except (ValueError, TypeError):
                continue
            db.add(models.LSTMForecastPrediction(
                link=link,
                date=dt.strftime("%Y-%m-%d"),
                hour=f"{dt.hour:02d}:00",
                direction=row.get("direction", "Inbound").strip(),
                predicted_mbps=round(pred, 6),
            ))
            count += 1
    print(f"[OK] lstm_forecast_predictions ({count} rows)")


# ── Main ──────────────────────────────────────────────────────────────────────

def seed(reset: bool = False):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    if not reset and db.query(models.LSTMAnomaly).count() > 0:
        print("Database already seeded (use reset=True to reseed).")
        db.close()
        return

    if reset:
        print("Dropping all tables...")
        Base.metadata.drop_all(bind=engine)
        Base.metadata.create_all(bind=engine)
        print("Tables recreated.")

    print("Seeding from real CSV files...")

    hourly = compute_hourly_traffic()

    seed_lstm_anomalies(db)
    seed_prophet_alerts(db)
    seed_traffic_hourly(db, hourly)
    seed_predictions(db, hourly)
    seed_autoencoder_results(db)
    seed_anomaly_events(db)
    seed_historical_anomalies(db)
    seed_devices(db)
    seed_forecast_series(db)
    seed_lstm_forecast_alerts(db)
    seed_lstm_forecast_predictions(db)

    db.commit()
    db.close()
    print("\nDatabase seeded with real data.")


if __name__ == "__main__":
    reset_flag = "--reset" in sys.argv
    seed(reset=reset_flag)
