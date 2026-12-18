import json
import unittest
import duckdb
import numpy as np
import pandas as pd
from pandas.testing import assert_frame_equal
from src.train import FEATURES, ROOT, assign_split, linear_model

class TrainingTests(unittest.TestCase):
    def test_strict_temporal_feature_fixture(self):
        c=duckdb.connect()
        vals=pd.DataFrame({'player_id':[1]*3,'date':pd.to_datetime(['2013-01-01','2014-01-01','2015-01-01']),
                           'market_value_in_eur':[100,200,999999]})
        players=pd.DataFrame({'player_id':[1],'date_of_birth':pd.to_datetime(['1990-01-01'])})
        apps=pd.DataFrame({'appearance_id':['too-old','lower-bound','past','same-day','future'],
            'player_id':[1]*5,'date':pd.to_datetime(['2012-12-31','2013-01-01','2013-12-31','2014-01-01','2015-01-01']),
            'minutes_played':[90]*5,'goals':[1000,1,2,1000,1000],
            'assists':[0]*5,'yellow_cards':[0]*5,'red_cards':[0]*5})
        c.register('player_valuations',vals);c.register('players',players);c.register('appearances',apps)
        c.execute((ROOT/'sql/ml_features.sql').read_text())
        before=c.execute("SELECT * FROM ml_features WHERE valuation_date='2014-01-01'").df()
        self.assertEqual(before.appearances_365d.iloc[0],2)
        self.assertEqual(before.goals_365d.iloc[0],3)
        self.assertEqual(before.previous_value_eur.iloc[0],100)
        # Mutate the current target, a future value and same/future appearance outcomes.
        vals.loc[vals.date >= '2014-01-01','market_value_in_eur']=77777777
        apps.loc[apps.date >= '2014-01-01','goals']=999999
        c.unregister('player_valuations');c.unregister('appearances')
        c.register('player_valuations',vals);c.register('appearances',apps)
        after=c.execute("SELECT * FROM ml_features WHERE valuation_date='2014-01-01'").df()
        assert_frame_equal(before.drop(columns='target_value_eur'),after.drop(columns='target_value_eur'))
        c.close()

    def test_split_boundaries(self):
        dates=pd.to_datetime(['2023-12-31','2024-01-01','2024-12-31','2025-01-01'])
        self.assertEqual(assign_split(dates).tolist(),['train','validation','validation','test'])

    def test_real_features_are_strictly_earlier(self):
        d=pd.read_parquet(ROOT/'data/processed/ml_features.parquet')
        self.assertFalse(d.duplicated(['player_id','valuation_date']).any())
        self.assertTrue((d.previous_value_date.dropna() < d.loc[d.previous_value_date.notna(),'valuation_date']).all())
        self.assertTrue((d.last_appearance_date.dropna() < d.loc[d.last_appearance_date.notna(),'valuation_date']).all())
        self.assertTrue((d.last_appearance_date.dropna() >= d.loc[d.last_appearance_date.notna(),'valuation_date']-pd.Timedelta(days=365)).all())
        self.assertFalse(set(FEATURES) & {'target_value_eur','player_id','market_value_in_eur','highest_market_value_in_eur','valuation_date'})
        splits={k:d[d.split.eq(k)] for k in ['train','validation','test']}
        self.assertLess(splits['train'].valuation_date.max(),splits['validation'].valuation_date.min())
        self.assertLess(splits['validation'].valuation_date.max(),splits['test'].valuation_date.min())

    def test_imputer_only_fits_training_rows(self):
        train=pd.DataFrame({'x':[1.,3.,np.nan,5.],'z':[1.,2.,3.,4.]})
        m=linear_model();m.fit(train,[1.,2.,3.,4.])
        stats=m.regressor_.named_steps['simpleimputer'].statistics_.copy()
        m.predict(pd.DataFrame({'x':[100.,np.nan],'z':[100.,100.]}))
        np.testing.assert_array_equal(stats,[3.,2.5])
        np.testing.assert_array_equal(m.regressor_.named_steps['simpleimputer'].statistics_,stats)

    def test_reported_mae_matches_exported_predictions(self):
        r=ROOT/'reports/phase3'
        d=pd.read_csv(r/'test_predictions.csv')
        for row in json.loads((r/'summary.json').read_text())['test_metrics']:
            actual=np.abs(d.target_value_eur-d[row['model']]).mean()
            self.assertAlmostEqual(actual,row['test_mae_eur'],places=6)
            self.assertTrue(np.isfinite(d[row['model']]).all())
            self.assertTrue(d[row['model']].ge(0).all())

if __name__=='__main__': unittest.main()
