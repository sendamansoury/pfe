import json

with open('notebooks/prophet_v3_fixed (1).ipynb', encoding='utf-8') as f:
    nb = json.load(f)

new_source = r"""# ══════════════════════════════════════════════════════════════════
# 4b. ENTRAÎNEMENT FINAL — Inbound & Outbound
# ══════════════════════════════════════════════════════════════════

results = {}
DIRECTIONS = ['Inbound', 'Outbound']

for link in LINKS:
    print(f"\n{'='*62}\n  ⚙️  {link}\n{'='*62}")
    results[link] = {}

    best_p = best_params_per_link[link]
    cps    = best_p['changepoint_prior_scale']
    sps    = best_p['seasonality_prior_scale']

    for direction in DIRECTIONS:
        print(f"  ── {direction} ...")

        grp_h = prepare_link_df(link, direction=direction)
        n     = len(grp_h)
        p90   = np.percentile(grp_h['y'], 90)

        split_idx = int(n * 0.80)
        train     = grp_h.iloc[:split_idx].copy()
        test      = grp_h.iloc[split_idx:].copy()
        n_train   = len(train)
        n_test    = len(test)

        m = build_prophet(cps, sps)
        m.fit(train)

        future_hist = m.make_future_dataframe(periods=n_test, freq='H')
        future_hist = add_temporal_features(future_hist)
        fc_hist     = m.predict(future_hist)

        fc_test_final = fc_hist.tail(n_test).reset_index(drop=True)
        y_test_reset  = test['y'].reset_index(drop=True)
        min_len       = min(len(fc_test_final), len(y_test_reset))

        if min_len > 0:
            y_true          = y_test_reset.values[:min_len]
            y_pred          = fc_test_final['yhat'].values[:min_len]
            mae, rmse, mape = compute_metrics(y_true, y_pred)
            print(f"     MAE={mae:.4f} Mbps  RMSE={rmse:.4f} Mbps  MAPE={mape:.1f}%")
        else:
            mae = rmse = mape = np.nan

        future_dates = pd.date_range(start=GLOBAL_FORECAST_START,
                                     periods=FORECAST_HOURS, freq='H')
        df_fut = pd.DataFrame({'ds': future_dates})
        df_fut = add_temporal_features(df_fut)
        fc_future = m.predict(df_fut).copy()

        for col in ['yhat', 'yhat_lower', 'yhat_upper']:
            fc_future[col] = fc_future[col].clip(lower=0)

        cong_levels, cong_ratios = [], []
        for v in fc_future['yhat']:
            lvl, ratio = classify_congestion(v, p90)
            cong_levels.append(lvl)
            cong_ratios.append(ratio)
        fc_future['congestion'] = cong_levels
        fc_future['ratio_p90']  = cong_ratios

        results[link][direction] = {
            'model':     m,
            'train':     train,
            'test':      test,
            'fc_hist':   fc_hist,
            'fc_future': fc_future,
            'p90':       p90,
            'mae':       mae,
            'rmse':      rmse,
            'mape':      mape,
            'grp_h':     grp_h,
            'best_cps':  cps,
            'best_sps':  sps,
            'n_train':   n_train,
            'n_test':    n_test,
        }

        cnt  = {l: cong_levels.count(l) for l in CONG_COLORS}
        flag = ('🚨' if cnt['Critique']  > 0 else
                '🔴' if cnt['Alerte']    > 0 else
                '🟡' if cnt['Attention'] > 0 else '🟢')
        print(f"     P90={p90:.4f} Mbps | {flag} "
              f"Normal:{cnt['Normal']}h  "
              f"Attention:{cnt['Attention']}h  "
              f"Alerte:{cnt['Alerte']}h  "
              f"Critique:{cnt['Critique']}h")

# ── Tableau métriques ──────────────────────────────────────────────
metrics_rows = []
for link in LINKS:
    for direction in DIRECTIONS:
        r = results[link][direction]
        metrics_rows.append({
            'Liaison':    link,
            'Direction':  direction,
            'MAE (Mbps)': round(r['mae'],  4),
            'RMSE (Mbps)':round(r['rmse'], 4),
            'MAPE (%)':   round(r['mape'], 1),
            'P90 (Mbps)': round(r['p90'],  4),
        })
df_final_metrics = pd.DataFrame(metrics_rows)
display(df_final_metrics.style
    .set_caption('📊 Métriques Finales — Inbound & Outbound')
    .set_properties(**{'text-align': 'center', 'font-size': '12px'})
)
print("\n✅ Entraînement terminé — Inbound + Outbound pour toutes les liaisons")
"""

nb['cells'][9]['source'] = new_source
nb['cells'][9]['outputs'] = []
nb['cells'][9]['execution_count'] = None

with open('notebooks/prophet_v3_fixed (1).ipynb', 'w', encoding='utf-8') as f:
    json.dump(nb, f, ensure_ascii=False, indent=1)

print('Cell 10 updated successfully')
