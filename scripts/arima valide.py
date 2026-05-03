#!/usr/bin/env python
# coding: utf-8

# In[2]:


# ============================================================
# 1. IMPORTATION DES BIBLIOTHÈQUES
# ============================================================

import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
import matplotlib.dates as mdates
import matplotlib.patches as mpatches
import seaborn as sns
import warnings
warnings.filterwarnings('ignore')

# Statistiques et modélisation
from statsmodels.tsa.arima.model import ARIMA
from statsmodels.tsa.stattools import adfuller, kpss
from statsmodels.graphics.tsaplots import plot_acf, plot_pacf
from statsmodels.tsa.seasonal import seasonal_decompose
from statsmodels.stats.diagnostic import acorr_ljungbox
from scipy import stats
import itertools

from IPython.display import display, HTML
from datetime import datetime, timedelta

# Style global
plt.style.use('dark_background')
COLORS = {
    'primary':   '#00D4FF',
    'secondary': '#FF6B6B',
    'accent':    '#FFD93D',
    'green':     '#6BCB77',
    'purple':    '#C77DFF',
    'bg':        '#0D1117',
    'panel':     '#161B22',
    'border':    '#30363D',
}
CONGESTION_COLORS = {
    'Normal':    '#6BCB77',
    'Attention': '#FFD93D',
    'Alerte':    '#FF6B6B',
    'Critique':  '#FF0040',
}

print('✅ Bibliothèques importées avec succès')
print(f'   NumPy      : {np.__version__}')
print(f'   Pandas     : {pd.__version__}')
print(f'   Statsmodels: importé')


# In[3]:


# ============================================================
# 2. CHARGEMENT ET PRÉPARATION DES DONNÉES RÉELLES
# ============================================================

import os
import glob
import pandas as pd
import numpy as np

FREQ           = '5min'
FORECAST_STEPS = 288
CSV_DIR        = r'C:\Users\pc\Desktop\project pfe'
OUTPUT_DIR     = 'outputs/arima'
os.makedirs(OUTPUT_DIR, exist_ok=True)

# --- Parsing des valeurs avec suffixes K/M/G ---
def parse_rate(val):
    if pd.isna(val):
        return None
    val = str(val).strip()
    for suffix, mult in [('G', 1e9), ('M', 1e6), ('K', 1e3)]:
        if val.endswith(suffix):
            return float(val[:-1]) * mult
    try:
        return float(val)
    except:
        return None

# --- Trouver tous les fichiers CSV de type GAB_* ---
csv_files = sorted(glob.glob(os.path.join(CSV_DIR, 'GAB_*.csv')))

if not csv_files:
    raise FileNotFoundError(f"Aucun fichier GAB_*.csv trouvé dans : {CSV_DIR}")

# --- Charger chaque fichier = une interface ---
INTERFACES = []
all_data   = {}
frames     = []

for fpath in csv_files:
    fname = os.path.splitext(os.path.basename(fpath))[0]
    parts = fname.replace('GAB_', 'GAB').split('to')
    iface = f"{parts[0]} → {parts[1]}" if len(parts) == 2 else fname

    df = pd.read_csv(fpath, skiprows=6)
    df = df.dropna(subset=['Resource Name'])
    df['Collection Time'] = pd.to_datetime(df['Collection Time'])
    df['traffic_mbps'] = df['Inbound Rate(bit/s)'].apply(parse_rate) / 1e6
    df = df.sort_values('Collection Time').set_index('Collection Time')

    INTERFACES.append(iface)
    all_data[iface] = df[['traffic_mbps']]

    temp = df[['traffic_mbps']].copy()
    temp['interface'] = iface
    frames.append(temp)

# --- Table combinée pour l'affichage ---
combined = pd.concat(frames)
combined.index.name = 'timestamp'

# --- Résumé style image souhaitée ---
t_min = combined.index.min()
t_max = combined.index.max()
pts   = len(all_data[INTERFACES[0]])

print('✅ Données chargées et structurées')
print(f'   Interfaces  : {len(INTERFACES)}')
print(f'   Période     : {t_min} → {t_max}')
print(f'   Points/iface : {pts:,}')

display(combined.head(10))


# In[4]:


# ============================================================
# 3a. VISUALISATION DU TRAFIC HISTORIQUE — TOUTES INTERFACES
# ============================================================

fig, axes = plt.subplots(3, 2, figsize=(20, 14), facecolor=COLORS['bg'])
fig.suptitle('Trafic Réseau Historique — Toutes Interfaces (données réelles)',
             fontsize=18, color='white', fontweight='bold', y=1.01)

