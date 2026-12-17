import json
import unittest
import duckdb
import joblib
import numpy as np
import pandas as pd
from pandas.testing import assert_frame_equal
from src.recruitment import (ROOT, RATES, connection, dated_features, guard_model_dates,
                             value_gap, build_twins, find_twins)

class RecruitmentTests(unittest.TestCase):
    def test_score_bounds_and_unknown_costs(self):
        s=value_gap([100,100,0,100,100],[50,200,100,0,np.nan])
        np.testing.assert_allclose(s[:3],[50,-50,-100])
        self.assertTrue(np.isnan(s[3:]).all())
        self.assertTrue(np.isnan(value_gap([100],[-1])).all())
        self.assertTrue((np.abs(s[np.isfinite(s)])<=100).all())

    def test_model_cannot_score_before_selection(self):
        model={'validation_year':2024}
        with self.assertRaises(ValueError):guard_model_dates(model,pd.to_datetime(['2024-12-31']))
        guard_model_dates(model,pd.to_datetime(['2025-01-01']))

    def test_inference_training_feature_parity(self):
        # At an actual valuation date, inference must reconstruct the exact Phase 3 features.
        from src.train import FEATURES
        train=pd.read_parquet(ROOT/'data/processed/ml_features.parquet')
        rows=train[train.split.eq('test')].sample(40,random_state=42).reset_index(drop=True)
        dates=rows[['player_id','valuation_date']].rename(columns={'valuation_date':'feature_date'})
        dates['record_id']=[str(i) for i in range(len(dates))]
        c=connection();inferred=dated_features(c,dates);c.close()
        inferred=inferred.set_index('record_id').loc[dates.record_id]
        np.testing.assert_allclose(inferred[FEATURES].to_numpy(float),rows[FEATURES].to_numpy(float),equal_nan=True)

    def test_inference_ignores_same_day_and_future(self):
        c=duckdb.connect()
        p=pd.DataFrame({'player_id':[1],'date_of_birth':pd.to_datetime(['2000-01-01'])})
        v=pd.DataFrame({'player_id':[1,1,1],'date':pd.to_datetime(['2024-12-01','2025-01-01','2025-02-01']),
                        'market_value_in_eur':[100,999999,999999]})
        a=pd.DataFrame({'appearance_id':['past','same','future'],'player_id':[1,1,1],
           'date':pd.to_datetime(['2024-12-31','2025-01-01','2025-01-02']),
           'minutes_played':[90,90,90],'goals':[1,999,999],'assists':[0]*3,
           'yellow_cards':[0]*3,'red_cards':[0]*3})
        dates=pd.DataFrame({'record_id':['x'],'player_id':[1],'feature_date':pd.to_datetime(['2025-01-01'])})
        for name,d in [('players',p),('player_valuations',v),('appearances',a)]:c.register(name,d)
        before=dated_features(c,dates)
        self.assertEqual(before.previous_value_eur.iloc[0],100)
        self.assertEqual(before.goals_365d.iloc[0],1)
        v.loc[v.date>='2025-01-01','market_value_in_eur']=1
        a.loc[a.date>='2025-01-01','goals']=1
        c.unregister('player_valuations');c.unregister('appearances')
        c.register('player_valuations',v);c.register('appearances',a)
        after=dated_features(c,dates)
        assert_frame_equal(before,after);c.close()

    def test_twins_cosine_self_exclusion_and_ties(self):
        d=pd.DataFrame({'player_id':[1,2,3,4],'player_name':['A','B','C','D'],'minutes_365d':[900]*4})
        for rate in RATES:d[rate]=0.;d['z_'+rate]=0.
        d['z_goals_per90']=[1.,2.,-1.,3.]
        result=find_twins(d,1,k=3)
        self.assertEqual(result.player_id.tolist(),[2,4,3])
        np.testing.assert_allclose(result.cosine_similarity,[1.,1.,-1.])
        with self.assertRaises(ValueError):find_twins(d,999)

    def test_dated_pool_excludes_future_and_scaler_is_standardized(self):
        c=duckdb.connect()
        p=pd.DataFrame({'player_id':[1,2],'name':['One','Two']})
        rows=[]
        for player in [1,2]:
            for day in range(2,12):
                rows.append({'player_id':player,'date':pd.Timestamp(2024,1,day),
                    'minutes_played':90,'goals':player-1,'assists':0,'yellow_cards':0,'red_cards':0})
        a=pd.DataFrame(rows)
        # Same-day values must not affect the pool, rates or fitted scaler.
        a=pd.concat([a,pd.DataFrame([{'player_id':1,'date':pd.Timestamp('2025-01-01'),
            'minutes_played':9000,'goals':9999,'assists':999,'yellow_cards':99,'red_cards':99}])],ignore_index=True)
        c.register('players',p);c.register('appearances',a)
        d,scaler=build_twins(c)
        self.assertEqual(d.minutes_365d.tolist(),[900,900])
        np.testing.assert_allclose(d[['z_'+x for x in RATES]].mean(),0,atol=1e-12)
        self.assertTrue((d.last_appearance_date<pd.Timestamp('2025-01-01')).all())
        np.testing.assert_allclose(scaler.mean_,[.5,0,0,0]);c.close()

    def test_real_outputs_obey_coverage_and_timing(self):
        r=ROOT/'reports/phase4';d=pd.read_csv(r/'transfer_value_gaps.csv')
        selected=d.score_status.eq('eligible_value_gap')
        self.assertTrue(d.loc[~selected,'value_gap_score'].isna().all())
        s=d[selected]
        self.assertTrue(s.transfer_fee.gt(0).all())
        self.assertTrue(s.minutes_365d.ge(450).all())
        self.assertTrue(s.days_since_previous_value.between(1,365).all())
        self.assertTrue(s.value_gap_score.between(-100,100).all())
        self.assertTrue((pd.to_datetime(s.previous_value_date)<pd.to_datetime(s.feature_date)).all())
        self.assertTrue((pd.to_datetime(s.last_appearance_date)<pd.to_datetime(s.feature_date)).all())
        self.assertEqual(len(d),d.record_id.nunique())
        artifact=joblib.load(ROOT/'models/value_model.joblib')
        self.assertNotIn('transfer_fee',artifact['features'])
        self.assertNotIn('market_value_in_eur',artifact['features'])
        payload=json.loads((ROOT/'data/processed/recruitment.json').read_text())
        self.assertEqual(len(payload['transfers']),len(d))

if __name__=='__main__':unittest.main()
