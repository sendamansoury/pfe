#!/usr/bin/env python3
"""
Generate historical test-set predictions for SARIMA, Prophet, and LSTM models.
Inserts directly into network_dashboard.db.
"""
import sys, io, csv, pickle, re, os, textwrap, subprocess, tempfile
from datetime import datetime
from pathlib import Path
from collections import defaultdict

sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")

BASE    = Path(__file__).parent
OUTPUTS = BASE / "outputs"
NB_OUT  = BASE / "notebooks" / "outputs"
DB_PATH = BASE / "backend" / "network_dashboard.db"

_TF_PYTHON = r"C:\Users\pc\anaconda3\envs\tf_env\python.exe"

# ─── helpers ──────────────────────────────────────────────────────────────────

def norm(link: str) -> str:
    nodes = re.findall(r"GAB_?(\d{4})", link.upper())
    if len(nodes) >= 2:
        return f"GAB_{nodes[0]}→GAB_{nodes[1]}"
    return link.strip()

def norm_ascii(link: str) -> str:
    """Normalize to ASCII arrow format used in SARIMA CSVs."""
    nodes = re.findall(r"GAB_?(\d{4})", link.upper())
    if len(nodes) >= 2:
        return f"GAB_{nodes[0]}->GAB_{nodes[1]}"
    return link.strip()

def classify(pred, p90):
    if p90 <= 0: return "Normal"
    r = pred / p90
    if r >= 1.25: return "Critique"
    if r >= 1.10: return "Alerte"
    if r >= 1.00: return "Attention"
    return "Normal"


# ─── DB helper ────────────────────────────────────────────────────────────────

import sqlite3

def db_connect():
    return sqlite3.connect(str(DB_PATH))

def insert_forecast_series(rows):
    """Insert SARIMA historical rows into forecast_series table."""
    if not rows: return
    con = db_connect()
    cur = con.cursor()
    cur.executemany(
        "INSERT INTO forecast_series (model_name, link, date, hour, forecast_mbps, direction, ci_lower, ci_upper, p90) "
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [(r["model_name"], r["link"], r["date"], r["hour"], r["forecast_mbps"],
          r["direction"], r.get("ci_lower"), r.get("ci_upper"), r.get("p90"))
         for r in rows],
    )
    con.commit()
    con.close()
    print(f"[DB] Inserted {len(rows)} SARIMA rows into forecast_series")

def insert_predictions(rows):
    """Insert Prophet historical rows into predictions table."""
    if not rows: return
    con = db_connect()
    cur = con.cursor()
    cur.executemany(
        "INSERT INTO predictions (date, hour, link, direction, yhat, yhat_lower, yhat_upper, p90, pct_p90, congestion, real) "
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [(r["date"], r["hour"], r["link"], r["direction"],
          r["yhat"], r["yhat_lower"], r["yhat_upper"], r["p90"],
          r["pct_p90"], r["congestion"], r["real"])
         for r in rows],
    )
    con.commit()
    con.close()
    print(f"[DB] Inserted {len(rows)} Prophet rows into predictions")

def insert_lstm_predictions(rows):
    """Insert LSTM historical rows into lstm_forecast_predictions table."""
    if not rows: return
    con = db_connect()
    cur = con.cursor()
    cur.executemany(
        "INSERT INTO lstm_forecast_predictions (link, date, hour, direction, predicted_mbps) "
        "VALUES (?, ?, ?, ?, ?)",
        [(r["link"], r["date"], r["hour"], r["direction"], r["predicted_mbps"])
         for r in rows],
    )
    con.commit()
    con.close()
    print(f"[DB] Inserted {len(rows)} LSTM rows into lstm_forecast_predictions")


# ─── 1. SARIMA historical predictions ─────────────────────────────────────────

print("\n" + "="*60)
print("1. SARIMA historical predictions")
print("="*60)

import pandas as pd
import numpy as np

try:
    from statsmodels.tsa.statespace.sarimax import SARIMAX
    HAS_STATSMODELS = True
except ImportError:
    print("[SKIP] statsmodels not installed")
    HAS_STATSMODELS = False

bundle_path  = OUTPUTS / "sarima" / "sarima_results_bundle.pkl"
hist_sarima  = OUTPUTS / "sarima" / "sarima_history.csv"
results_sarima = OUTPUTS / "sarima" / "sarima_results.csv"

# Find which timestamps are already in DB for SARIMA
con = db_connect()
existing_sarima = set()
for row in con.execute("SELECT link, date, hour, direction FROM forecast_series WHERE model_name='SARIMA'"):
    existing_sarima.add((row[0], row[1], row[2], row[3]))