for ax, (iface, df) in zip(axes.flatten(), all_data.items()):
    ax.set_facecolor(COLORS['panel'])
    df_hour = df['traffic_mbps'].resample('1h').mean()
    p90 = np.percentile(df['traffic_mbps'].dropna(), 90)

    ax.plot(df_hour.index, df_hour.values, color=COLORS['primary'],
            linewidth=0.9, alpha=0.85)
    ax.axhline(p90, color=COLORS['secondary'], linestyle='--',
               linewidth=1.2, label=f'P90 = {p90:.3f} Mbps')
    ax.fill_between(df_hour.index, df_hour.values, alpha=0.12, color=COLORS['primary'])

    ax.set_title(iface, color='white', fontsize=11, fontweight='bold')
    ax.set_xlabel('Date', color='gray', fontsize=8)
    ax.set_ylabel('Trafic (Mbps)', color='gray', fontsize=8)
    ax.tick_params(colors='gray', labelsize=7)
    ax.legend(fontsize=8, loc='upper right')
    ax.spines[:].set_color(COLORS['border'])
    ax.xaxis.set_major_formatter(mdates.DateFormatter('%d/%m'))
    ax.xaxis.set_major_locator(mdates.DayLocator(interval=2))
    plt.setp(ax.xaxis.get_majorticklabels(), rotation=30, ha='right')

plt.tight_layout()
plt.savefig(os.path.join(OUTPUT_DIR, 'eda_historical.png'),
            dpi=150, bbox_inches='tight', facecolor=COLORS['bg'])
plt.show()
print('✅ Visualisation historique générée')


# In[5]:


# ============================================================
# 3b. STATISTIQUES DESCRIPTIVES ET DISTRIBUTION
# ============================================================

stats_rows = []
for iface, df in all_data.items():
    s = df['traffic_mbps']
    p90 = np.percentile(s, 90)
    stats_rows.append({
        'Interface':       iface,
        'Moyenne (Mbps)':  f'{s.mean():.1f}',
        'Médiane (Mbps)':  f'{s.median():.1f}',
        'Std (Mbps)':      f'{s.std():.1f}',
        'Min (Mbps)':      f'{s.min():.1f}',
        'Max (Mbps)':      f'{s.max():.1f}',
        'P90 (Mbps)':      f'{p90:.1f}',
        'CV (%)':          f'{(s.std()/s.mean()*100):.1f}',
    })

df_stats = pd.DataFrame(stats_rows)
display(df_stats.style.set_caption('📊 Statistiques Descriptives par Interface')
        .set_properties(**{'text-align': 'center'}))

fig, axes = plt.subplots(2, 3, figsize=(18, 8), facecolor=COLORS['bg'])
fig.suptitle('Distribution du Trafic par Interface', fontsize=15,
             color='white', fontweight='bold')

for ax, (iface, df) in zip(axes.flatten(), all_data.items()):
    ax.set_facecolor(COLORS['panel'])
    s = df['traffic_mbps']
    p90 = np.percentile(s, 90)
    ax.hist(s, bins=80, color=COLORS['primary'], alpha=0.7, edgecolor='none')
    ax.axvline(p90, color=COLORS['secondary'], linestyle='--',
               linewidth=1.5, label=f'P90={p90:.0f}')
    ax.axvline(s.mean(), color=COLORS['accent'], linestyle='-.',
               linewidth=1.2, label=f'Moy={s.mean():.0f}')
    ax.set_title(iface.split('→')[0].strip(), color='white', fontsize=10)
    ax.legend(fontsize=8)
    ax.tick_params(colors='gray')
    ax.spines[:].set_color(COLORS['border'])

plt.tight_layout()
plt.savefig(os.path.join(OUTPUT_DIR, 'distribution_trafic.png'),
            dpi=150, bbox_inches='tight', facecolor=COLORS['bg'])
plt.show()
print('✅ Analyse exploratoire terminée')


# In[6]:


# ============================================================
# 4a. TEST DE STATIONNARITÉ (ADF + KPSS)
# ============================================================
import warnings
warnings.filterwarnings("ignore")
def test_stationarity(series, name='Série'):
    """Effectue les tests ADF et KPSS et retourne un rapport."""
    series = series.dropna()

    adf_result = adfuller(series, autolag='AIC')
    adf_stat, adf_pval = adf_result[0], adf_result[1]
    adf_stationary = adf_pval < 0.05

    kpss_result = kpss(series, regression='c', nlags='auto')
    kpss_stat, kpss_pval = kpss_result[0], kpss_result[1]
    kpss_stationary = kpss_pval > 0.05

    print(f"\n{'='*55}")
    print(f'  Tests de Stationnarité — {name}')
    print(f"{'='*55}")
    print(f"  ADF  : stat={adf_stat:.4f}  p-value={adf_pval:.4f}  "
          f"→ {'✅ Stationnaire' if adf_stationary else '❌ Non-Stationnaire'}")
    print(f"  KPSS : stat={kpss_stat:.4f}  p-value={kpss_pval:.4f}  "
          f"→ {'✅ Stationnaire' if kpss_stationary else '❌ Non-Stationnaire'}")

    is_stationary = adf_stationary and kpss_stationary
    verdict = '✅ STATIONNAIRE' if is_stationary else '⚠️  NON-STATIONNAIRE → Différenciation (d=1) recommandée'
    print(f'  Verdict : {verdict}')
    return is_stationary, adf_pval, kpss_pval

