"""Small, reconciled galaxy projection of actual 2025 incoming PL movements."""
import hashlib
import json
from pathlib import Path
import pandas as pd
ROOT=Path(__file__).resolve().parents[1]
def main():
 t=pd.read_parquet(ROOT/'data/processed/pl_transfers.parquet')
 t=t[(t.transfer_date>='2025-01-01')&(t.transfer_date<'2026-01-01')].copy()
 spend=t.groupby('to_club_id').transfer_fee.sum(min_count=1).sort_values(ascending=False)
 top=spend.head(10).index.tolist();clubs=pd.read_parquet(ROOT/'data/processed/clubs.parquet').set_index('club_id')
 nodes=[{'id':int(cid),'name':clubs.loc[cid,'name'],'known_fees_eur':float(spend.loc[cid])} for cid in top]
 nodes.append({'id':0,'name':'Other clubs','known_fees_eur':None})
 t['origin']=t.from_club_id.where(t.from_club_id.isin(top),0);t['destination']=t.to_club_id.where(t.to_club_id.isin(top),0)
 flows=[]
 for (a,b),r in t.groupby(['origin','destination']):
  total=r.transfer_fee.sum(min_count=1)
  flows.append({'from':int(a),'to':int(b),'movements':len(r),'unknown_fees':int(r.transfer_fee.isna().sum()),'known_fees_eur':None if pd.isna(total) else float(total)})
 payload={'scope':'Calendar 2025 incoming PL movements','nodes':nodes,'flows':flows,
          'movements':len(t),'known_fees_eur':float(t.transfer_fee.sum()),
          'note':'Top ten destinations by recorded fees; all other clubs grouped. Hub self-flows are listed but not drawn. Not all global transfers.'}
 out=ROOT/'web/public/data/wow.json';text=json.dumps(payload,separators=(',',':'),allow_nan=False);out.write_text(text)
 report=ROOT/'reports/phase7';report.mkdir(exist_ok=True)
 (report/'export_manifest.json').write_text(json.dumps({'sha256':hashlib.sha256(text.encode()).hexdigest(),'movement_records':len(t),'routes':len(flows),'known_fees_eur':payload['known_fees_eur']},indent=2))
 print(len(t),'movements;',len(flows),'routes; EUR',payload['known_fees_eur'])
if __name__=='__main__':main()
