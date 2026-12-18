"""Chronological valuation nowcast, strict pre-date features and EUR MAE evaluation."""
import json
import platform
from pathlib import Path
import duckdb
import joblib
import numpy as np
import pandas as pd
import sklearn
from sklearn.compose import TransformedTargetRegressor
from sklearn.dummy import DummyRegressor
from sklearn.ensemble import HistGradientBoostingRegressor
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, median_absolute_error
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

ROOT=Path(__file__).resolve().parents[1]
FEATURES=['previous_value_log','days_since_previous_value','age_years','age_squared',
          'appearances_365d','minutes_365d','goals_365d','assists_365d',
          'yellow_cards_365d','red_cards_365d','days_since_last_appearance',
          'goals_per90_365d','assists_per90_365d','no_appearance_history']

def build_features():
    c=duckdb.connect()
    for name in ['player_valuations','players','appearances']:
        c.execute(f"CREATE VIEW {name} AS SELECT * FROM read_parquet('{ROOT}/data/processed/{name}.parquet')")
    c.execute((ROOT/'sql/ml_features.sql').read_text())
    df=c.execute('SELECT * FROM ml_features ORDER BY valuation_date, player_id').df();c.close()
    if df.duplicated(['player_id','valuation_date']).any():
        raise ValueError('Ambiguous player/date valuations: resolve before modelling')
    if not (df.previous_value_date.isna() | (df.previous_value_date < df.valuation_date)).all():
        raise ValueError('Nonhistorical prior valuation detected')
    if not (df.last_appearance_date.isna() | (df.last_appearance_date < df.valuation_date)).all():
        raise ValueError('Nonhistorical appearance detected')
    # DOB is stable biographical information, but implausible values are not trusted.
    df.loc[~df.age_years.between(14,50),'age_years']=np.nan
    df['age_squared']=df.age_years**2
    df['previous_value_log']=np.log1p(df.previous_value_eur)
    df['no_appearance_history']=df.appearances_365d.eq(0).astype(int)
    df['split']=assign_split(df.valuation_date)
    df.to_parquet(ROOT/'data/processed/ml_features.parquet',index=False,compression='zstd',compression_level=9)
    return df

def assign_split(dates):
    return np.where(dates < pd.Timestamp('2024-01-01'),'train',
                    np.where(dates < pd.Timestamp('2025-01-01'),'validation','test'))

def linear_model():
    return TransformedTargetRegressor(
        regressor=make_pipeline(SimpleImputer(strategy='median',add_indicator=True),
                                StandardScaler(),LinearRegression()),
        func=np.log1p,inverse_func=np.expm1)

def predict(model,X):
    return np.maximum(0, model.predict(X))

