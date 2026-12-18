import unittest
import pandas as pd
from src.analyze import connect

class AnalysisTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls): cls.con=connect()
    @classmethod
    def tearDownClass(cls): cls.con.close()

    def test_spending_reconciles_to_source(self):
        actual=self.con.execute('SELECT sum(known_recorded_spend_eur) FROM club_spending').fetchone()[0]
        expected=self.con.execute('SELECT sum(transfer_fee) FROM pl_transfers WHERE transfer_fee>=0').fetchone()[0]
        self.assertAlmostEqual(actual,expected)
        self.assertEqual(self.con.execute('SELECT sum(unknown_fee_records) FROM club_spending').fetchone()[0],
                         self.con.execute('SELECT count(*) FROM pl_transfers WHERE fee_missing').fetchone()[0])

    def test_points_reconcile_with_match_results(self):
        # Each decisive game distributes 3 points; each draw distributes 2.
        expected=self.con.execute('SELECT sum(CASE WHEN home_club_goals=away_club_goals THEN 2 ELSE 3 END) FROM pl_matches').fetchone()[0]
        actual=self.con.execute('SELECT sum(on_pitch_points) FROM league_points').fetchone()[0]
        self.assertEqual(actual,expected)
        self.assertEqual(self.con.execute('SELECT count(*) FROM league_points WHERE on_pitch_points>3*games_played OR on_pitch_points<0').fetchone()[0],0)

    def test_no_join_fanout_and_valid_ranks(self):
        total,unique=self.con.execute('SELECT count(*),count(DISTINCT record_id) FROM signing_outcomes').fetchone()
        self.assertEqual(total,unique)
        self.assertEqual(total,self.con.execute('SELECT count(*) FROM pl_transfers').fetchone()[0])
        self.assertEqual(self.con.execute('SELECT count(*) FROM signing_efficiency_ranking WHERE NOT full_year_elapsed OR transfer_fee<5000000 OR same_day_pl_movements<>1').fetchone()[0],0)
        self.assertEqual(self.con.execute('SELECT count(*) FROM signing_outcomes WHERE pl_minutes=0 AND eur_per_pl_minute IS NOT NULL').fetchone()[0],0)

    def test_zero_minutes_are_reviewed_not_ranked(self):
        self.assertEqual(self.con.execute('SELECT count(*) FROM signing_efficiency_ranking WHERE pl_minutes<=0').fetchone()[0],0)
        # Regression test for the source gap discovered during this audit.
        self.assertEqual(self.con.execute("SELECT count(*) FROM zero_minute_review WHERE player_id=343052 AND season=2019").fetchone()[0],1)
        self.assertEqual(self.con.execute('SELECT count(*) FROM signing_efficiency_ranking r JOIN signing_windows w USING(record_id) WHERE w.observation_end<>w.nominal_window_end').fetchone()[0],0)

    def test_synthetic_appearance_boundaries(self):
        c=connect()
        # Override source views with a controlled example, then exercise the real outcome SQL.
        c.execute('''CREATE OR REPLACE VIEW signing_windows AS SELECT
         'test' AS record_id, 99999999 AS player_id, 'Synthetic' AS player_name,
         123 AS to_club_id, 'Test club' AS to_club_name,
         TIMESTAMP '2020-07-01' AS transfer_date, 2020 AS season,
         'Attack' AS latest_listed_position, 10000000.0 AS transfer_fee,
         true AS full_year_elapsed, TIMESTAMP '2020-08-01' AS observation_end,
         TIMESTAMP '2020-08-01' AS nominal_window_end, 1 AS same_day_pl_movements''')
        a=pd.DataFrame({'appearance_id':['prior','start','inside','end','other-club','cup'],
            'player_id':[99999999]*6,'player_club_id':[123,123,123,123,456,123],
            'competition_id':['GB1','GB1','GB1','GB1','GB1','FAC'],
            'date':pd.to_datetime(['2020-06-30','2020-07-01','2020-07-31','2020-08-01','2020-07-15','2020-07-16']),
            'minutes_played':[90]*6,'goals':[1]*6,'assists':[0]*6})
        c.register('synthetic_appearances',a)
        c.execute('CREATE OR REPLACE VIEW appearances AS SELECT * FROM synthetic_appearances')
        row=c.execute('SELECT pl_appearances,pl_minutes,pl_goals,pl_minutes_per_million FROM signing_outcomes').fetchone()
        self.assertEqual(row,(2,180,2,18.0)); c.close()

if __name__=='__main__': unittest.main()
