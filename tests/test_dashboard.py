import hashlib
import json
import unittest
from pathlib import Path
import pandas as pd

ROOT=Path(__file__).resolve().parents[1]

class DashboardExportTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.payload=json.loads((ROOT/'web/public/data/audit.json').read_text())

    def test_manifest_and_source_reconciliation(self):
        m=json.loads((ROOT/'reports/phase5/export_manifest.json').read_text())
        for name,details in m.items():
            b=(ROOT/'web/public/data'/name).read_bytes()
            self.assertEqual(hashlib.sha256(b).hexdigest(),details['sha256'])
        rows=self.payload['clubSeasons']
        self.assertEqual(len(rows),280)
        self.assertEqual(sum(r['movement_records'] for r in rows),3551)
        summary=json.loads((ROOT/'reports/phase3/summary.json').read_text())
        self.assertEqual(self.payload['meta']['model_mae_eur'],next(r['test_mae_eur'] for r in summary['test_metrics'] if r['model']=='gradient_boosting'))

    def test_club_catalog_does_not_bundle_direct_crest_sources(self):
        catalog=json.loads((ROOT/'web/public/data/media-catalog.json').read_text())
        self.assertEqual(len(catalog['clubs']),70)
        self.assertTrue(all(not item.get('src') for item in catalog['clubs'].values()))
        self.assertFalse((ROOT/'web/public/club-logos').exists())

    def test_club_identity_keys_are_added_for_badges_without_missing_ids(self):
        transfers=self.payload['transfers']
        january=self.payload['january']
        self.assertEqual(len(transfers),384)
        self.assertEqual(len(january),4102)
        self.assertTrue(all(row.get('player_id') is not None for row in transfers))
        self.assertTrue(all(row.get('from_club_id') is not None and row.get('to_club_id') is not None for row in transfers))
        self.assertTrue(all(row.get('last_observed_club_id') is not None for row in january))
        self.assertTrue(all(isinstance(row['from_club_id'],int) and isinstance(row['to_club_id'],int) for row in transfers))
        self.assertTrue(all(isinstance(row['last_observed_club_id'],int) for row in january))

    def test_january_screen_uses_only_earlier_information(self):
        d=pd.DataFrame(self.payload['january'])
        self.assertEqual(len(d),4102)
        dates=pd.to_datetime(d.feature_date)
        self.assertTrue(dates.eq(pd.Timestamp('2025-01-01')).all())
        self.assertTrue((pd.to_datetime(d.previous_value_date)<dates).all())
        self.assertTrue((pd.to_datetime(d.last_observed_club_date)<dates).all())
        self.assertTrue(d.minutes_365d.ge(900).all())
        self.assertTrue(((dates-pd.to_datetime(d.previous_value_date)).dt.days<=365).all())
        self.assertTrue(d.previous_value_eur.gt(0).all())
        self.assertFalse(d.player_id.duplicated().any())
        self.assertNotIn('asking_price',d.columns)

if __name__=='__main__':unittest.main()
