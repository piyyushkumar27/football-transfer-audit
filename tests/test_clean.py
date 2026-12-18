import unittest
import pandas as pd
from src.clean import flag_transfers, ROOT

class CleaningTests(unittest.TestCase):
    def test_missing_zero_positive_and_negative_are_distinct(self):
        d = pd.DataFrame({'transfer_fee':[None,0,100,-1,'bad'],
                          'transfer_date':pd.to_datetime(['2025-01-01']*5)})
        t = flag_transfers(d,'2026-09-05')
        self.assertEqual(t.fee_status.tolist(), ['unknown','zero_unclassified','positive','invalid_negative','unknown'])
        self.assertTrue(t.is_loan.isna().all())
        self.assertTrue(t.is_free_transfer.isna().all())

    def test_future_and_invalid_dates(self):
        d = pd.DataFrame({'transfer_fee':[0,1], 'transfer_date':pd.to_datetime(['2030-01-01',None])})
        t=flag_transfers(d,'2026-09-05')
        self.assertTrue(t.after_source_cutoff.iloc[0])
        self.assertTrue(t.date_invalid.iloc[1])

    def test_outputs_and_membership(self):
        t=pd.read_parquet(ROOT/'data/processed/pl_transfers.parquet')
        self.assertGreater(len(t),0)
        self.assertTrue(t.eligible_pl_record.all())
        self.assertFalse(t.after_source_cutoff.any())
        self.assertFalse(t.date_invalid.any())
        self.assertFalse(t.record_id.duplicated().any())
        self.assertTrue(t.loc[t.fee_missing,'transfer_fee'].isna().all())
        m=pd.read_parquet(ROOT/'data/processed/pl_club_seasons.parquet')
        check=t.merge(m,left_on=['season','to_club_id'],right_on=['season','club_id'],how='left',validate='many_to_one')
        self.assertTrue(check.club_id.notna().all())

if __name__ == '__main__': unittest.main()
