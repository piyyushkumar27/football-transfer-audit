"""Phase 4: dated value-gap audit and limited-stat cosine twins. No outcome features."""
import argparse
import hashlib
import json
from pathlib import Path
import duckdb
import joblib
import numpy as np
import pandas as pd
from sklearn.preprocessing import StandardScaler

ROOT=Path(__file__).resolve().parents[1]
RATES=['goals_per90','assists_per90','yellow_cards_per90','red_cards_per90']
TWIN_DATE='2025-01-01'

def connection():
    c=duckdb.connect()
    for name in ['players','player_valuations','appearances','pl_transfers']:
        c.execute(f"CREATE VIEW {name} AS SELECT * FROM read_parquet('{ROOT}/data/processed/{name}.parquet')")
    return c

def dated_features(c,dates):
    c.register('feature_dates',dates)
    c.execute((ROOT/'sql/pretransfer_features.sql').read_text())
    d=c.execute('SELECT * FROM pretransfer_features ORDER BY feature_date,record_id').df()
    d.loc[~d.age_years.between(14,50),'age_years']=np.nan
    d['age_squared']=d.age_years**2
    d['previous_value_log']=np.log1p(d.previous_value_eur)
    d['no_appearance_history']=d.appearances_365d.eq(0).astype(int)
    return d

def guard_model_dates(artifact,dates):
    # Family/settings selection used ALL of 2024, despite weights fitted only through 2023.
    available=pd.Timestamp(f"{artifact['validation_year']+1}-01-01")
    if (pd.to_datetime(dates)<available).any():
        raise ValueError(f'Model selection used {artifact["validation_year"]}; only score dates >= {available.date()}')

def value_gap(prediction,fee):
    # Agreed transaction fee is a comparison cost, NEVER a player/model feature.
    p,f=np.broadcast_arrays(np.asarray(prediction,dtype=float),np.asarray(fee,dtype=float))
    denom=np.maximum(p,f)
    valid=np.isfinite(p) & np.isfinite(f) & (p>=0) & (f>0) & (denom>0)
    return np.divide(100*(p-f),denom,out=np.full(p.shape,np.nan),where=valid)

def score_transfers(c,artifact):
    t=c.execute("SELECT * FROM pl_transfers WHERE transfer_date >= '2025-01-01' AND transfer_date < '2026-01-01' ORDER BY record_id").df()
    guard_model_dates(artifact,t.transfer_date)
    dates=t[['record_id','player_id','transfer_date']].rename(columns={'transfer_date':'feature_date'})
    f=dated_features(c,dates)
    f['predicted_value_eur']=np.maximum(0,artifact['model'].predict(f[artifact['features']]))
    cols=['record_id','player_name','to_club_name','from_club_name','transfer_fee','transfer_season']
    scores=f.merge(t[cols],on='record_id',validate='one_to_one')
    scores['score_status']='eligible_value_gap'
    # Coverage thresholds are transparent heuristics, not calibrated confidence intervals.
    scores.loc[scores.age_years.isna(),'score_status']='invalid_or_missing_age'
    scores.loc[scores.minutes_365d.fillna(0)<450,'score_status']='insufficient_observed_minutes'
    scores.loc[scores.days_since_previous_value.gt(365),'score_status']='stale_previous_value'
    scores.loc[scores.previous_value_eur.isna(),'score_status']='missing_previous_value'
    scores.loc[scores.transfer_fee.eq(0),'score_status']='zero_fee_unclassified'
    scores.loc[scores.transfer_fee.lt(0),'score_status']='invalid_negative_fee'
    scores.loc[scores.transfer_fee.isna(),'score_status']='unknown_fee'
    eligible=scores.score_status.eq('eligible_value_gap')
    scores['value_gap_eur']=np.nan;scores['value_gap_score']=np.nan
    scores.loc[eligible,'value_gap_eur']=scores.loc[eligible,'predicted_value_eur']-scores.loc[eligible,'transfer_fee']
    scores.loc[eligible,'value_gap_score']=value_gap(scores.loc[eligible,'predicted_value_eur'],scores.loc[eligible,'transfer_fee'])
    scores['interpretation']='not_scored'
    scores.loc[eligible,'interpretation']='near_model_value'
    scores.loc[eligible & scores.value_gap_score.ge(20),'interpretation']='below_model_value'
    scores.loc[eligible & scores.value_gap_score.le(-20),'interpretation']='above_model_value'
    scores['transfer_type_status']='unknown'
    # Agreement/publication time of the fee is absent; never assert the fee was known in advance.
    scores['fee_timing_status']='observed_transaction_fee_not_verified_pretransfer_quote'
    return scores

