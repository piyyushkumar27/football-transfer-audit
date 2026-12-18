import hashlib
import json
import unittest
from pathlib import Path
import pandas as pd
ROOT=Path(__file__).resolve().parents[1]
class WowExportTests(unittest.TestCase):
 def test_galaxy_reconciles_to_actual_movements(self):
  text=(ROOT/'web/public/data/wow.json').read_bytes();d=json.loads(text)
  t=pd.read_parquet(ROOT/'data/processed/pl_transfers.parquet');t=t[(t.transfer_date>='2025-01-01')&(t.transfer_date<'2026-01-01')]
  self.assertEqual(d['movements'],len(t));self.assertEqual(sum(f['movements'] for f in d['flows']),len(t))
  self.assertAlmostEqual(sum(f['known_fees_eur'] or 0 for f in d['flows']),t.transfer_fee.sum())
  self.assertEqual(sum(f['unknown_fees'] for f in d['flows']),int(t.transfer_fee.isna().sum()))
  m=json.loads((ROOT/'reports/phase7/export_manifest.json').read_text());self.assertEqual(hashlib.sha256(text).hexdigest(),m['sha256'])
if __name__=='__main__':unittest.main()