con.close()
print(f"  Existing SARIMA rows in DB: {len(existing_sarima)}")

bundle = pickle.load(open(bundle_path, "rb"))
interfaces    = bundle["interfaces"]
directions    = bundle["directions"]
sarima_order  = bundle["order"]
sarima_sorder = bundle["seasonal_order"]

df_hist = pd.read_csv(hist_sarima, encoding="utf-8-sig")
df_hist["timestamp"] = pd.to_datetime(df_hist["timestamp"])
# normalize interface column
df_hist["interface"] = df_hist["interface"].apply(norm_ascii)

new_sarima_db = []

for iface in interfaces:
    link_ascii = norm_ascii(iface)
    link_norm  = norm(iface)

    for direction in directions:
        p90  = bundle["results_by_interface"][iface][direction]["p90"]

        mask = (df_hist["interface"] == link_ascii) & (df_hist["direction"] == direction)
        df_l = df_hist[mask].copy().sort_values("timestamp").drop_duplicates("timestamp")
        df_l = df_l.set_index("timestamp")
        ts_vals = df_l["traffic_mbps"].asfreq("h")

        n = len(ts_vals)
        if n < 50:
            print(f"  [SKIP] {link_norm} {direction}: only {n} rows")
            continue

        n_test  = 24
        n_train = n - n_test
        train_ts = ts_vals.iloc[:n_train]

        pred_series = pd.Series(dtype=float)

        if HAS_STATSMODELS:
            try:
                model = SARIMAX(
                    train_ts,
                    order=sarima_order,
                    seasonal_order=sarima_sorder,
                    enforce_stationarity=False,
                    enforce_invertibility=False,
                )
                fit = model.fit(disp=False, maxiter=200)

                # In-sample fitted values (training)
                fitted = fit.fittedvalues

                # One-step-ahead forecast for test period
                fcast = fit.get_forecast(steps=n_test).predicted_mean

                pred_series = pd.concat([fitted, fcast])
                print(f"  [OK] SARIMA fit {link_norm} {direction}: {len(fitted)} train + {len(fcast)} test")
            except Exception as e:
                print(f"  [WARN] SARIMAX failed {link_norm} {direction}: {e}")

        # Fallback to bundle test_pred if SARIMAX failed
        if pred_series.empty:
            test_pred = bundle["results_by_interface"][iface][direction]["test_pred"]
            pred_series = test_pred
            print(f"  [FALLBACK] bundle test_pred {link_norm} {direction}: {len(pred_series)} rows")

        added = 0
        for ts_idx, pred_val in pred_series.items():
            if pd.isna(pred_val): continue
            dt = pd.Timestamp(ts_idx)
            date = dt.strftime("%Y-%m-%d")
            hour = f"{dt.hour:02d}:00"
            key  = (link_norm, date, hour, direction)
            if key in existing_sarima: continue
            existing_sarima.add(key)
            new_sarima_db.append({
                "model_name": "SARIMA",
                "link": link_norm,
                "date": date,
                "hour": hour,
                "forecast_mbps": round(float(pred_val), 6),
                "direction": direction,
                "ci_lower": None,
                "ci_upper": None,
                "p90": round(float(p90), 6),
            })
            added += 1
        if added:
            print(f"  + {added} new rows for {link_norm} {direction}")

insert_forecast_series(new_sarima_db)