stationarity_results = {}
for iface, df in all_data.items():
    series_1h = df['traffic_mbps'].resample('1h').mean().dropna()
    is_stat, adf_p, kpss_p = test_stationarity(series_1h, name=iface)
    stationarity_results[iface] = {'stationary': is_stat, 'adf_p': adf_p, 'kpss_p': kpss_p}


# In[7]:


# ============================================================
# 4b. DIFFÉRENCIATION ET ANALYSE ACF / PACF  (ARIMA — sans diff saisonnière)
# ============================================================

iface_demo  = INTERFACES[0]
series_orig = all_data[iface_demo]['traffic_mbps'].resample('1h').mean().dropna()

# Différenciation d'ordre 1 uniquement
series_diff1 = series_orig.diff().dropna()
series_diff2 = series_diff1.diff().dropna()

fig, axes = plt.subplots(3, 2, figsize=(18, 14), facecolor=COLORS['bg'])
fig.suptitle(f'ACF & PACF — {iface_demo} (ARIMA)', fontsize=14,
             color='white', fontweight='bold')

series_list = [
    (series_orig,   'Série Originale'),
    (series_diff1,  'Série Différenciée — Ordre 1 (d=1)'),
    (series_diff2,  'Série Différenciée — Ordre 2 (d=2)'),
]
for i, (s, title) in enumerate(series_list):
    for j, (func, label) in enumerate([(plot_acf, 'ACF'), (plot_pacf, 'PACF')]):
        ax = axes[i][j]
        ax.set_facecolor(COLORS['panel'])
        func(s, ax=ax, lags=min(40, len(s)//2 - 1), color=COLORS['primary'], alpha=0.05)
        ax.set_title(f'{label} — {title}', color='white', fontsize=9)
        ax.tick_params(colors='gray', labelsize=7)
        ax.spines[:].set_color(COLORS['border'])

plt.tight_layout()
plt.savefig(os.path.join(OUTPUT_DIR, 'acf_pacf.png'),
            dpi=150, bbox_inches='tight', facecolor=COLORS['bg'])
plt.show()
print('✅ Analyse ACF/PACF terminée')
print('   → Lire ACF  : pic(s) significatif(s) indique q (MA)')
print('   → Lire PACF : pic(s) significatif(s) indique p (AR)')


# In[8]:


# ============================================================
# 4c. SÉLECTION AUTOMATIQUE DES PARAMÈTRES ARIMA (Grid Search AIC)
# ============================================================
import warnings
warnings.filterwarnings("ignore")
def select_arima_params(series, max_p=3, max_d=2, max_q=3):
    """
    Recherche par grille des meilleurs paramètres ARIMA(p,d,q)
    selon le critère AIC — SANS composante saisonnière.
    """
    best_aic    = np.inf
    best_params = None
    results     = []

    for p, d, q in itertools.product(range(max_p + 1),
                                     range(max_d + 1),
                                     range(max_q + 1)):
        if p == 0 and q == 0:
            continue
        try:
            model = ARIMA(series, order=(p, d, q))
            fit   = model.fit()
            results.append({
                'order': (p, d, q),
                'AIC':   round(fit.aic, 2),
                'BIC':   round(fit.bic, 2),
            })
            if fit.aic < best_aic:
                best_aic    = fit.aic
                best_params = (p, d, q)
        except Exception:
            pass

    df_res = pd.DataFrame(results).sort_values('AIC').reset_index(drop=True)
    return best_params, df_res

print('🔍 Recherche des paramètres optimaux ARIMA (Grid Search AIC)...')
series_demo_1h = all_data[INTERFACES[0]]['traffic_mbps'].resample('1h').mean().dropna()

best_order, param_results = select_arima_params(series_demo_1h, max_p=3, max_d=2, max_q=3)

print(f'\n✅ Paramètres optimaux identifiés :')
print(f'   ARIMA{best_order}')
print(f'   p (AR) = {best_order[0]}  |  d (différenciation) = {best_order[1]}  |  q (MA) = {best_order[2]}')
print()
print('📋 Top 10 modèles par AIC :')
display(param_results.head(10))
# ============================================================
# ============================================================
# 4d. APPLIQUER LA SÉLECTION SUR LES 6 INTERFACES
# ============================================================

print('🔍 Recherche des paramètres ARIMA optimaux pour chaque interface...\n')

best_orders = {}

for iface in INTERFACES:
    ts = all_data[iface]['traffic_mbps'].resample('1h').mean().dropna()

    best_order, _ = select_arima_params(ts, max_p=3, max_d=2, max_q=3)

    try:
        fit = ARIMA(ts, order=best_order).fit()
        aic = fit.aic
        bic = fit.bic                                                # ← زيد BIC
        print(f"   ✅ {iface:25s} → ARIMA{best_order}  |  AIC = {aic:>10.2f}  |  BIC = {bic:>10.2f}")
        best_orders[iface] = {
            'order': best_order,
            'AIC':   round(aic, 2),
            'BIC':   round(bic, 2),                                  # ← زيد BIC
        }
    except Exception as e:
        print(f"   ❌ {iface:25s} → Erreur : {e}")

# ملخص في جدول
print('\n📊 Résumé des modèles sélectionnés :')
df_summary = pd.DataFrame(best_orders).T
display(df_summary)


# In[9]:


# ============================================================
# 5. ENTRAÎNEMENT ARIMA + PRÉDICTIONS (toutes interfaces)
# ============================================================

ARIMA_ORDER = best_order   # (p, d, q) issu du grid search

forecast_results = {}
model_metrics    = {}

def classify_congestion(value, p90):
    ratio = value / p90 if p90 > 0 else 0
    if ratio < 0.70:   return 'Normal'
    elif ratio < 0.85: return 'Attention'
    elif ratio <= 1.0: return 'Alerte'
    else:              return 'Critique'

def mape_safe(actual, predicted):
    """MAPE robuste : évite la division par zéro"""
    mask = actual != 0
    if mask.sum() == 0:
        return np.nan
    return np.mean(np.abs((actual[mask] - predicted[mask]) / actual[mask])) * 100

for iface, df in all_data.items():
    order = best_orders[iface]['order'] if isinstance(best_orders.get(iface), dict) else ARIMA_ORDER
    print(f'\n⚙️  Entraînement ARIMA{order} — {iface}')

    series_1h = df['traffic_mbps'].resample('1h').mean().dropna()

    # ── Validation interne : train sur tout sauf les 24 dernières heures ──
    train_val = series_1h.iloc[:-24]
    test      = series_1h.iloc[-24:]

    model_val  = ARIMA(train_val, order=order)
    fit_val    = model_val.fit()
    test_pred  = fit_val.forecast(steps=24)
    mae  = np.mean(np.abs(test.values - test_pred.values))
    rmse = np.sqrt(np.mean((test.values - test_pred.values) ** 2))
    mape = mape_safe(test.values, test_pred.values)

    # ── Prédiction réelle : entraînement sur TOUTE la data → forecast futur ──
    model_full = ARIMA(series_1h, order=order)
    model_fit  = model_full.fit()

    forecast_obj  = model_fit.get_forecast(steps=24)
    forecast_mean = forecast_obj.predicted_mean
    forecast_ci   = forecast_obj.conf_int(alpha=0.10)  # IC 90%
    in_sample_pred = model_fit.predict(start=series_1h.index[0], end=series_1h.index[-1])
    full_prediction = pd.concat([in_sample_pred, forecast_mean])

    p90 = np.percentile(series_1h, 90)

    forecast_results[iface] = {
        'series_train':  series_1h,   # toute la data = historique complet
        'series_test':   test,        # gardé pour l'affichage de validation
        'forecast_mean': forecast_mean,
        'full_prediction': full_prediction,
        'forecast_ci':   forecast_ci,
        'p90':           p90,
        'model_fit':     model_fit,
        'mae':           mae,
        'rmse':          rmse,
        'mape':          mape,
    }
    model_metrics[iface] = {
        'AIC':       round(model_fit.aic, 2),
        'BIC':       round(model_fit.bic, 2),
        'MAE':       round(mae, 4),
        'RMSE':      round(rmse, 4),
        'MAPE (%)':  round(mape, 2) if not np.isnan(mape) else 'N/A',
    }
    print(f'   ✅ AIC={model_fit.aic:.1f}  MAE={mae:.4f}  RMSE={rmse:.4f}  MAPE={mape:.2f}%')
    print(f'   📅 Forecast : {forecast_mean.index[0].strftime("%d/%m/%Y %Hh")} → {forecast_mean.index[-1].strftime("%d/%m/%Y %Hh")}')

print('\n✅ Entraînement et prédictions terminés pour toutes les interfaces.')

df_metrics = pd.DataFrame(model_metrics).T.reset_index()
df_metrics.rename(columns={'index': 'Interface'}, inplace=True)
display(df_metrics.style
        .set_caption('📊 Métriques de Performance ARIMA par Interface')
        .highlight_min(subset=['MAE', 'RMSE'], color='#0a2a0a'))


# ============================================================
# ⚠️  AVERTISSEMENT — MAPE ÉLEVÉ
# ============================================================
total_pts = len(all_data[INTERFACES[0]]['traffic_mbps'].resample('1h').mean().dropna())
n_train   = total_pts - 24

def mape_quality_note(n_pts):
    if n_pts < 24:
        return ('🔴 Critique', 'Données très insuffisantes (<24 points). MAPE non fiable.')
    elif n_pts < 72:
        return ('🟠 Insuffisant', 'Peu de données (<72h). Le MAPE sera naturellement élevé.')
    elif n_pts < 168:
        return ('🟡 Limité', 'Données limitées (<1 semaine). MAPE peut être élevé.')
    else:
        return ('🟢 Acceptable', 'Volume de données suffisant pour ARIMA.')

qualite, note = mape_quality_note(n_train)

html_warn = f"""
<div style="background:#1a0a00;border:2px solid #FF8C00;border-radius:10px;padding:16px 20px;margin-top:18px;font-family:monospace">
  <div style="font-size:17px;color:#FFD93D;font-weight:bold;margin-bottom:8px">
    ⚠️  Interprétation du MAPE — Volume de données
  </div>
  <table style="width:100%;border-collapse:collapse;font-size:13px;color:#ddd">
    <tr>
      <td style="padding:5px 12px;color:#aaa">📊 Points d'entraînement :</td>
      <td style="padding:5px 12px;color:#fff;font-weight:bold">{n_train} heures</td>
    </tr>
    <tr>
      <td style="padding:5px 12px;color:#aaa">🎯 Qualité des données :</td>
      <td style="padding:5px 12px;font-weight:bold">{qualite}</td>
    </tr>
    <tr>
      <td style="padding:5px 12px;color:#aaa">💡 Note :</td>
      <td style="padding:5px 12px;color:#FFD93D">{note}</td>
    </tr>
  </table>
  <div style="margin-top:12px;padding:10px;background:#2a1500;border-radius:6px;color:#FF8C00;font-size:12px">
    ⚡ <b>Un MAPE élevé n'indique pas forcément un mauvais modèle</b> — 
    avec peu de données historiques, ARIMA n'a pas assez de patterns à apprendre. 
    Pour améliorer la précision, collectez au minimum <b>2 à 4 semaines</b> de données.
  </div>
</div>
"""
display(HTML(html_warn))


# In[16]:


# ============================================================
# 6. HISTORIQUE + PRÉDICTIONS (toutes interfaces)
#    Chaque interface utilise SON propre ARIMA(p,d,q) optimal
# ============================================================

fig, axes = plt.subplots(3, 2, figsize=(22, 16), facecolor=COLORS['bg'])
fig.suptitle('Trafic Historique + Prédictions ARIMA optimal 24h par Interface',
             fontsize=16, color='white', fontweight='bold', y=1.01)

for ax, iface in zip(axes.flatten(), INTERFACES):
    res     = forecast_results[iface]
    train   = res['series_train']
    test    = res['series_test']
    fc_mean = res['forecast_mean']
    fc_ci   = res['forecast_ci']
    p90     = res['p90']

    # ⭐ الـ order تاع هاذ الـ interface
    order = best_orders[iface]['order'] if isinstance(best_orders[iface], dict) else best_orders[iface]

    ax.set_facecolor(COLORS['panel'])

    # Historique (derniers 7 jours)
    hist = train.iloc[-7 * 24:]
    ax.plot(hist.index, hist.values, color=COLORS['primary'],
            linewidth=1.0, label='Historique', alpha=0.85)

    # Données réelles test
    ax.plot(test.index, test.values, color=COLORS['accent'],
            linewidth=1.2, label='Réel(test) (24h)', alpha=0.9)

    # ⭐ Prédictions ARIMA — order propre à cette interface
    ax.plot(fc_mean.index, fc_mean.values, color=COLORS['secondary'],
            linewidth=2.0, linestyle='--', label=f'ARIMA{order}', zorder=5)

    # Intervalle de confiance 90%
    ax.fill_between(fc_ci.index, fc_ci.iloc[:, 0], fc_ci.iloc[:, 1],
                    color=COLORS['secondary'], alpha=0.15, label='IC 90%')

    # Ligne P90
    ax.axhline(p90, color=COLORS['purple'], linestyle=':',
               linewidth=1.2, label=f'P90={p90:.0f}')

    # Séparateur historique / futur
    sep = fc_mean.index[0]
    ax.axvline(sep, color='white', linestyle='-', linewidth=1.5, alpha=0.5)
    ylim = ax.get_ylim()
    ax.text(sep, ylim[1] * 0.95, '  Prévision', color='white', fontsize=7, alpha=0.7)

    # Annotation MAE / MAPE
    mae_val  = res['mae']
    mape_val = res['mape']
    ax.text(0.01, 0.02, f'MAE={mae_val:.1f}  MAPE={mape_val:.1f}%',
            transform=ax.transAxes, color=COLORS['accent'], fontsize=7, alpha=0.85)
    # Avertissement données courtes
    n_pts = len(res['series_train'])
    if n_pts < 168:
        data_warn = f'⚠️ {n_pts}h de données seulement — MAPE élevé normal'
        ax.text(0.01, 0.09, data_warn,
                transform=ax.transAxes, color='#FF8C00', fontsize=6.5,
                alpha=0.9, style='italic')

    # ⭐ Titre avec l'order propre
    ax.set_title(f'{iface}  —  ARIMA{order}', color='white', fontsize=10, fontweight='bold')
    ax.set_xlabel('Temps', color='gray', fontsize=8)
    ax.set_ylabel('Trafic (Mbps)', color='gray', fontsize=8)
    ax.tick_params(colors='gray', labelsize=7)
    ax.legend(fontsize=7, loc='upper left', ncol=2)
    ax.spines[:].set_color(COLORS['border'])
    ax.xaxis.set_major_formatter(mdates.DateFormatter('%d/%m %Hh'))
    plt.setp(ax.xaxis.get_majorticklabels(), rotation=30, ha='right')

plt.tight_layout()
plt.savefig(os.path.join(OUTPUT_DIR, 'arima_forecast.png'),
            dpi=150, bbox_inches='tight', facecolor=COLORS['bg'])
plt.show()
print('✅ Visualisation prédictions générée')


# In[18]:


# ============================================================
# 8. TIMELINE DE CONGESTION — HEURE PAR HEURE (toutes interfaces)
# ============================================================

LEVEL_COLORS = {
    'Normal':    CONGESTION_COLORS['Normal'],
    'Attention': CONGESTION_COLORS['Attention'],
    'Alerte':    CONGESTION_COLORS['Alerte'],
    'Critique':  CONGESTION_COLORS['Critique'],
}

fig, axes = plt.subplots(len(INTERFACES), 1,
                         figsize=(22, 4 * len(INTERFACES)),
                         facecolor=COLORS['bg'])
# Date de prédiction (basée sur le premier forecast disponible)
_first_iface = INTERFACES[0]
_fc_start    = forecast_results[_first_iface]['forecast_mean'].index[0]
_fc_end      = forecast_results[_first_iface]['forecast_mean'].index[-1]
_date_label  = f"{_fc_start.strftime('%d/%m/%Y %Hh')} → {_fc_end.strftime('%d/%m/%Y %Hh')}"

fig.suptitle(f'Timeline de Congestion Prédite — 24 Heures par Interface (ARIMA)\n📅 Période de prédiction : {_date_label}',
             fontsize=16, color='white', fontweight='bold', y=1.005)

for ax, iface in zip(axes, INTERFACES):
    res     = forecast_results[iface]
    fc_mean = res['forecast_mean']
    p90     = res['p90']

    ax.set_facecolor(COLORS['panel'])
    hours   = fc_mean.index
    traffic = fc_mean.values
    levels  = [classify_congestion(v, p90) for v in traffic]

    for i, (h, t, lvl) in enumerate(zip(hours, traffic, levels)):
        ax.bar(i, t, color=LEVEL_COLORS[lvl], alpha=0.85, width=0.85, edgecolor='none')
        if i % 2 == 0:
            ax.text(i, t + p90 * 0.01, h.strftime('%Hh'),
                    ha='center', va='bottom', color='white', fontsize=6.5, alpha=0.7)

    ax.axhline(p90 * 0.70, color=LEVEL_COLORS['Attention'], linestyle='--',
               linewidth=0.8, alpha=0.6, label='70% P90')
    ax.axhline(p90 * 0.85, color=LEVEL_COLORS['Alerte'],    linestyle='--',
               linewidth=0.8, alpha=0.6, label='85% P90')
    ax.axhline(p90,        color=LEVEL_COLORS['Critique'],  linestyle='--',
               linewidth=1.0, alpha=0.8, label='P90')

    cnt     = {lvl: levels.count(lvl) for lvl in LEVEL_COLORS}
    summary = '  |  '.join([f'{k}: {v}h' for k, v in cnt.items() if v > 0])
    fc_date_str = fc_mean.index[0].strftime('%d/%m/%Y')
    ax.set_title(f'{iface}   ›  📅 {fc_date_str}  |  {summary}',
                 color='white', fontsize=10, fontweight='bold', loc='left')
    ax.set_ylabel('Mbps', color='gray', fontsize=8)
    ax.tick_params(colors='gray', labelsize=7)
    ax.spines[:].set_color(COLORS['border'])
    ax.set_xlim(-0.5, 23.5)

    patches_legend = [mpatches.Patch(color=c, label=l)
                      for l, c in LEVEL_COLORS.items()]
    ax.legend(handles=patches_legend, fontsize=7, loc='upper right', ncol=4)

plt.tight_layout()
plt.savefig(os.path.join(OUTPUT_DIR, 'congestion_timeline.png'),
            dpi=150, bbox_inches='tight', facecolor=COLORS['bg'])
plt.show()
print('✅ Timeline de congestion générée')


# In[12]:


# ============================================================
# 7. ANALYSE DES RÉSIDUS (diagnostic du modèle)
# ============================================================

iface_demo = INTERFACES[0]
fit_demo   = forecast_results[iface_demo]['model_fit']
residuals  = fit_demo.resid

fig, axes = plt.subplots(2, 2, figsize=(16, 10), facecolor=COLORS['bg'])
true_order = best_orders[iface_demo]['order'] if isinstance(best_orders.get(iface_demo), dict) else ARIMA_ORDER
fig.suptitle(f'Diagnostic des Résidus ARIMA{true_order} — {iface_demo}',
             fontsize=14, color='white', fontweight='bold')

# Résidus dans le temps
ax = axes[0, 0]
ax.set_facecolor(COLORS['panel'])
ax.plot(residuals.index, residuals.values, color=COLORS['primary'], linewidth=0.8)
ax.axhline(0, color=COLORS['secondary'], linestyle='--', linewidth=1)
ax.set_title('Résidus dans le temps', color='white')
ax.tick_params(colors='gray')
ax.spines[:].set_color(COLORS['border'])

# Histogramme résidus
ax = axes[0, 1]
ax.set_facecolor(COLORS['panel'])
ax.hist(residuals, bins=50, color=COLORS['primary'], alpha=0.7, edgecolor='none', density=True)
xr = np.linspace(residuals.min(), residuals.max(), 200)
ax.plot(xr, stats.norm.pdf(xr, residuals.mean(), residuals.std()),
        color=COLORS['accent'], linewidth=2, label='Normale théorique')
ax.set_title('Distribution des Résidus', color='white')
ax.legend(fontsize=8)
ax.tick_params(colors='gray')
ax.spines[:].set_color(COLORS['border'])

# ACF résidus
ax = axes[1, 0]
ax.set_facecolor(COLORS['panel'])
plot_acf(residuals, ax=ax, lags=40, color=COLORS['primary'], alpha=0.05)
ax.set_title('ACF des Résidus (doit être bruit blanc)', color='white')
ax.tick_params(colors='gray')
ax.spines[:].set_color(COLORS['border'])

# QQ-Plot
ax = axes[1, 1]
ax.set_facecolor(COLORS['panel'])
stats.probplot(residuals.dropna(), dist='norm', plot=ax)
ax.set_title('QQ-Plot des Résidus', color='white')
ax.tick_params(colors='gray')
ax.spines[:].set_color(COLORS['border'])
ax.get_lines()[0].set_color(COLORS['primary'])
ax.get_lines()[1].set_color(COLORS['secondary'])

plt.tight_layout()
plt.savefig(os.path.join(OUTPUT_DIR, 'residuals_diagnostic.png'),
            dpi=150, bbox_inches='tight', facecolor=COLORS['bg'])
plt.show()

# Test de Ljung-Box (H0 : résidus = bruit blanc)
lb_result = acorr_ljungbox(residuals.dropna(), lags=[10, 20, 30], return_df=True)
print('\n📋 Test de Ljung-Box (p > 0.05 → résidus = bruit blanc ✅)')
display(lb_result)
print('\n✅ Diagnostic résidus terminé')


# In[13]:


# ============================================================
# 9. TABLEAU RÉCAPITULATIF DES 6 LIENS RÉSEAU
# ============================================================

summary_rows = []
for iface in INTERFACES:
    res    = forecast_results[iface]
    fc     = res['forecast_mean']
    p90    = res['p90']
    levels = [classify_congestion(v, p90) for v in fc.values]

    n_normal    = levels.count('Normal')
    n_attention = levels.count('Attention')
    n_alerte    = levels.count('Alerte')
    n_critique  = levels.count('Critique')
    total_cong  = n_attention + n_alerte + n_critique
    max_ratio   = round(fc.max() / p90 * 100, 1) if p90 > 0 else 0

    if n_critique > 0:    dom_type = '🔴 Critique'
    elif n_alerte > 0:    dom_type = '🟠 Alerte'
    elif n_attention > 0: dom_type = '🟡 Attention'
    else:                 dom_type = '🟢 Normal'

    cv        = fc.std() / fc.mean() * 100 if fc.mean() != 0 else 0
    stabilite = '⚠️ Instable' if cv > 15 else '✅ Stable'
    src, dst  = iface.split('→')

    summary_rows.append({
        'Source':               src.strip(),
        'Destination':          dst.strip(),
        'Congestions (h/24h)':  total_cong,
        'Attention (h)':        n_attention,
        'Alerte (h)':           n_alerte,
        'Critique (h)':         n_critique,
        'Max Trafic (% P90)':   f'{max_ratio}%',
        'Type Dominant':        dom_type,
        'Stabilité':            stabilite,
        'CV Forecast (%)':      round(cv, 1),
        'MAPE (%)':             round(res['mape'], 1) if not (isinstance(res['mape'], float) and np.isnan(res['mape'])) else 'N/A',
    })

df_summary = pd.DataFrame(summary_rows)

def color_type(val):
    if 'Critique'  in str(val): return 'color: #FF0040; font-weight: bold'
    if 'Alerte'    in str(val): return 'color: #FF6B6B; font-weight: bold'
    if 'Attention' in str(val): return 'color: #FFD93D'
    return 'color: #6BCB77'

def color_stab(val):
    return 'color: #FF6B6B' if 'Instable' in str(val) else 'color: #6BCB77'

# pandas >= 2.1 : applymap → map
_apply = getattr(df_summary.style, 'map', None) or getattr(df_summary.style, 'applymap')
styled = (df_summary.style
    .set_caption(f'📋 Récapitulatif Synthétique — ARIMA{ARIMA_ORDER} — Prévision 24h')
    .map(color_type, subset=['Type Dominant'])
    .map(color_stab, subset=['Stabilité'])
    .bar(subset=['Congestions (h/24h)'], color='#FF4444', vmin=0, vmax=24)
    .bar(subset=['CV Forecast (%)'],     color='#4488FF', vmin=0, vmax=30)
    .set_properties(**{'text-align': 'center', 'font-size': '12px'})
    .set_table_styles([
        {'selector': 'caption', 'props': [('font-size', '14px'), ('font-weight', 'bold')]},
        {'selector': 'th', 'props': [('background-color', '#1a1a2e'), ('color', 'white')]},
    ])
)
display(styled)
print('\n✅ Tableau récapitulatif généré')


# In[14]:


# ============================================================
# 10. SAUVEGARDE DES RÉSULTATS
# ============================================================

import joblib

# Métriques
df_metrics.to_csv(os.path.join(OUTPUT_DIR, 'arima_metrics.csv'), index=False)

# Forecasts complets
all_fc = []
for iface, res in forecast_results.items():
    fc = res['full_prediction'].reset_index()
    fc.columns = ['timestamp', 'forecast_mbps']
    fc['interface'] = iface
    fc['mae']       = res['mae']
    fc['rmse']      = res['rmse']
    fc['mape']      = res['mape']
    all_fc.append(fc)
df_fc = pd.concat(all_fc, ignore_index=True)
df_fc.to_csv(os.path.join(OUTPUT_DIR, 'arima_results.csv'), index=False)

# Paramètres
arima_params = {
    'order':          ARIMA_ORDER,
    'forecast_steps': FORECAST_STEPS,
    'model_type':     'ARIMA (sans saisonnalité)',
}
joblib.dump(arima_params, os.path.join(OUTPUT_DIR, 'arima_params.pkl'))

# Récapitulatif fichiers
fichiers = [
    'arima_results.csv', 'arima_metrics.csv', 'arima_params.pkl',
    'eda_historical.png', 'distribution_trafic.png', 'acf_pacf.png',
    'arima_forecast.png', 'congestion_timeline.png', 'residuals_diagnostic.png',
]
print('=' * 65)
print(f'  Fichiers générés — ARIMA{ARIMA_ORDER}')
print(f'  Dossier : {OUTPUT_DIR}')
print('=' * 65)
for fname in fichiers:
    exists = '✅' if os.path.exists(os.path.join(OUTPUT_DIR, fname)) else '⬜'
    print(f'  {exists}  outputs/arima/{fname}')
print('=' * 65)
print('\n🎉 Pipeline ARIMA complet !')

