"""Seed database from real CSV files and ML model outputs."""
import csv
import json
import os
import re
import subprocess
import sys
import textwrap
from collections import defaultdict
from datetime import datetime
from pathlib import Path

try:
    from .database import Base, SessionLocal, engine
    from . import models
except ImportError:
    from database import Base, SessionLocal, engine  # type: ignore
    import models  # type: ignore

BASE = Path(__file__).parent.parent  # project root

LINK_FILES = {
    "GAB_0012→GAB_0016": BASE / "data" / "GAB_0012toGAB_0016.csv",
    "GAB_0012→GAB_0027": BASE / "data" / "GAB_0012toGAB_0027.csv",
    "GAB_0016→GAB_0012": BASE / "data" / "GAB_0016toGAB_0012.csv",
    "GAB_0016→GAB_0027": BASE / "data" / "GAB_0016toGAB_0027.csv",
    "GAB_0027→GAB_0012": BASE / "data" / "GAB_0027toGAB_0012.csv",
    "GAB_0027→GAB_0016": BASE / "data" / "GAB_0027toGAB_0016.csv",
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
    """Legacy mapper kept for other callers — not used for anomaly severity."""
    s = s.strip().lower()
    if "critique" in s:   return "critical"
    if "modéré" in s or "modere" in s: return "high"
    if "faible" in s:     return "medium"
    return "low"


def _safe_float(v) -> float:
    try:
        return float(v or 0)
    except (ValueError, TypeError):
        return 0.0


def variation_severity(in_pct: float, out_pct: float) -> str:
    """Severity derived from % variation — returns French labels matching notebooks."""
    variation = max(abs(in_pct), abs(out_pct))
    if variation < 10:  return "Faible"
    if variation < 30:  return "Modere"
    return "Critique"


# Z-Score-specific types that cannot be re-derived from variation alone
_ZSCORE_SPECIAL = {"Bruit Z-Score", "Perte Paquets"}


def correct_anomaly_type(raw_type: str, in_pct: float, out_pct: float,
                         is_congested: bool = False, signed: bool = False) -> str:
    """Re-classify anomaly type from ACTUAL variation magnitude.

    signed=True  → AE/LSTM/IF path: in_pct/out_pct are signed (actual-mean)/mean.
                   Direction comes from sign; magnitude from absolute value.
                   Notebook direction is unreliable for these models.
    signed=False → Z-Score path: in_pct/out_pct are UNSIGNED (from CSV columns).
                   Direction comes from notebook type string (reliable for Z-Score).
    """
    t = raw_type.strip()

    # Z-Score-specific labels that can't be re-derived from variation alone
    if t in _ZSCORE_SPECIAL:
        return t

    # Congestion always wins over direction/level
    if is_congested:
        return "Congestion"

    # Determine severity level from the actual variation magnitude
    var_max = max(abs(in_pct), abs(out_pct))
    if var_max >= 30:
        suf_pic, suf_chute, suf_anom = "Critique", "Critique", "Critique"
    elif var_max >= 10:
        suf_pic, suf_chute, suf_anom = "Modere",   "Moderee",  "Moderee"
    else:
        suf_pic, suf_chute, suf_anom = "Mineur",   "Mineure",  "Mineure"

    if signed:
        # AE/LSTM/IF: direction from sign of (actual - mean)/mean — notebook unreliable
        dom = in_pct if abs(in_pct) >= abs(out_pct) else out_pct
        return f"Pic {suf_pic}" if dom > 0 else f"Chute {suf_chute}"

    # Z-Score: direction from notebook type string (reliable)
    tl = t.lower()
    if "pic"      in tl: return f"Pic {suf_pic}"
    if "chute"    in tl: return f"Chute {suf_chute}"
    if "anomalie" in tl: return f"Anomalie {suf_anom}"

    # Fallback: use signed in_pct/out_pct for direction
    dom = in_pct if abs(in_pct) >= abs(out_pct) else out_pct
    return f"Pic {suf_pic}" if dom > 0 else f"Chute {suf_chute}"


def severity_from_type(atype: str, in_pct: float = 0, out_pct: float = 0) -> str:
    """Derive French severity from anomaly type, matching notebook classification logic."""
    if "Critique" in atype or atype in ("Congestion", "Perte Paquets"):
        return "Critique"
    if "Moderee" in atype or "Modere" in atype:
        return "Modere"
    if "Mineure" in atype or "Mineur" in atype:
        return "Faible"
    return variation_severity(in_pct, out_pct)


def parse_statut(s: str) -> str:
    s = s.upper()
    if "URGENCE" in s or "CRITIQUE" in s: return "URGENCE"
    if "ALERTE" in s:    return "ALERTE"
    if "ATTENTION" in s: return "ATTENTION"
    return "NORMAL"


def open_csv(path: Path):
    return open(path, encoding="utf-8-sig", errors="replace", newline="")


def normalize_link(link: str) -> str:
    """Normalize any arrow format to 'GAB_0012→GAB_0016'."""
    # Find all GAB node numbers
    nodes = re.findall(r'GAB_?(\d{4})', link.upper())
    if len(nodes) >= 2:
        return f"GAB_{nodes[0]}→GAB_{nodes[1]}"
    return link.strip()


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
    path = BASE / "notebooks" / "outputs" / "prophet" / "prophet_rapport_alertes.csv"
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
                h_legere=int(row.get("H Légère") or row.get("H Legere") or 0),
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

def _hourly_from_api_traffic_json() -> dict:
    """
    Fallback: api_traffic.json at project root — same row shape as GET /api/traffic
    (export snapshot when CSV pipeline is not available).
    """
    json_path = BASE / "api_traffic.json"
    if not json_path.exists():
        return {}
    try:
        with open(json_path, encoding="utf-8") as f:
            rows = json.load(f)
    except (json.JSONDecodeError, OSError) as e:
        print(f"[WARN] api_traffic.json unreadable: {e}")
        return {}
    if not isinstance(rows, list):
        return {}
    result: dict = {}
    for row in rows:
        if not isinstance(row, dict):
            continue
        link = normalize_link(str(row.get("link", "")).strip())
        date = str(row.get("date", "")).strip()
        hour = str(row.get("hour", "")).strip()
        if not link or not date or not hour:
            continue
        key = (link, date, hour)
        try:
            result[key] = {
                "inbound_mbps": round(float(row.get("inbound_mbps") or 0), 6),
                "outbound_mbps": round(float(row.get("outbound_mbps") or 0), 6),
                "mcast_in": round(float(row.get("mcast_in") or 0), 4),
                "mcast_out": round(float(row.get("mcast_out") or 0), 4),
                "discard_in": round(float(row.get("discard_in") or 0), 4),
                "discard_out": round(float(row.get("discard_out") or 0), 4),
                "availability": round(float(row.get("availability") or 100), 2),
            }
        except (TypeError, ValueError):
            continue
    if result:
        print(f"[OK] hourly traffic from api_traffic.json ({len(result)} rows)")
    return result


def compute_hourly_traffic() -> dict:
    """
    Reads real network features from ae_results.csv (autoencoder pipeline output).
    Groups 5-min samples into hourly averages per (link, date, hour).
    in_traffic / out_traffic are in bps → converted to Mbps.
    mcast_in / mcast_out and discard_in / discard_out are in pkt/s.
    availability is in %.

    If the CSV is missing or yields no rows, loads the same data from api_traffic.json.
    """
    path = BASE / "outputs" / "autoencoder" / "ae_results.csv"
    result: dict = {}

    if path.exists():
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
                link = normalize_link(row.get("link", "").strip())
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

    if result:
        return result

    fallback = _hourly_from_api_traffic_json()
    if fallback:
        return fallback

    print(
        "[WARN] no hourly traffic: ae_results.csv missing or empty, "
        "and api_traffic.json missing or empty"
    )
    return {}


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

def seed_predictions(db):
    """
    Predictions from prophet_predictions_24h.csv (future 24h) and optionally
    prophet_history_predictions.csv (historical fitted values).
    """
    future_path = BASE / "notebooks" / "outputs" / "prophet" / "prophet_predictions_24h.csv"
    hist_path   = BASE / "notebooks" / "outputs" / "prophet" / "prophet_history_predictions.csv"

    if not future_path.exists():
        print(f"[SKIP] {future_path.name} not found")
        return

    count = 0

    # ── Historical fitted values (all rows, no 24-row limit) ─────────────────
    if hist_path.exists():
        with open_csv(hist_path) as f:
            reader = csv.DictReader(f)
            for row in reader:
                try:
                    ts         = datetime.strptime(row["ds"].strip(), "%Y-%m-%d %H:%M:%S")
                    yhat       = float(row["yhat_mbps"])
                    yhat_lower = float(row["yhat_lower"])
                    yhat_upper = float(row["yhat_upper"])
                    p90        = float(row["p90_mbps"])
                    pct_p90    = float(row["pct_p90"])
                except (ValueError, KeyError):
                    continue
                link       = normalize_link(row["link"].strip())
                direction  = row.get("direction", "Inbound").strip() or "Inbound"
                congestion = row.get("congestion", "Normal").strip()
                db.add(models.Prediction(
                    date=ts.strftime("%Y-%m-%d"),
                    hour=f"{ts.hour:02d}:00",
                    link=link,
                    direction=direction,
                    yhat=round(yhat, 6),
                    yhat_lower=round(yhat_lower, 6),
                    yhat_upper=round(yhat_upper, 6),
                    p90=round(p90, 6),
                    pct_p90=round(pct_p90, 1),
                    congestion=congestion,
                    real=round(yhat, 6),
                ))
                count += 1
        print(f"[OK] prophet_history_predictions → {count} historical rows")

    # ── Future 24h forecast (last 24 per link/direction) ─────────────────────
    buckets: dict = defaultdict(list)
    with open_csv(future_path) as f:
        reader = csv.DictReader(f)
        for row in reader:
            try:
                ts         = datetime.strptime(row["ds"].strip(), "%Y-%m-%d %H:%M:%S")
                yhat       = float(row["yhat_mbps"])
                yhat_lower = float(row["yhat_lower"])
                yhat_upper = float(row["yhat_upper"])
                p90        = float(row["p90_mbps"])
                pct_p90    = float(row["pct_p90"])
            except (ValueError, KeyError):
                continue
            link       = normalize_link(row["link"].strip())
            direction  = row.get("direction", "Inbound").strip() or "Inbound"
            congestion = row.get("congestion", "Normal").strip()
            buckets[(link, direction)].append(
                (ts, yhat, yhat_lower, yhat_upper, p90, pct_p90, congestion)
            )

    future_count = 0
    for (link, direction), entries in buckets.items():
        entries.sort(key=lambda x: x[0])
        for dt, yhat, yhat_lower, yhat_upper, p90, pct_p90, congestion in entries[-24:]:
            db.add(models.Prediction(
                date=dt.strftime("%Y-%m-%d"),
                hour=f"{dt.hour:02d}:00",
                link=link,
                direction=direction,
                yhat=round(yhat, 6),
                yhat_lower=round(yhat_lower, 6),
                yhat_upper=round(yhat_upper, 6),
                p90=round(p90, 6),
                pct_p90=round(pct_p90, 1),
                congestion=congestion,
                real=round(yhat, 6),
            ))
            future_count += 1
    count += future_count
    print(f"[OK] predictions ({count} rows total: {count - future_count} historical + {future_count} future)")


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
    # Per-source config: how to read traffic values and change-pct columns.
    # in_col / out_col  : raw traffic (bits for IF/AE/LSTM, bits/s for Z-Score)
    # in_pct / out_pct  : pre-computed % change columns (None → compute from mean)
    sources = [
        {
            # AE/LSTM/IF: variation_in/out_pct = reconstruction error (unsigned, unreliable
            # for direction AND sometimes for magnitude). Use signed (actual-mean)/mean from
            # the full results CSV for both direction and severity.
            "path":      BASE / "outputs" / "lstm_autoencoder" / "anomalies_lstm.csv",
            "full_path": BASE / "outputs" / "autoencoder" / "ae_results.csv",
            "model":     "LSTM Autoencoder",
            "score_col": "anomaly_score_lstm",
            "flag_col":  "is_anomaly_lstm",
            "type_col":  "anomaly_type",
            "in_col":    "in_traffic",
            "out_col":   "out_traffic",
            "in_pct":    None,   # signed % from (actual - link_mean) / link_mean
            "out_pct":   None,
            "signed":    True,
        },
        {
            "path":      BASE / "outputs" / "autoencoder" / "anomalies_ae.csv",
            "full_path": BASE / "outputs" / "autoencoder" / "ae_results.csv",
            "model":     "Autoencoder",
            "score_col": "anomaly_score_ae",
            "flag_col":  "is_anomaly_ae",
            "type_col":  "anomaly_type",
            "in_col":    "in_traffic",
            "out_col":   "out_traffic",
            "in_pct":    None,   # signed % from (actual - link_mean) / link_mean
            "out_pct":   None,
            "signed":    True,
        },
        {
            "path":      BASE / "outputs" / "isolation_forest" / "anomalies_if.csv",
            "full_path": BASE / "outputs" / "isolation_forest" / "if_results.csv",
            "model":     "Isolation Forest",
            "score_col": "anomaly_score_if",
            "flag_col":  "is_anomaly_if",
            "type_col":  "anomaly_type",
            "in_col":    "in_traffic",
            "out_col":   "out_traffic",
            "in_pct":    None,   # signed % from (actual - link_mean) / link_mean
            "out_pct":   None,
            "signed":    True,
        },
        {
            # Z-Score: variation_in/out_pct are pre-computed per-row deviations (unsigned).
            # Direction from notebook type string (reliable: uses drop_score/spike_score).
            "path":      BASE / "outputs" / "zscore" / "anomalies_zscore.csv",
            "model":     "Z-Score",
            "score_col": "anomaly_score_final",
            "flag_col":  "is_anomaly_final",
            "type_col":  "anomaly_type",
            "in_col":    "inbound_rate",        # bits/s — used for Mbps display only
            "out_col":   "outbound_rate",       # bits/s — used for Mbps display only
            "in_pct":    "variation_in_pct",    # unsigned % — direction from type string
            "out_pct":   "variation_out_pct",
            "signed":    False,
        },
    ]

    idx = 0
    seen: set = set()

    for src in sources:
        path = src["path"]
        if not path.exists():
            print(f"[SKIP] {path.name} not found")
            continue

        rows_raw: list = []
        with open_csv(path) as f:
            rows_raw = list(csv.DictReader(f))

        # For models with signed=True (AE/LSTM/IF): compute per-link mean from full
        # results CSV to get reliable baseline for (actual-mean)/mean signed variation.
        link_means: dict = {}
        if src["in_pct"] is None:
            from collections import defaultdict as _dd
            full_path = src.get("full_path", src["path"])
            mean_rows = rows_raw
            if full_path != src["path"] and full_path.exists():
                with open_csv(full_path) as mf:
                    mean_rows = list(csv.DictReader(mf))
            sums: dict = _dd(lambda: [0.0, 0.0, 0])
            for r in mean_rows:
                lk = normalize_link(r.get("link", "").strip())
                sums[lk][0] += _safe_float(r.get(src["in_col"],  0))
                sums[lk][1] += _safe_float(r.get(src["out_col"], 0))
                sums[lk][2] += 1
            for lk, (si, so, n) in sums.items():
                link_means[lk] = (si / max(n, 1), so / max(n, 1))

        for row in rows_raw:
            flag = row.get(src["flag_col"], "False").strip()
            if flag.lower() not in ("true", "1"):
                continue

            ts   = row.get("timestamp", "").strip()
            link = normalize_link(row.get("link", "").strip())

            try:
                score = abs(_safe_float(row.get(src["score_col"], 0)))
            except Exception:
                score = 0.5

            in_raw  = _safe_float(row.get(src["in_col"],  0))
            out_raw = _safe_float(row.get(src["out_col"], 0))
            in_mbps  = bits_to_mbps(in_raw)
            out_mbps = bits_to_mbps(out_raw)

            # Compute % variation for severity & type correction
            if src["in_pct"] is not None:
                # AE / LSTM / IF: unsigned % from CSV — direction comes from type string
                in_pct  = _safe_float(row.get(src["in_pct"],  0))
                out_pct = _safe_float(row.get(src["out_pct"], 0))
            else:
                # Z-Score: signed % computed from per-link mean (direction from sign)
                mean_in, mean_out = link_means.get(link, (1.0, 1.0))
                in_pct  = (in_raw  - mean_in)  / (abs(mean_in)  + 1e-6) * 100
                out_pct = (out_raw - mean_out) / (abs(mean_out) + 1e-6) * 100

            # Congestion flag: column present in AE/LSTM/IF CSVs
            is_cong = row.get("is_congested", "0").strip().lower() in ("true", "1")

            atype    = correct_anomaly_type(
                row.get(src["type_col"], "Anomalie").strip(), in_pct, out_pct,
                is_congested=is_cong,
                signed=src.get("signed", False),
            )
            severity = severity_from_type(atype, in_pct, out_pct)

            id_str = f"{src['model'][:3]}-{idx:04d}"
            if id_str in seen:
                idx += 1
                id_str = f"{src['model'][:3]}-{idx:04d}"
            seen.add(id_str)

            variation = max(abs(in_pct), abs(out_pct))

            db.add(models.AnomalyEvent(
                id_str=id_str,
                timestamp=ts,
                interface=link,
                device=link.split("→")[0] if "→" in link else link,
                score=round(score, 4),
                type=atype,
                severity=severity,
                model=src["model"],
                status="resolved" if ts < "2026-03-28" else "active",
                description=(
                    f"IN {in_mbps:.3f} Mbps OUT {out_mbps:.3f} Mbps — "
                    f"{atype} — {link} — "
                    f"Variation {variation:.1f}% — Sévérité : {severity}"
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


# ── 9. SARIMA history ────────────────────────────────────────────────────────

def seed_sarima_history(db):
    path = BASE / "outputs" / "sarima" / "sarima_history.csv"
    if not path.exists():
        print(f"[SKIP] sarima_history.csv not found")
        return
    count = 0
    with open(path, encoding="utf-8", errors="replace", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            link = normalize_link(row.get("interface", "").strip())
            ts   = row.get("timestamp", "").strip()
            direction = row.get("direction", "").strip() or "Inbound"
            try:
                traffic = float(row.get("traffic_mbps", 0) or 0)
            except (ValueError, TypeError):
                continue
            db.add(models.SarimaHistory(
                interface=link,
                timestamp=ts,
                direction=direction,
                traffic_mbps=round(traffic, 6),
            ))
            count += 1
    print(f"[OK] sarima_history ({count} rows)")


def seed_prophet_history(db):
    path = BASE / "notebooks" / "outputs" / "prophet" / "prophet_history.csv"
    if not path.exists():
        print("[SKIP] prophet_history.csv not found")
        return
    count = 0
    with open_csv(path) as f:
        reader = csv.DictReader(f)
        for row in reader:
            ts = row.get("ds", "").strip()
            link = normalize_link(row.get("link", "").strip())
            direction = row.get("direction", "Inbound").strip() or "Inbound"
            try:
                traffic = float(row.get("traffic_mbps", 0) or 0)
            except (ValueError, TypeError):
                continue
            db.add(models.ProphetHistory(
                interface=link,
                timestamp=ts,
                direction=direction,
                traffic_mbps=round(traffic, 6),
            ))
            count += 1
    print(f"[OK] prophet_history ({count} rows)")


# ── 10. ARIMA & SARIMA forecast series ───────────────────────────────────────

def seed_forecast_series(db):
    db.query(models.ForecastSeries).delete()
    db.commit()
    sources = [
        ("ARIMA",  BASE / "outputs" / "arima"  / "arima_results.csv",  "interface"),
        ("SARIMA", BASE / "outputs" / "sarima"  / "sarima_results.csv", "interface"),
    ]
    total = 0
    for model_name, path, link_col in sources:
        if not path.exists():
            print(f"[SKIP] {path.name} not found")
            continue
        # Keep the same timeline exported by the notebooks. ARIMA can contain
        # fitted history + future rows; SARIMA is usually a 24h future export.
        buckets: dict = defaultdict(list)
        with open(path, encoding="utf-8", errors="replace", newline="") as f:
            reader = csv.DictReader(f)
            for row in reader:
                ts_str    = row.get("timestamp", "").strip()
                link      = normalize_link(row.get(link_col, "").strip())
                direction = row.get("direction", "Inbound").strip() or "Inbound"
                try:
                    forecast = float(row.get("forecast_mbps", 0) or 0)
                    dt       = datetime.strptime(ts_str, "%Y-%m-%d %H:%M:%S")
                except (ValueError, TypeError):
                    continue
                ci_lo = row.get("ci_lower", "") or ""
                ci_hi = row.get("ci_upper", "") or ""
                p90v  = row.get("p90", "") or ""
                try:
                    ci_lower = round(float(ci_lo), 6) if ci_lo else None
                    ci_upper = round(float(ci_hi), 6) if ci_hi else None
                    p90_val  = round(float(p90v),  6) if p90v  else None
                except (ValueError, TypeError):
                    ci_lower = ci_upper = p90_val = None
                buckets[(link, direction)].append((dt, forecast, ci_lower, ci_upper, p90_val))

        model_count = 0
        for (link, direction), entries in buckets.items():
            entries.sort(key=lambda x: x[0])
            for dt, forecast, ci_lower, ci_upper, p90_val in entries:
                db.add(models.ForecastSeries(
                    model_name=model_name,
                    link=link,
                    date=dt.strftime("%Y-%m-%d"),
                    hour=f"{dt.hour:02d}:00",
                    forecast_mbps=round(forecast, 6),
                    direction=direction,
                    ci_lower=ci_lower,
                    ci_upper=ci_upper,
                    p90=p90_val,
                ))
                model_count += 1
        total += model_count
        print(f"[OK] {model_name} forecast_series ({model_count} rows)")

    print(f"[OK] forecast_series ({total} rows total)")


# ── 10. LSTM Forecasting alerts ───────────────────────────────────────────────

def seed_lstm_forecast_alerts(db):
    path = BASE / "outputs" / "lstm_forecasting" / "lstm_alerts.csv"
    if not path.exists():
        print(f"[SKIP] lstm_alerts.csv not found")
        return
    db.query(models.LSTMForecastAlert).delete()
    db.commit()
    count = 0
    with open(path, encoding="utf-8", errors="replace", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            try:
                db.add(models.LSTMForecastAlert(
                    link=normalize_link(row["link"].strip()),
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

_TF_PYTHON = r"C:\Users\pc\anaconda3\envs\tf_env\python.exe"

def _auto_generate_lstm_predictions(base_dir: Path) -> None:
    """Run prediction generation using tf_env Python (has keras installed)."""
    if not os.path.exists(_TF_PYTHON):
        print(f"[WARN] tf_env not found at {_TF_PYTHON}")
        return

    script = textwrap.dedent(f"""
import os, sys, glob, pickle
import numpy as np

os.environ['TF_CPP_MIN_LOG_LEVEL'] = '3'
os.environ['TF_ENABLE_ONEDNN_OPTS'] = '0'

BASE_DIR = r'{base_dir}'
OUT_DIR  = os.path.join(BASE_DIR, 'outputs', 'lstm_forecasting')
DATA_DIR = os.path.join(BASE_DIR, 'data')

try:
    import pandas as pd
    import joblib
    import keras
except ImportError as e:
    print('Missing dep:', e)
    sys.exit(1)

with open(os.path.join(OUT_DIR, 'lstm_forecast_params.pkl'), 'rb') as f:
    params = pickle.load(f)

HORIZON         = params['HORIZON']
LINKS           = params['links_trained']
SEQ_LENS        = params['seq_lens']
ACTIVE_FEATURES = params['active_features']

LINK_MAP = {{
    'GAB_0027toGAB_0016': 'GAB_0027→GAB_0016',
    'GAB_0016toGAB_0027': 'GAB_0016→GAB_0027',
    'GAB_0012toGAB_0016': 'GAB_0012→GAB_0016',
    'GAB_0016toGAB_0012': 'GAB_0016→GAB_0012',
    'GAB_0012toGAB_0027': 'GAB_0012→GAB_0027',
    'GAB_0027toGAB_0012': 'GAB_0027→GAB_0012',
}}

def parse_rate(val):
    if pd.isna(val): return np.nan
    s = str(val).strip().strip("'\\"")
    for sf, m in [('G',1e9),('M',1e6),('K',1e3)]:
        if s.upper().endswith(sf):
            try: return float(s[:-1])*m
            except: return np.nan
    try: return float(s)
    except: return np.nan

def detect_skip(path):
    with open(path, encoding='utf-8-sig', errors='ignore') as f:
        for i, line in enumerate(f):
            if 'Collection Time' in line: return i
    return 6

def add_temp(df):
    idx = df.index
    df['hour']        = idx.hour
    df['day_of_week'] = idx.dayofweek
    df['day_of_month']= idx.day
    df['month']       = idx.month
    df['sin_hour']    = np.sin(2*np.pi*idx.hour/24)
    df['cos_hour']    = np.cos(2*np.pi*idx.hour/24)
    df['sin_dow']     = np.sin(2*np.pi*idx.dayofweek/7)
    df['cos_dow']     = np.cos(2*np.pi*idx.dayofweek/7)
    df['sin_month']   = np.sin(2*np.pi*idx.month/12)
    df['cos_month']   = np.cos(2*np.pi*idx.month/12)
    df['is_weekend']  = (idx.dayofweek>=5).astype(int)
    df['is_ramadan']  = 0
    df['is_holiday_tn'] = 0
    return df

RATE = ['Inbound Rate(bit/s)', 'Outbound Rate(bit/s)']
MCAST= ['Inbound Multicast Packet Rate(pkt/s)', 'Outbound Multicast Packet Rate(pkt/s)']

csv_files = glob.glob(os.path.join(DATA_DIR, 'GAB_*to*.csv'))
pred_rows = []

for link in LINKS:
    safe = link.replace('→', '_to_')
    csv_path = next((f for f in csv_files if LINK_MAP.get(os.path.splitext(os.path.basename(f))[0]) == link), None)
    if not csv_path:
        print(f'  [SKIP] {{link}} no CSV')
        continue
    try:
        skip = detect_skip(csv_path)
        df = pd.read_csv(csv_path, skiprows=skip, encoding='utf-8-sig', low_memory=False)
        df.columns = [c.strip().strip("'\\"") for c in df.columns]
        tc = next((c for c in df.columns if 'Collection Time' in c), None)
        if not tc: continue
        df['timestamp'] = pd.to_datetime(df[tc].str.strip("'\\""), errors='coerce')
        df = df.dropna(subset=['timestamp']).set_index('timestamp').sort_index()
        for col in RATE:
            if col in df.columns: df[col] = df[col].apply(parse_rate)
        for col in MCAST:
            df[col] = df[col].apply(parse_rate).fillna(0.0) if col in df.columns else 0.0
        cols = [c for c in RATE+MCAST if c in df.columns]
        df_1h = df[cols].resample('1h').mean()
        df_1h = add_temp(df_1h)
        for col in RATE:
            if col in df_1h.columns:
                df_1h[col] = np.log1p(df_1h[col].clip(lower=0))
        for col in df_1h.columns:
            df_1h[col] = df_1h[col].interpolate(method='linear', limit=6).fillna(0)
        active = [f for f in ACTIVE_FEATURES[link] if f in df_1h.columns]
        X = df_1h[active].values
        T_all = df_1h.index
    except Exception as e:
        print(f'  [ERROR] {{link}} prep: {{e}}')
        continue
    try:
        scaler_path = os.path.join(OUT_DIR, f'scaler_{{safe}}.pkl')
        scaler = joblib.load(scaler_path)
        X_sc = scaler.transform(X)
    except Exception as e:
        print(f'  [ERROR] {{link}} scaler: {{e}}')
        continue
    try:
        model = keras.models.load_model(os.path.join(OUT_DIR, f'lstm_model_{{safe}}.keras'), compile=False)
        sl = SEQ_LENS.get(link, 72)
        pred_sc  = model.predict(X_sc[-sl:].reshape(1, sl, len(active)), verbose=0)[0]
        pred_raw = scaler.inverse_transform(pred_sc)
    except Exception as e:
        print(f'  [ERROR] {{link}} predict: {{e}}')
        continue
    T_future = pd.date_range(start=pd.Timestamp(T_all[-1])+pd.Timedelta('1h'), periods=HORIZON, freq='1h')
    for i, t in enumerate(T_future):
        for feat in ['Inbound Rate(bit/s)', 'Outbound Rate(bit/s)']:
            if feat in active:
                fi  = active.index(feat)
                val = float(np.expm1(pred_raw[i, fi]) / 1e6)
                pred_rows.append({{'link':link,'timestamp':str(t),'direction':'Inbound' if 'Inbound' in feat else 'Outbound','predicted_mbps':round(max(val,0),6)}})
    print(f'  [OK] {{link}}')

out_path = os.path.join(OUT_DIR, 'lstm_predictions.csv')
pd.DataFrame(pred_rows).to_csv(out_path, index=False)
print(f'Saved {{len(pred_rows)}} rows -> {{out_path}}')
""")

    print("[INFO] Generating lstm_predictions.csv via tf_env (this may take ~2min)...")
    import tempfile
    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(
            mode="w", suffix=".py", delete=False, encoding="utf-8"
        ) as tf:
            tf.write(script)
            tmp_path = tf.name

        result = subprocess.run(
            [_TF_PYTHON, tmp_path],
            capture_output=True,
            timeout=300,
        )
        stdout = result.stdout.decode("utf-8", errors="replace")
        stderr = result.stderr.decode("utf-8", errors="replace")
        for line in stdout.splitlines():
            print(" ", line)
        if result.returncode != 0:
            print("[WARN] Generation errors:", stderr[-500:] if stderr else "none")
    except Exception as e:
        print(f"[WARN] Could not auto-generate: {e}")
    finally:
        if tmp_path and os.path.exists(tmp_path):
            os.unlink(tmp_path)


def seed_lstm_forecast_predictions(db):
    future_path = BASE / "outputs" / "lstm_forecasting" / "lstm_predictions.csv"
    hist_path   = BASE / "outputs" / "lstm_forecasting" / "lstm_history.csv"

    if not future_path.exists():
        _auto_generate_lstm_predictions(BASE)
    if not future_path.exists():
        print("[SKIP] lstm_predictions.csv not found — run LSTM_Forecasting_valide.ipynb")
        return

    db.query(models.LSTMForecastPrediction).delete()
    db.commit()
    count = 0

    # ── Historical fitted values (1-step-ahead, generated by Section 13) ─────
    if hist_path.exists():
        with open(hist_path, encoding="utf-8", errors="replace", newline="") as f:
            reader = csv.DictReader(f)
            for row in reader:
                ts_str    = row.get("timestamp", "").strip()
                link      = normalize_link(row.get("link", "").strip())
                direction = row.get("direction", "Inbound").strip()
                try:
                    pred = float(row.get("predicted_mbps", 0) or 0)
                    dt   = datetime.strptime(ts_str[:19], "%Y-%m-%d %H:%M:%S")
                except (ValueError, TypeError):
                    continue
                db.add(models.LSTMForecastPrediction(
                    link=link,
                    date=dt.strftime("%Y-%m-%d"),
                    hour=f"{dt.hour:02d}:00",
                    direction=direction,
                    predicted_mbps=round(pred, 6),
                ))
                count += 1
        print(f"[OK] lstm_history → {count} historical rows")

    # ── Future 24h forecast (last 24 per link/direction from lstm_predictions) ─
    buckets: dict = defaultdict(list)
    with open(future_path, encoding="utf-8", errors="replace", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            ts_str    = row.get("timestamp", "").strip()
            link      = normalize_link(row.get("link", "").strip())
            direction = row.get("direction", "Inbound").strip()
            try:
                pred = float(row.get("predicted_mbps", 0) or 0)
                dt   = datetime.strptime(ts_str[:19], "%Y-%m-%d %H:%M:%S")
            except (ValueError, TypeError):
                continue
            buckets[(link, direction)].append((dt, pred))

    future_count = 0
    for (link, direction), entries in buckets.items():
        entries.sort(key=lambda x: x[0])
        for dt, pred in entries:  # seed ALL predictions, not just last 24
            db.add(models.LSTMForecastPrediction(
                link=link,
                date=dt.strftime("%Y-%m-%d"),
                hour=f"{dt.hour:02d}:00",
                direction=direction,
                predicted_mbps=round(pred, 6),
            ))
            future_count += 1

    count += future_count
    hist_count = count - future_count
    print(f"[OK] lstm_forecast_predictions ({count} rows: {hist_count} historical + {future_count} from csv)")


# ── 12. LSTM Forecasting metrics ─────────────────────────────────────────────

def seed_lstm_forecast_metrics(db):
    path = BASE / "outputs" / "lstm_forecasting" / "lstm_metrics.csv"
    if not path.exists():
        print("[SKIP] lstm_metrics.csv not found")
        return
    db.query(models.LSTMForecastMetric).delete()
    db.commit()
    count = 0
    with open(path, encoding="utf-8", errors="replace", newline="") as f:
        reader = csv.DictReader(f)
        for row in reader:
            feature = row.get("feature", "").strip()
            direction = "Inbound" if "Inbound" in feature else "Outbound"
            try:
                db.add(models.LSTMForecastMetric(
                    link=normalize_link(row["link"].strip()),
                    direction=direction,
                    mae_mbps=float(row.get("MAE_Mbps", 0) or 0),
                    rmse_mbps=float(row.get("RMSE_Mbps", 0) or 0),
                    mape_pct=float(row.get("MAPE_%", 0) or 0),
                ))
                count += 1
            except (ValueError, KeyError):
                continue
    print(f"[OK] lstm_forecast_metrics ({count} rows)")


# ── Main ──────────────────────────────────────────────────────────────────────

def seed(reset: bool = False):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()

    if reset:
        print("Dropping all tables...")
        Base.metadata.drop_all(bind=engine)
        Base.metadata.create_all(bind=engine)
        print("Tables recreated.")

    # Incremental seed: only populate tables that are empty
    print("Checking database tables...")
    changed = False

    if db.query(models.LSTMAnomaly).count() == 0:
        seed_lstm_anomalies(db)
        changed = True

    if db.query(models.ProphetAlert).count() == 0:
        seed_prophet_alerts(db)
        changed = True

    if db.query(models.TrafficHourly).count() == 0:
        hourly = compute_hourly_traffic()
        seed_traffic_hourly(db, hourly)
        changed = True

    if db.query(models.Prediction).count() == 0:
        seed_predictions(db)
        changed = True

    if db.query(models.AutoencoderResult).count() == 0:
        seed_autoencoder_results(db)
        changed = True

    if db.query(models.AnomalyEvent).count() == 0:
        seed_anomaly_events(db)
        changed = True

    if db.query(models.HistoricalAnomaly).count() == 0:
        seed_historical_anomalies(db)
        changed = True

    if db.query(models.Device).count() == 0:
        seed_devices(db)
        changed = True

    if db.query(models.ProphetHistory).count() == 0:
        seed_prophet_history(db)
        changed = True

    if db.query(models.SarimaHistory).count() == 0:
        seed_sarima_history(db)
        changed = True

    if db.query(models.ForecastSeries).count() == 0:
        seed_forecast_series(db)
        changed = True

    if db.query(models.LSTMForecastAlert).count() == 0:
        seed_lstm_forecast_alerts(db)
        changed = True

    if db.query(models.LSTMForecastPrediction).count() == 0:
        seed_lstm_forecast_predictions(db)
        changed = True

    if db.query(models.LSTMForecastMetric).count() == 0:
        seed_lstm_forecast_metrics(db)
        changed = True

    if changed:
        db.commit()
        print("\nDatabase seeded with real data.")
    else:
        print("Database already fully seeded.")

    db.close()


if __name__ == "__main__":
    reset_flag = "--reset" in sys.argv
    seed(reset=reset_flag)