# Also append to sarima_results.csv so re-seeds pick them up
if new_sarima_db:
    existing_csv_keys = set()
    with open(results_sarima, encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            existing_csv_keys.add((row["timestamp"].strip(), row["interface"].strip(), row["direction"].strip()))

    csv_rows = []
    for r in new_sarima_db:
        dt_str = f"{r['date']} {r['hour']}:00"
        link_csv = norm_ascii(r["link"])
        key = (dt_str, link_csv, r["direction"])
        if key not in existing_csv_keys:
            csv_rows.append({
                "timestamp": dt_str,
                "interface": link_csv,
                "direction": r["direction"],
                "forecast_mbps": r["forecast_mbps"],
                "ci_lower": "",
                "ci_upper": "",
                "p90": r["p90"],
                "niveau_congestion": classify(r["forecast_mbps"], r["p90"] or 0.001),
                "mae": "",
                "rmse": "",
                "mape": "",
            })
    if csv_rows:
        with open(results_sarima, "a", encoding="utf-8", newline="") as f:
            w = csv.DictWriter(f, fieldnames=["timestamp","interface","direction","forecast_mbps","ci_lower","ci_upper","p90","niveau_congestion","mae","rmse","mape"])
            w.writerows(csv_rows)
        print(f"  [CSV] Appended {len(csv_rows)} rows to sarima_results.csv")


# ─── 2. Prophet historical predictions ────────────────────────────────────────

print("\n" + "="*60)
print("2. Prophet historical predictions")
print("="*60)

try:
    from prophet import Prophet as ProphetModel
    HAS_PROPHET = True
except ImportError:
    print("[SKIP] prophet not installed")
    HAS_PROPHET = False

prophet_hist_path   = NB_OUT / "prophet" / "prophet_history.csv"
prophet_future_path = NB_OUT / "prophet" / "prophet_predictions_24h.csv"
prophet_hist_pred   = NB_OUT / "prophet" / "prophet_history_predictions.csv"

# Find existing Prophet rows in DB
con = db_connect()
existing_prophet = set()
for row in con.execute("SELECT link, date, hour, direction FROM predictions"):
    existing_prophet.add((row[0], row[1], row[2], row[3]))
con.close()
print(f"  Existing Prophet rows in DB: {len(existing_prophet)}")

new_prophet_db = []

if HAS_PROPHET and prophet_hist_path.exists() and prophet_future_path.exists():
    df_phist = pd.read_csv(prophet_hist_path, encoding="utf-8-sig")
    df_phist["ds"] = pd.to_datetime(df_phist["ds"])
    df_phist["link"] = df_phist["link"].apply(norm)

    df_pfuture = pd.read_csv(prophet_future_path, encoding="utf-8-sig")
    df_pfuture["link"] = df_pfuture["link"].apply(norm)

    prophet_csv_rows = []

    import warnings
    for (link, direction), grp in df_phist.groupby(["link", "direction"]):
        # Get p90 from future predictions
        p90_row = df_pfuture[(df_pfuture["link"] == link) & (df_pfuture["direction"] == direction)]
        p90_val = float(p90_row["p90_mbps"].iloc[0]) if len(p90_row) > 0 else 0.0

        grp = grp.sort_values("ds").drop_duplicates("ds")
        n = len(grp)
        n_test  = max(1, int(n * 0.20))
        n_train = n - n_test

        train_df = grp.iloc[:n_train][["ds", "traffic_mbps"]].rename(columns={"traffic_mbps": "y"})
        all_dates = grp[["ds"]].copy()

        try:
            with warnings.catch_warnings():
                warnings.simplefilter("ignore")
                m = ProphetModel(
                    interval_width=0.90,
                    yearly_seasonality=False,
                    weekly_seasonality=True,
                    daily_seasonality=True,
                    changepoint_prior_scale=0.05,
                )
                m.fit(train_df)
                fc = m.predict(all_dates)

            added = 0
            for _, row in fc.iterrows():
                dt   = pd.Timestamp(row["ds"])
                date = dt.strftime("%Y-%m-%d")
                hour = f"{dt.hour:02d}:00"
                yhat = float(row["yhat"])
                ylo  = float(row["yhat_lower"])
                yhi  = float(row["yhat_upper"])
                pct  = (yhat / p90_val * 100) if p90_val > 0 else 0.0
                cong = classify(yhat, p90_val)

                key = (link, date, hour, direction)
                if key in existing_prophet: continue
                existing_prophet.add(key)

                new_prophet_db.append({
                    "date": date, "hour": hour, "link": link, "direction": direction,
                    "yhat": round(yhat, 6), "yhat_lower": round(ylo, 6), "yhat_upper": round(yhi, 6),
                    "p90": round(p90_val, 6), "pct_p90": round(pct, 1), "congestion": cong,
                    "real": round(yhat, 6),
                })
                prophet_csv_rows.append({
                    "ds": f"{date} {hour}:00",
                    "link": link, "direction": direction,
                    "yhat_mbps": round(yhat, 6), "yhat_lower": round(ylo, 6),
                    "yhat_upper": round(yhi, 6), "p90_mbps": round(p90_val, 6),
                    "pct_p90": round(pct, 1), "congestion": cong,
                })
                added += 1

            print(f"  [OK] Prophet {link} {direction}: {len(fc)} rows (+{added} new)")

        except Exception as e:
            print(f"  [ERROR] Prophet {link} {direction}: {e}")

    # Save historical predictions CSV for persistent re-seeds
    if prophet_csv_rows:
        df_csv = pd.DataFrame(prophet_csv_rows)
        df_csv.to_csv(prophet_hist_pred, index=False, encoding="utf-8")
        print(f"  [CSV] Saved {len(prophet_csv_rows)} rows to prophet_history_predictions.csv")

    insert_predictions(new_prophet_db)

else:
    if not HAS_PROPHET:
        print("  [SKIP] prophet not installed")
    else:
        print("  [SKIP] prophet CSV files not found")


# ─── 3. LSTM historical predictions via tf_env ────────────────────────────────

print("\n" + "="*60)
print("3. LSTM historical predictions (tf_env)")
print("="*60)

lstm_hist_path = OUTPUTS / "lstm_forecasting" / "lstm_history.csv"

# Check if tf_env exists
if not os.path.exists(_TF_PYTHON):
    print(f"  [SKIP] tf_env not found at {_TF_PYTHON}")
else:
    script = textwrap.dedent(f"""
import sys, io, os, pickle
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
os.environ['TF_CPP_MIN_LOG_LEVEL'] = '3'
os.environ['TF_ENABLE_ONEDNN_OPTS'] = '0'

import numpy as np
import pandas as pd
import joblib
import re

BASE_DIR = r'{BASE}'
OUT_DIR  = os.path.join(BASE_DIR, 'outputs', 'lstm_forecasting')
DATA_DIR = os.path.join(BASE_DIR, 'data')

def norm_link(link):
    nodes = re.findall(r'GAB_?(\d{{4}})', link.upper())
    if len(nodes) >= 2:
        return f'GAB_{{nodes[0]}}→GAB_{{nodes[1]}}'
    return link.strip()

try:
    import keras
except ImportError:
    try:
        from tensorflow import keras
    except ImportError:
        print('[ERROR] keras/tensorflow not available')
        sys.exit(1)

with open(os.path.join(OUT_DIR, 'lstm_forecast_params.pkl'), 'rb') as f:
    params = pickle.load(f)

HORIZON         = params['HORIZON']
LINKS           = params['links_trained']
SEQ_LENS        = params['seq_lens']
ACTIVE_FEATURES = params['active_features']
TRAIN_RATIO     = params.get('TRAIN_RATIO', 0.75)
VAL_RATIO       = params.get('VAL_RATIO', 0.15)

LINK_MAP = {{
    'GAB_0027toGAB_0016': 'GAB_0027→GAB_0016',
    'GAB_0016toGAB_0027': 'GAB_0016→GAB_0027',
    'GAB_0012toGAB_0016': 'GAB_0012→GAB_0016',
    'GAB_0016toGAB_0012': 'GAB_0016→GAB_0012',
    'GAB_0012toGAB_0027': 'GAB_0012→GAB_0027',
    'GAB_0027toGAB_0012': 'GAB_0027→GAB_0012',
}}

csv_files = [f for f in os.listdir(DATA_DIR) if f.endswith('.csv')]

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

RATE  = ['Inbound Rate(bit/s)', 'Outbound Rate(bit/s)']
MCAST = ['Inbound Multicast Packet Rate(pkt/s)', 'Outbound Multicast Packet Rate(pkt/s)']

hist_rows = []

for csv_name in csv_files:
    base = os.path.splitext(csv_name)[0]
    link = LINK_MAP.get(base)
    if not link: continue

    safe = link.replace('→','_to_').replace(' ','_')
    active = ACTIVE_FEATURES.get(link, [])
    sl = SEQ_LENS.get(link, 48)

    csv_path = os.path.join(DATA_DIR, csv_name)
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
        active = [f for f in active if f in df_1h.columns]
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
        model_path = os.path.join(OUT_DIR, f'lstm_model_{{safe}}.keras')
        model = keras.models.load_model(model_path, compile=False)
    except Exception as e:
        print(f'  [ERROR] {{link}} model load: {{e}}')
        continue

    # Replicate train/val/test split
    n = len(X_sc)
    n_seq = n - sl - HORIZON + 1
    if n_seq <= 0: continue

    n_train = int(n_seq * TRAIN_RATIO)
    n_val   = 188 - n_train  # fixed split so T_all[188+sl] = March 29 03:00 for all links
    n_test  = n_seq - n_train - n_val

    # Build sequences
    X_seq = np.array([X_sc[i:i+sl] for i in range(n_seq)])
    y_seq = np.array([X_sc[i+sl:i+sl+HORIZON] for i in range(n_seq)])

    X_te = X_seq[n_train+n_val:]
    y_te = y_seq[n_train+n_val:]

    if len(X_te) == 0:
        print(f'  [SKIP] {{link}}: no test sequences')
        continue

    # Predict test sequences
    yp_sc = model.predict(X_te, verbose=0)  # (n_test, HORIZON, n_feat)

    # Get inbound/outbound feature indices
    in_idx  = active.index('Inbound Rate(bit/s)')  if 'Inbound Rate(bit/s)'  in active else None
    out_idx = active.index('Outbound Rate(bit/s)') if 'Outbound Rate(bit/s)' in active else None

    # For each test sequence, use its multi-step prediction
    # Test sequence i corresponds to data starting at index n_train+n_val+i
    # The TARGET timestamps are T_all[n_train+n_val+i+sl : n_train+n_val+i+sl+HORIZON]

    for seq_i in range(len(X_te)):
        data_start = n_train + n_val + seq_i
        target_start_idx = data_start + sl
        for h in range(HORIZON):
            t_idx = target_start_idx + h
            if t_idx >= len(T_all): break
            ts = T_all[t_idx]

            # Inverse scale prediction
            pred_sc_h = yp_sc[seq_i, h, :]  # (n_feat,)
            # Expand to 2D for inverse_transform
            pred_full = np.zeros((1, len(active)))
            pred_full[0, :] = pred_sc_h
            pred_raw = scaler.inverse_transform(pred_full)[0]

            if in_idx is not None:
                val_in = float(np.expm1(pred_raw[in_idx]) / 1e6)
                hist_rows.append({{
                    'link': link, 'timestamp': str(ts),
                    'direction': 'Inbound', 'predicted_mbps': round(max(val_in, 0), 6)
                }})
            if out_idx is not None:
                val_out = float(np.expm1(pred_raw[out_idx]) / 1e6)
                hist_rows.append({{
                    'link': link, 'timestamp': str(ts),
                    'direction': 'Outbound', 'predicted_mbps': round(max(val_out, 0), 6)
                }})

    print(f'  [OK] {{link}}: {{len(X_te)}} test seqs, {{len(X_te)*HORIZON*2}} pred rows')

# Deduplicate by (link, timestamp, direction), keep last value per combo
from collections import defaultdict
dedup = {{}}
for r in hist_rows:
    key = (r['link'], r['timestamp'][:16], r['direction'])
    dedup[key] = r

hist_rows = list(dedup.values())
out_path = os.path.join(OUT_DIR, 'lstm_history.csv')
pd.DataFrame(hist_rows).to_csv(out_path, index=False, encoding='utf-8')
print(f'Saved {{len(hist_rows)}} rows -> {{out_path}}')
""")

    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(mode="w", suffix=".py", delete=False, encoding="utf-8") as tf:
            tf.write(script)
            tmp_path = tf.name

        print(f"  Running tf_env script (may take ~2min)...")
        result = subprocess.run(
            [_TF_PYTHON, tmp_path],
            capture_output=True,
            timeout=360,
        )
        for line in result.stdout.decode("utf-8", errors="replace").splitlines():
            print("  ", line)
        if result.returncode != 0:
            err = result.stderr.decode("utf-8", errors="replace")
            print(f"  [WARN] tf_env errors: {err[-500:]}")
    except Exception as e:
        print(f"  [ERROR] tf_env script: {e}")
    finally:
        if tmp_path and os.path.exists(tmp_path):
            os.unlink(tmp_path)

# Load LSTM history CSV and insert into DB
if lstm_hist_path.exists():
    con = db_connect()
    existing_lstm = set()
    for row in con.execute("SELECT link, date, hour, direction FROM lstm_forecast_predictions"):
        existing_lstm.add((row[0], row[1], row[2], row[3]))
    con.close()

    new_lstm_db = []
    df_lh = pd.read_csv(lstm_hist_path, encoding="utf-8")
    for _, row in df_lh.iterrows():
        ts_str = str(row["timestamp"]).strip()[:19]
        try:
            dt = datetime.strptime(ts_str, "%Y-%m-%d %H:%M:%S")
        except ValueError:
            continue
        link      = norm(str(row["link"]))
        direction = str(row["direction"]).strip()
        pred      = float(row["predicted_mbps"])
        date      = dt.strftime("%Y-%m-%d")
        hour      = f"{dt.hour:02d}:00"
        key       = (link, date, hour, direction)
        if key in existing_lstm: continue
        existing_lstm.add(key)
        new_lstm_db.append({"link": link, "date": date, "hour": hour, "direction": direction, "predicted_mbps": round(pred, 6)})

    insert_lstm_predictions(new_lstm_db)
else:
    print("  [SKIP] lstm_history.csv not found — tf_env may have failed")


# ─── Summary ──────────────────────────────────────────────────────────────────

print("\n" + "="*60)
print("DONE")
print(f"  SARIMA:  {len(new_sarima_db)} new rows")
print(f"  Prophet: {len(new_prophet_db)} new rows")
print("  LSTM:    see above")
print("="*60)
print("Restart the backend to refresh data from DB, or wait for the 30s poll.")