def build_twins(c,as_of=TWIN_DATE,min_minutes=900):
    d=c.execute('''SELECT a.player_id, min(p.name) AS player_name, count(*) AS appearances_365d,
       sum(a.minutes_played) AS minutes_365d, max(a.date) AS last_appearance_date,
       sum(a.goals)*90.0/sum(a.minutes_played) AS goals_per90,
       sum(a.assists)*90.0/sum(a.minutes_played) AS assists_per90,
       sum(a.yellow_cards)*90.0/sum(a.minutes_played) AS yellow_cards_per90,
       sum(a.red_cards)*90.0/sum(a.minutes_played) AS red_cards_per90
       FROM appearances a JOIN players p USING(player_id)
       WHERE a.date < ?::TIMESTAMP AND a.date >= ?::TIMESTAMP - INTERVAL '365 days'
       GROUP BY a.player_id HAVING sum(a.minutes_played) >= ? ORDER BY a.player_id''',
       [as_of,as_of,min_minutes]).df()
    d['as_of']=as_of
    # StandardScaler uses only this dated candidate pool. No future snapshot is fitted.
    scaler=StandardScaler();z=scaler.fit_transform(d[RATES])
    norms=np.linalg.norm(z,axis=1)
    d=d.loc[norms>1e-12].copy();z=z[norms>1e-12]
    for i,col in enumerate(RATES):d['z_'+col]=z[:,i]
    return d,scaler

def find_twins(profiles,player_id,k=5):
    q=profiles[profiles.player_id.eq(int(player_id))]
    if len(q)!=1:raise ValueError('Player not in the dated 900-minute pool')
    cols=['z_'+x for x in RATES]
    z=profiles[cols].to_numpy(dtype=float);v=q[cols].to_numpy(dtype=float)[0]
    denom=np.linalg.norm(z,axis=1)*np.linalg.norm(v)
    sim=np.clip(z@v/denom,-1,1)
    result=profiles[['player_id','player_name','minutes_365d',*RATES]].copy()
    result['cosine_similarity']=sim
    return result[result.player_id.ne(int(player_id))].sort_values(
        ['cosine_similarity','player_id'],ascending=[False,True]).head(k)

def records(d):
    return json.loads(d.to_json(orient='records',date_format='iso'))

