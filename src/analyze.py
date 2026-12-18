"""Execute inspectable DuckDB SQL; export results and evidence-backed Phase 2 report."""
import json
from pathlib import Path
import duckdb
import pandas as pd

ROOT=Path(__file__).resolve().parents[1]
EXPORTS=['season_coverage','league_points','club_season_spending','club_spending',
         'spending_vs_points','spending_points_correlations','signing_outcomes','signing_efficiency_ranking','zero_minute_review']

def connect():
    con=duckdb.connect()
    for path in sorted((ROOT/'data/processed').glob('*.parquet')):
        con.execute(f"CREATE VIEW {path.stem} AS SELECT * FROM read_parquet('{path.as_posix()}')")
    report=json.loads((ROOT/'reports/data_quality.json').read_text())
    cutoff=report['cutoff']
    cid=report['premier_league']['competition_id']
    # Bound outcome windows by observed match AND appearance coverage, not metadata freshness.
    ranges=con.execute('''SELECT greatest((SELECT min(date) FROM games WHERE competition_id=?),
                         (SELECT min(date) FROM appearances WHERE competition_id=?)),
                         least((SELECT max(date) FROM games WHERE competition_id=?),
                         (SELECT max(date) FROM appearances WHERE competition_id=?), ?::TIMESTAMP)''',
                         [cid,cid,cid,cid,cutoff]).fetchone()
    con.execute('CREATE TABLE config (cutoff TIMESTAMP, coverage_start TIMESTAMP, outcome_cutoff TIMESTAMP)')
    con.execute('INSERT INTO config VALUES (?::TIMESTAMP, ?, ?)',[cutoff,*ranges])
    con.execute((ROOT/'sql/phase2.sql').read_text())
    return con