def main():
    report=ROOT/'reports/phase3';report.mkdir(parents=True,exist_ok=True)
    (ROOT/'models').mkdir(exist_ok=True)
    df=build_features()
    splits={k:df[df.split.eq(k)].copy() for k in ['train','validation','test']}
    train,val,test=[splits[k] for k in ['train','validation','test']]
    X=train[FEATURES];y=train.target_value_eur
    candidates={'linear_regression':linear_model()}
    # Small, declared grid; choose GB settings using validation MAE ONLY.
    for leaves in [15,31]:
        for l2 in [1.0,10.0]:
            candidates[f'gradient_boosting_leaves{leaves}_l2{l2:g}']=HistGradientBoostingRegressor(
                loss='absolute_error',learning_rate=.08,max_iter=180,max_leaf_nodes=leaves,
                l2_regularization=l2, min_samples_leaf=40,early_stopping=False,random_state=42)
    validation=[]
    for name,model in candidates.items():
        model.fit(X,y)
        mae=mean_absolute_error(val.target_value_eur,predict(model,val[FEATURES]))
        validation.append({'model':name,'validation_mae_eur':float(mae)})
        print(name, round(mae),flush=True)
    gb_name=min((r for r in validation if r['model'].startswith('gradient')),key=lambda r:r['validation_mae_eur'])['model']
    winner=min((r for r in validation if r['model'] in ['linear_regression',gb_name]),key=lambda r:r['validation_mae_eur'])['model']
    # Freeze train-only models. Validation is used for selection, never fitting/imputation.
    train_median=float(y.median())
    predictions={'train_median_baseline':np.full(len(test),train_median),
                 'previous_value_baseline':test.previous_value_eur.fillna(train_median).to_numpy(),
                 'linear_regression':predict(candidates['linear_regression'],test[FEATURES]),
                 'gradient_boosting':predict(candidates[gb_name],test[FEATURES])}
    result=test[['player_id','valuation_date','target_value_eur','previous_value_eur']].copy()
    metrics=[]
    for name,pred in predictions.items():
        result[name]=pred
        metrics.append({'model':name,'test_mae_eur':float(mean_absolute_error(test.target_value_eur,pred)),
                        'test_median_absolute_error_eur':float(median_absolute_error(test.target_value_eur,pred))})
    result.to_csv(report/'test_predictions.csv',index=False)
    pd.DataFrame(validation).to_csv(report/'validation_scores.csv',index=False)
    pd.DataFrame(metrics).to_csv(report/'test_metrics.csv',index=False)
    # Age and value bands are evaluation-only; target bands MUST NOT enter features.
    result['target_band']=pd.cut(result.target_value_eur,[-1,1e6,1e7,float('inf')],labels=['0–1m','1m–10m','over10m'])
    subgroup=[]
    for band,rows in result.groupby('target_band',observed=True):
        for name in predictions:
            subgroup.append({'target_band':str(band),'model':name,'rows':len(rows),
                             'mae_eur':float(mean_absolute_error(rows.target_value_eur,rows[name]))})
    pd.DataFrame(subgroup).to_csv(report/'mae_by_value_band.csv',index=False)
    artifact={'model':candidates[winner],'features':FEATURES,'train_end':'2023-12-31',
              'validation_year':2024,'test_year':2025,'selected_name':winner,
              'target':'Transfermarkt estimated market value EUR','prediction_mode':'rolling nowcast'}
    joblib.dump(artifact,ROOT/'models/value_model.joblib',compress=3)
    coverage={k:{'rows':len(d),'players':int(d.player_id.nunique()),
                 'start':str(d.valuation_date.min().date()),'end':str(d.valuation_date.max().date()),
                 'prior_value_missing_fraction':float(d.previous_value_eur.isna().mean()),
                 'no_appearance_history_fraction':float(d.no_appearance_history.mean())} for k,d in splits.items()}
    repeated=float(test.player_id.isin(train.player_id).mean())
    summary={'target':'Estimated market value, not fee','coverage':coverage,'selected_model':winner,
        'gb_selected_settings':gb_name,'test_metrics':metrics,'validation_scores':validation,
        'test_rows_with_player_seen_in_train_fraction':repeated,
        'features':FEATURES,'python':platform.python_version(),'sklearn':sklearn.__version__,
        'train_median_eur':train_median}
    (report/'summary.json').write_text(json.dumps(summary,indent=2))
    lines=['# Phase 3 — Leakage-controlled player-value model','',
        '## Task and scope',
        'Predict an estimated Transfermarkt market value at a valuation date using only earlier records. This is a rolling **nowcast**, not a forecast of a future sale price. Model covers all available leagues, not only Premier League players.',
        '', '## Chronological split','| Split | Dates | Valuation rows | Players |','|---|---|---:|---:|']
    for k,s in coverage.items():lines.append(f"| {k} | {s['start']} to {s['end']} | {s['rows']:,} | {s['players']:,} |")
    lines+=['','## Leakage controls',
        '- Earlier valuation obtained with LAG over the full player history; same-date targets never enter features.',
        '- Appearances use the interval [valuation date minus 365 days, valuation date), across all competitions.',
        '- No current club, highest/current market value, latest position, transfer-row valuation or transfer fee is used.',
        '- Only date of birth is taken from the latest player table; implausible ages outside 14–50 are treated as missing.',
        '- Imputation and scaling fit on training rows only. Validation selects four declared GB settings and the model family. Test does not select settings.',
        '- Same player can appear across splits: this evaluates updating values for a mix of known and new players, not a cold-start player holdout.',
        f'- {repeated:.1%} of test rows have a player seen during training.',
        '- Earlier 2025 valuations/appearances are allowed as features for later 2025 dates. The model stays frozen; this is not an all-at-once forecast from January 1.',
        '', '## Models',
        '- Linear regression: median imputation, missing-value indicators, scaling, log1p target and inverse transform. Predictions clipped at zero.',
        '- Histogram gradient boosting: absolute-error loss on EUR target, 180 iterations, learning rate 0.08, leaf counts 15/31 and L2 1/10, seed 42. No random early-stopping split.',
        '- Baselines: training median and last observed valuation (training median for first observations).',
        f'- GB settings selected on validation: `{gb_name}`. Overall model selected on validation: `{winner}`.',
        '', '## Held-out 2025 results','MAE is the mean absolute error: average |estimated EUR − observed EUR|. Lower is better.',
        '| Model | Test MAE (EUR) | Median absolute error (EUR) |','|---|---:|---:|']
    for r in metrics:lines.append(f"| {r['model']} | {r['test_mae_eur']:,.0f} | {r['test_median_absolute_error_eur']:,.0f} |")
    lag_mae=next(r['test_mae_eur'] for r in metrics if r['model']=='previous_value_baseline')
    model_mae=next(r['test_mae_eur'] for r in metrics if r['model']==('gradient_boosting' if winner.startswith('gradient') else winner))
    lines+=['',f'The selected learned model {"beats" if model_mae<lag_mae else "does not beat"} the previous-value baseline on this test set. Never claim improvement unless supported by the baseline comparison.',
        '', '## Limitations',
        '- Market values are subjective estimates, not ground-truth ability or transaction prices. Previous value can dominate because estimates change gradually.',
        '- Strict date ordering prevents temporal join leakage, but this snapshot lacks publication/revision timestamps. Historically corrected records and same-day publication timing cannot be fully audited.',
        f'- {coverage["test"]["no_appearance_history_fraction"]:.1%} of test rows have no observed appearance in the previous 365 days. This may reflect league coverage, inactivity or missing data.',
        '- Missing appearances were discovered in Phase 2. No-history is marked; absent data is not proof of inactivity. Partial missing histories remain unresolved.',
        '- Birth dates come from the current snapshot; treated as stable, not independently historically verified.',
        '- Valuation frequency and surviving-player coverage introduce selection bias; rows are not independent players.',
        '- No position, contract length, wages, injuries or advanced performance statistics. These omissions limit usefulness.',
        '- Test MAE is row-weighted and can hide poor high-value-player performance; see mae_by_value_band.csv.',
        '- A whole-test-set error is not an uncertainty interval. A valuation gap is not evidence of fraud or a guaranteed bargain.',
        '- No retraining on validation/test was done. The saved artifact is the validation-selected train-only model, not necessarily the best test performer.',
        '', '## Reproduce','```bash','python src/train.py','python -m unittest discover -s tests -v','```',
        'Feature SQL: sql/ml_features.sql. Results: validation_scores.csv, test_metrics.csv, mae_by_value_band.csv, test_predictions.csv. Model: models/value_model.joblib (generated and not committed).']
    (report/'phase3_findings.md').write_text('\n'.join(lines)+'\n')
    print(json.dumps({'winner':winner,'test_metrics':metrics},indent=2),flush=True)

if __name__=='__main__':main()
