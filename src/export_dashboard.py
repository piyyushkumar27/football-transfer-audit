"""Publish audited aggregates and a pre-date January 2025 screening snapshot."""
import hashlib
import json
from pathlib import Path
import joblib
import numpy as np
import pandas as pd
try:
    from .recruitment import ROOT, connection, dated_features, guard_model_dates, records
except ImportError:
    from recruitment import ROOT, connection, dated_features, guard_model_dates, records

OUT=ROOT/'web/public/data'

def main():
    OUT.mkdir(parents=True,exist_ok=True)
    base=json.loads((ROOT/'data/processed/recruitment.json').read_text())
    profiles=pd.DataFrame(base['twin_profiles'])
    dates=profiles[['player_id']].copy()
    dates['record_id']='jan25_'+dates.player_id.astype(str)
    dates['feature_date']=pd.Timestamp('2025-01-01')
    artifact=joblib.load(ROOT/'models/value_model.joblib')
    guard_model_dates(artifact,dates.feature_date)
    c=connection();features=dated_features(c,dates)
    features['predicted_value_eur']=np.maximum(0,artifact['model'].predict(features[artifact['features']]))
    candidates=features.merge(profiles[['player_id','player_name']],on='player_id',validate='one_to_one')
    # No historical club/position is claimed; present the most recently observed appearance club.
    recent=c.execute('''SELECT a.player_id,a.player_club_id AS last_observed_club_id,
               a.date AS last_observed_club_date
               FROM appearances a WHERE date < '2025-01-01'
               QUALIFY row_number() OVER(PARTITION BY player_id ORDER BY date DESC,appearance_id)=1''').df()
    clubs=pd.read_parquet(ROOT/'data/processed/clubs.parquet')[['club_id','name']]
    recent=recent.merge(clubs,left_on='last_observed_club_id',right_on='club_id',how='left').rename(columns={'name':'last_observed_club'})
    candidates=candidates.merge(recent[['player_id','last_observed_club_id','last_observed_club','last_observed_club_date']],on='player_id',how='left',validate='one_to_one')
    c.close()
    valid=(candidates.previous_value_eur.gt(0)&candidates.days_since_previous_value.le(365)&candidates.age_years.notna())
    candidates=candidates[valid].copy()
    candidates['model_uplift_eur']=candidates.predicted_value_eur-candidates.previous_value_eur
    candidates['model_uplift_pct']=100*candidates.model_uplift_eur/candidates.previous_value_eur
    # Keep raw estimates: not asking prices, no post-January outcomes inform the shortlist.
    points=pd.read_csv(ROOT/'reports/phase2/spending_vs_points.csv')
    correlation=pd.read_csv(ROOT/'reports/phase2/spending_points_correlations.csv')
    metadata=json.loads((ROOT/'reports/source_metadata.json').read_text())
    transfer_club_ids=pd.read_parquet(ROOT/'data/processed/pl_transfers.parquet')[['record_id','from_club_id','to_club_id']]
    transfer_rows=pd.DataFrame(base['transfers']).merge(transfer_club_ids,on='record_id',how='left',validate='one_to_one')
    payload={'meta':{'source':'Kaggle davidcariboo/player-scores / Transfermarkt',
        'version':metadata['currentVersionNumber'],'source_updated':metadata['lastUpdated'][:10],
        'match_end':'2026-05-24','transfer_scope':'Calendar 2025','january_as_of':'2025-01-01',
        'author':'Piyush'},
        'clubSeasons':records(points),'correlations':records(correlation),
        'transfers':[{k:r.get(k) for k in ['record_id','player_id','player_name','to_club_id','to_club_name','from_club_id','from_club_name',
            'transfer_fee','transfer_season','feature_date','previous_value_date','previous_value_eur','age_years',
            'appearances_365d','minutes_365d','goals_365d','assists_365d','yellow_cards_365d','red_cards_365d',
            'last_appearance_date','predicted_value_eur','value_gap_eur','value_gap_score','score_status',
            'transfer_type_status','fee_timing_status']} for r in records(transfer_rows)],
        'january':records(candidates[['player_id','player_name','feature_date','previous_value_date',
            'previous_value_eur','predicted_value_eur','model_uplift_eur','age_years','minutes_365d',
            'last_observed_club_id','last_observed_club','last_observed_club_date']])}
    # Read model metrics rather than permit hand-maintained values to drift.
    ml=json.loads((ROOT/'reports/phase3/summary.json').read_text())
    payload['meta']['model_mae_eur']=next(x['test_mae_eur'] for x in ml['test_metrics'] if x['model']=='gradient_boosting')
    bands=pd.read_csv(ROOT/'reports/phase3/mae_by_value_band.csv')
    payload['meta']['high_value_mae_eur']=float(bands.loc[(bands.target_band=='over10m')&(bands.model=='gradient_boosting'),'mae_eur'].iloc[0])
    phase2=json.loads((ROOT/'reports/phase2/summary.json').read_text())
    payload['meta']['pooled_correlation']=phase2['pooled_correlation']
    files={'audit.json':payload,'twins.json':{'asOf':base['twins_as_of'],'profiles':base['twin_profiles']}}
    manifest={}
    for name,content in files.items():
        text=json.dumps(content,allow_nan=False,separators=(',',':'))
        (OUT/name).write_text(text)
        manifest[name]={'bytes':len(text.encode()),'sha256':hashlib.sha256(text.encode()).hexdigest()}
    (ROOT/'reports/phase5').mkdir(exist_ok=True)
    (ROOT/'reports/phase5/export_manifest.json').write_text(json.dumps(manifest,indent=2))
    print('Exported',len(points),'club-seasons;',len(candidates),'January profiles;',len(profiles),'twins')

if __name__=='__main__':main()