def main():
    con=connect()
    output=ROOT/'reports/phase2';output.mkdir(parents=True,exist_ok=True)
    for name in EXPORTS:
        df=con.execute(f'SELECT * FROM {name}').df()
        df.to_csv(output/f'{name}.csv',index=False)
    # A portable SQL artifact plus CSVs avoids committing a large redundant database.
    top=con.execute('SELECT * FROM club_spending ORDER BY known_recorded_spend_eur DESC LIMIT 5').df()
    best=con.execute('SELECT * FROM signing_efficiency_ranking ORDER BY most_minutes_per_fee_rank, record_id LIMIT 5').df()
    worst=con.execute('SELECT * FROM signing_efficiency_ranking ORDER BY fewest_minutes_per_fee_rank, record_id LIMIT 5').df()
    config=con.execute('SELECT * FROM config').df().iloc[0]
    completeness=con.execute('SELECT min(season), max(season), count(*) FROM season_coverage WHERE structurally_complete').fetchone()
    counts=con.execute('SELECT count(*), count(*) FILTER (WHERE proxy_rank_eligible) FROM signing_outcomes').fetchone()
    zero=con.execute('SELECT count(*) FROM zero_minute_review').fetchone()[0]
    pooled=con.execute('SELECT corr(known_recorded_spend_eur, on_pitch_points) FROM spending_vs_points WHERE structurally_complete').fetchone()[0]
    correlations=con.execute('SELECT * FROM spending_points_correlations ORDER BY season').df()
    def table(df,cols):
        d=df[cols].copy()
        for col in d.select_dtypes(include='number'):
            d[col]=d[col].map(lambda x: f'{x:,.2f}' if pd.notna(x) else 'unknown')
        return '| '+' | '.join(cols)+' |\n| '+' | '.join(['---']*len(cols))+' |\n'+'\n'.join('| '+' | '.join(map(str,row))+' |' for row in d.itertuples(index=False,name=None))
    lines=['# Phase 2 — Football transfer SQL audit','',
        '## Definitions before findings',
        '- Spending = sum of observed nonnegative incoming movement fees, nominal EUR. Not net spend or total employment cost.',
        '- Zero-fee movements are included as observed numeric fees but are not assumed permanent free signings.',
        '- Unknown fees remain unknown. No-movement seasons retain a NULL spending total rather than inventing zero.',
        '- Points = 3 for a win, 1 for a draw, computed from match scores. These are on-pitch points, not official deduction-adjusted tables.',
        '- Season alignment uses the source transfer-season label, not a new date-based convention.',
        f"- Observed PL match/appearance coverage: {config.coverage_start.date()} through {config.outcome_cutoff.date()}; source cutoff: {config.cutoff.date()}.",
        f'- Structural season checks: {completeness[2]} seasons ({completeness[0]}–{completeness[1]}) have 20 clubs and 38 matches per club. This checks counts, not independent source accuracy.',
        '', '## Finding 1 — Largest recorded incoming spend',
        table(top,['club_name','pl_seasons','known_recorded_spend_eur','unknown_fee_records','fee_observed_fraction']),
        '', 'Totals compare clubs with different numbers of PL seasons and are not a waste ranking.',
        '', '## Finding 2 — Spending and points',
        f'Pooled club-season Pearson correlation: **{pooled:.3f}**. Only structurally complete seasons are included.',
        table(correlations,['season','clubs','pearson_spend_points']),
        '', 'Association is not causation. Club strength, prior squads, salaries, coaching, injuries, inflation and reverse causality are not controlled. Missing fees can bias the relationship. Within-season correlations reduce time-trend mixing but do not remove those confounders.',
        '', '## Finding 3 — Playing-time efficiency, not best/worst player quality',
        f'Of {counts[0]:,} candidate PL movements, {counts[1]:,} meet the proxy ranking rules. {zero} fee-qualified, elapsed-year records have zero observed PL minutes and are sent to review, not ranked.',
        'Eligibility: recorded fee at least EUR 5m, an entire 365-day follow-up within observed PL coverage, only one incoming PL movement for that player on that day, no next recorded movement shortening the 365-day window, and positive observed PL minutes.',
        'Count buying-club PL minutes from transfer date (inclusive) to the earlier of 365 days or the next recorded player movement (exclusive). Other competitions and later seasons are not credited. A departure does not restart the clock or add minutes from another club.',
        '### Most PL minutes per EUR 1m',table(best,['player_name','club_name','transfer_date','transfer_fee','pl_minutes','pl_minutes_per_million']),
        '', '### Fewest positive observed PL minutes per EUR 1m (restricted proxy)',table(worst,['player_name','club_name','transfer_date','transfer_fee','pl_minutes','pl_minutes_per_million']),
        '', 'Zero-minute records are excluded from ranking and exported in zero_minute_review.csv. NULL EUR-per-minute is intentional for zero minutes; do not replace it with zero. This selection excludes genuine non-appearance failures as well as missing data, so the restricted ranking is NOT a worst-signing list.',
        '', '## What this cannot answer',
        '- These tables do not establish who wasted the most money. Minutes are availability/utilisation, not quality or financial return.',
        '- Goalkeepers, defenders and attackers are not comparable on goals/assists alone; those counts are descriptive, not the ranking metric.',
        '- Latest listed position is descriptive only, not guaranteed historical position.',
        '- Loans, loan returns, permanent moves and fees cannot be fully separated; even positive fees can be loan fees.',
        '- Data starts mid-history and ends before all nominal follow-up periods. Window eligibility mitigates boundary censoring but cannot prove completeness of every appearance.',
        '- Next-movement truncation is conservative: a bookkeeping movement or overlapping registration can shorten the window.',
        '- Same-day PL duplicates are excluded from ranking; other same-day registration ambiguity is not fully resolvable.',
        '- A concrete data gap: Nicolas Pépé (player_id 343052) has an Arsenal transfer in August 2019 but no Arsenal appearances in the ensuing 365-day window; later Arsenal appearances exist. Global match coverage does not guarantee complete player histories.',
        '- A better eventual waste metric needs verified transfer types, wages/add-ons, sale proceeds and role-aware outcomes.',
        '', '## Reproduce','```bash','python src/analyze.py','python -m unittest discover -s tests -v','```',
        'SQL lives in `sql/phase2.sql`; all result tables are exported as CSV beside this report.']
    (output/'phase2_findings.md').write_text('\n'.join(lines)+'\n')
    summary={'pooled_correlation':pooled,'candidate_records':counts[0],'proxy_eligible_records':counts[1],
             'zero_minute_review_records':zero,'source_cutoff':str(config.cutoff.date()),
             'outcome_cutoff':str(config.outcome_cutoff.date()),'top_spender':top.iloc[0].club_name,
             'top_recorded_spend_eur':float(top.iloc[0].known_recorded_spend_eur)}
    (output/'summary.json').write_text(json.dumps(summary,indent=2))
    print(json.dumps(summary,indent=2));print(best[['player_name','pl_minutes_per_million']].to_string(index=False))

if __name__=='__main__':main()