def main():
    out=ROOT/'reports/phase4';out.mkdir(parents=True,exist_ok=True)
    asset=ROOT/'data/processed';artifact=joblib.load(ROOT/'models/value_model.joblib')
    c=connection();scores=score_transfers(c,artifact)
    profiles,scaler=build_twins(c);c.close()
    scores.to_csv(out/'transfer_value_gaps.csv',index=False)
    profiles.to_csv(out/'twin_profiles.csv',index=False)
    joblib.dump({'scaler':scaler,'as_of':TWIN_DATE,'features':RATES},ROOT/'models/twin_scaler.joblib')
    # Small, framework-independent payloads for the dashboard phase. Nonfinite -> JSON null.
    payload={'schema_version':1,'twins_as_of':TWIN_DATE,
             'transfers':records(scores),'twin_profiles':records(profiles)}
    (asset/'recruitment.json').write_text(json.dumps(payload,allow_nan=False,separators=(',',':')))
    eligible=scores[scores.score_status.eq('eligible_value_gap')]
    high=eligible.sort_values(['value_gap_score','record_id'],ascending=[False,True]).head(5)
    low=eligible.sort_values(['value_gap_score','record_id']).head(5)
    # Example drawn from the actual pool, no fabricated identity or similarity.
    match=profiles[profiles.player_name.eq('Erling Haaland')]
    example=match.iloc[0] if len(match) else profiles.iloc[0]
    twins=find_twins(profiles,int(example.player_id))
    twins.to_csv(out/'example_twins.csv',index=False)
    summary={'scope':'Incoming PL movements in calendar 2025',
        'model_selection_completed':'2024-12-31','status_counts':scores.score_status.value_counts().to_dict(),
        'scored_records':len(eligible),'twin_as_of':TWIN_DATE,'twin_pool_players':len(profiles),
        'example_player':example.player_name,'example_player_id':int(example.player_id),
        'twin_features':RATES,'model_sha256':hashlib.sha256((ROOT/'models/value_model.joblib').read_bytes()).hexdigest(),
        'score_formula':'100 * (predicted_value - fee) / max(predicted_value, fee)',
        'coverage_rules':{'previous_valuation_max_age_days':365,'score_min_observed_minutes':450,'twins_min_observed_minutes':900}}
    (out/'summary.json').write_text(json.dumps(summary,indent=2))
    def table(d,cols):
        d=d[cols].copy()
        for col in d.select_dtypes(include='number'):
            d[col]=d[col].map(lambda x:f'{x:,.5f}' if pd.notna(x) and col=='cosine_similarity' else (f'{x:,.2f}' if pd.notna(x) else 'unknown'))
        return '| '+' | '.join(cols)+' |\n| '+' | '.join(['---']*len(cols))+' |\n'+'\n'.join('| '+' | '.join(map(str,r))+' |' for r in d.itertuples(index=False,name=None))
    lines=['# Phase 4 — Pre-transfer player information and limited-stat twins','',
      '## What the score means',
      '**This is a model-value gap, not a verified steal/scam or a measure of actual waste.** A playful dashboard label must not imply fraud.',
      'Player features precede the transfer day. The recorded agreed fee is used only as the comparison cost, never as a model input. This source does not establish when that fee was public or agreed; a strictly pre-transfer decision tool needs a contemporaneously documented asking price or user-entered offer.',
      '', '## Time and feature rules',
      '- Only calendar-2025 PL movements are audited. The saved model trained through 2023 and was selected on 2024, so it must not retrospectively score earlier moves.',
      '- Latest valuation strictly before transfer date; no same-day valuation. Appearance window is [date minus 365 days, date).',
      '- No transfer-row valuation, fee, subsequent performance, current club, highest value or latest position is a model feature.',
      '- Phase 3 model is frozen; no retraining, retuning, or changing thresholds to improve examples.',
      '- Scoring requires a positive fee, a valuation no older than 365 days, valid age, and at least 450 observed minutes. These are coverage heuristics, not proof of completeness.',
      '- Loans/returns remain unclassified. A positive fee does not guarantee a permanent transfer.',
      '', '## Formula',
      '`100 × (predicted market value − recorded fee) / max(predicted market value, recorded fee)`',
      'Bounded −100 to +100. Positive means below model value; negative means above. Zero-fee and unknown-fee movements are not scored. ±20 label cutoffs are arbitrary communication rules, not trained probabilities.',
      '', '## Coverage', '```json',json.dumps(summary['status_counts'],indent=2),'```',
      'Statuses use one primary exclusion reason (fee issues take precedence); multiple issues may coexist in the exported features.',
      '', '## Largest positive value gaps',table(high,['player_name','to_club_name','feature_date','transfer_fee','predicted_value_eur','value_gap_score']),
      '', '## Largest negative value gaps',table(low,['player_name','to_club_name','feature_date','transfer_fee','predicted_value_eur','value_gap_score']),
      '', 'These are nominal valuation comparisons, not post-transfer success rankings. Contract expiry, injuries, wages, add-ons, buybacks and strategic context are absent.',
      '', '## Twin finder',
      f'- Snapshot: **{TWIN_DATE}**, preceding 365 days, all available competitions; **{len(profiles):,} players** with at least 900 observed minutes.',
      '- Four per-90 stats: goals, assists, yellow cards and red cards. Each feature is standardized with this dated pool’s mean and population standard deviation, then compared with cosine similarity.',
      '- Cosine compares vector direction, not absolute ability. Similarity is in [−1, 1], not a probability or a percentage match.',
      '- Excludes self; ties break by player ID. Vectors with near-zero norm are excluded.',
      '- The scaler is fitted only to this dated snapshot, not future rows. No position/current-club filter is used because historical position/club labels are not reliably available here.',
      '- This is attacking/disciplinary statistical resemblance, NOT a complete style twin. No passing, pressing, defending, xG, role or league-strength adjustment. Sparse red cards can disproportionately influence cosine direction.',
      '- Do not use this January 2025 snapshot for earlier decisions. It is also too stale to claim current January 2027 signing recommendations.',
      '',f'### Example: {example.player_name}',table(twins,['player_name','minutes_365d',*RATES,'cosine_similarity']),
      '', '## Model uncertainty and source limitations',
      '- Phase 3 overall 2025 MAE was EUR 489,436; above-EUR-10m player MAE was EUR 3.64m. Neither is a per-transfer confidence bound.',
      '- The model was evaluated on valuation observations, not on transfer-day observations. Transfer-day distribution shift and score accuracy have not been independently validated.',
      '- Missing appearance records and stale/revised historical data remain possible even when minute thresholds pass. Price gaps can reflect omitted information, not recruitment skill.',
      '', '## Reproduce','```bash','python src/recruitment.py',
      f'python src/recruitment.py --player-id {int(example.player_id)}','python -m unittest discover -s tests -v','```',
      'Outputs: transfer_value_gaps.csv, twin_profiles.csv, example_twins.csv, summary.json. Dashboard payload: data/processed/recruitment.json.']
    (out/'phase4_findings.md').write_text('\n'.join(lines)+'\n')
    print(json.dumps(summary,indent=2));print(twins.to_string(index=False))

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--player-id',type=int);args=parser.parse_args()
    if args.player_id is None:main()
    else:
        pool=pd.read_csv(ROOT/'reports/phase4/twin_profiles.csv')
        print(find_twins(pool,args.player_id).to_string(index=False))
