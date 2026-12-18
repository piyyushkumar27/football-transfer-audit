"""Phase 1: preserve source fields, profile quality and flag uncertainty."""
import argparse
import hashlib
import json
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
KEYS = {'players':['player_id'], 'clubs':['club_id'], 'competitions':['competition_id'],
        'games':['game_id'], 'appearances':['appearance_id'],
        'club_games':['game_id','club_id']}

def flag_transfers(t, cutoff):
    t = t.copy()
    t['transfer_fee_source'] = t['transfer_fee'].astype('string')
    t['transfer_fee'] = pd.to_numeric(t['transfer_fee'], errors='coerce')
    t['fee_missing'] = t['transfer_fee'].isna()
    t['fee_zero'] = t['transfer_fee'].eq(0)
    t['fee_negative'] = t['transfer_fee'].lt(0)
    t['fee_status'] = 'positive'
    t.loc[t.fee_missing, 'fee_status'] = 'unknown'
    t.loc[t.fee_zero, 'fee_status'] = 'zero_unclassified'
    t.loc[t.fee_negative, 'fee_status'] = 'invalid_negative'
    # Nullable booleans: no transfer type in this source. Unknown is NOT False.
    t['is_loan'] = pd.Series(pd.NA, index=t.index, dtype='boolean')
    t['is_free_transfer'] = pd.Series(pd.NA, index=t.index, dtype='boolean')
    t['transfer_type_status'] = 'unknown_source_has_no_type'
    t['date_invalid'] = t.transfer_date.isna()
    t['after_source_cutoff'] = t.transfer_date.gt(pd.Timestamp(cutoff))
    return t

def main(cutoff=None):
    out = ROOT / 'data/processed'; out.mkdir(parents=True, exist_ok=True)
    metadata = json.loads((ROOT/'reports/source_metadata.json').read_text())
    cutoff = cutoff or metadata['lastUpdated'][:10]
    report = {'source_version':metadata['currentVersionNumber'], 'cutoff':cutoff,
              'tables':{}, 'relationships':{}}
    tables = {}
    for path in sorted([*(ROOT/'data/raw').glob('*.csv.gz'), *(ROOT/'data/raw').glob('*.csv.xz')]):
        name = path.name.split('.csv.')[0]
        if name in tables:
            raise ValueError(f'Duplicate compressed source for {name}; keep just one format')
        # Keep raw fee tokens, including blank strings, to distinguish parsing failures.
        df = pd.read_csv(path, low_memory=False)
        original_rows = len(df)
        missing = df.isna().sum().astype(int).to_dict()
        exact_duplicates = int(df.duplicated().sum())
        df = df.drop_duplicates().copy()
        dates = {}
        for col in df.columns:
            if col == 'date' or col.endswith('_date') or col == 'date_of_birth':
                original = df[col].copy()
                df[col] = pd.to_datetime(original, errors='coerce', format='mixed')
                dates[col] = {'invalid_nonmissing':int((original.notna() & df[col].isna()).sum()),
                              'min':str(df[col].min()), 'max':str(df[col].max())}
        key = KEYS.get(name)
        key_duplicates = int(df.duplicated(key).sum()) if key else None
        if key and (key_duplicates or df[key].isna().any().any()):
            raise ValueError(f'Invalid key in {name}; inspect rather than silently discard')
        if name == 'transfers':
            df = flag_transfers(df, cutoff)
        report['tables'][name] = {'raw_rows':original_rows, 'clean_rows':len(df),
            'exact_duplicates_removed':exact_duplicates, 'key':key,
            'key_duplicates':key_duplicates, 'missing':missing,
            'dtypes':df.dtypes.astype(str).to_dict(), 'date_ranges':dates}
        tables[name] = df
        print(name, len(df), flush=True)
    for table, col, parent, parent_col in [
        ('transfers','player_id','players','player_id'),
        ('transfers','from_club_id','clubs','club_id'),
        ('transfers','to_club_id','clubs','club_id'),
        ('appearances','game_id','games','game_id'),
        ('appearances','player_id','players','player_id'),
        ('player_valuations','player_id','players','player_id')]:
        d = tables[table]
        report['relationships'][f'{table}.{col} -> {parent}.{parent_col}'] = int(
            (d[col].notna() & ~d[col].isin(tables[parent][parent_col])).sum())
    comps = tables['competitions']
    pl = comps.loc[comps.name.eq('premier-league') & comps.country_name.eq('England')]
    if len(pl) != 1:
        raise ValueError('Premier League identity is ambiguous')
    competition_id = pl.iloc[0].competition_id
    g = tables['games']
    pg = g[g.competition_id.eq(competition_id)].copy()
    # Membership comes from clubs actually appearing in each historical PL season.
    membership = pd.concat([
        pg[['season','home_club_id']].rename(columns={'home_club_id':'club_id'}),
        pg[['season','away_club_id']].rename(columns={'away_club_id':'club_id'})
    ]).drop_duplicates()
    t = tables['transfers']
    # Transfer-season labels are source-provided; do not infer June season from date.
    parts = t.transfer_season.astype('string').str.extract(r'^(\d{2})/(\d{2})$')
    year = pd.to_numeric(parts[0], errors='coerce')
    # Dataset covers modern football; explicit pivot supports 1990s source records.
    t['season'] = (year + year.lt(80).map({True:2000, False:1900})).astype('Int64')
    t['season_label_invalid'] = year.isna() | ((pd.to_numeric(parts[1], errors='coerce') - year) % 100).ne(1)
    marked = membership.rename(columns={'club_id':'to_club_id'}).assign(pl_destination_in_season=True)
    t = t.merge(marked, on=['season','to_club_id'], how='left', validate='many_to_one')
    t['pl_destination_in_season'] = t.pl_destination_in_season.eq(True)
    t['eligible_pl_record'] = (t.pl_destination_in_season & ~t.after_source_cutoff &
                               ~t.date_invalid & ~t.season_label_invalid)
    # Stable content identifier for tracing an unchanged source row, not a claimed source PK.
    identity = ['player_id','transfer_date','transfer_season','from_club_id','to_club_id',
                'transfer_fee_source','market_value_in_eur','player_name']
    t['record_id'] = t[identity].astype('string').fillna('<NULL>').apply(
        lambda row: hashlib.sha256(json.dumps(row.tolist()).encode()).hexdigest(), axis=1)
    tables['transfers'] = t
    report['transfers'] = {'fee_status':t.fee_status.value_counts().to_dict(),
        'after_cutoff':int(t.after_source_cutoff.sum()),
        'invalid_season':int(t.season_label_invalid.sum()),
        'pl_candidate_rows':int(t.pl_destination_in_season.sum()),
        'eligible_pl_rows':int(t.eligible_pl_record.sum()),
        'eligible_pl_fee_status':t.loc[t.eligible_pl_record,'fee_status'].value_counts().to_dict(),
        'classification_limitation':'Loan and free-transfer status unknown: source has no type field.'}
    report['premier_league'] = {'competition_id':competition_id,
        'matches_by_season':pg.groupby('season').size().to_dict(),
        'clubs_by_season':membership.groupby('season').size().to_dict()}
    for name, df in tables.items():
        df.to_parquet(out/f'{name}.parquet', index=False, compression='zstd', compression_level=9)
    membership.to_parquet(out/'pl_club_seasons.parquet', index=False, compression='zstd', compression_level=9)
    t[t.eligible_pl_record].to_parquet(out/'pl_transfers.parquet', index=False, compression='zstd', compression_level=9)
    (ROOT/'reports/data_quality.json').write_text(json.dumps(report, indent=2))
    lines = ['# Phase 1 — Data quality audit', '',
        f"Source: Kaggle davidcariboo/player-scores, version {report['source_version']}.",
        f'Conservative source cutoff: {cutoff}. Records after this are not treated as completed.', '',
        '## Tables', '| Table | Raw rows | Clean rows | Exact duplicates removed |', '|---|---:|---:|---:|']
    for name, stats in report['tables'].items():
        lines.append(f"| {name} | {stats['raw_rows']:,} | {stats['clean_rows']:,} | {stats['exact_duplicates_removed']:,} |")
    lines += ['', '## Transfer flags', '```json', json.dumps(report['transfers'],indent=2), '```',
        '', '## Unmatched reference rows', '```json',json.dumps(report['relationships'],indent=2),'```',
        '', 'Missing club references are retained: the club dimension is not an exhaustive global directory.',
        '', '## Premier League coverage', '| Season starting | Games | Clubs |','|---|---:|---:|']
    for season, count in report['premier_league']['matches_by_season'].items():
        lines.append(f"| {season} | {count} | {report['premier_league']['clubs_by_season'][season]} |")
    lines += ['', '## Interpretation and limitations',
        '- Numeric zero is not proof of a permanent free transfer. Loan status remains nullable/unknown.',
        '- No wages, signing bonuses, agent fees, add-ons or reliable permanent/loan labels are supplied.',
        '- Fees are nominal source amounts; no currency conversion or inflation adjustment has been applied.',
        '- Exact duplicate rows only are removed. No undocumented transfer business key is assumed.',
        '- Historical PL membership is derived from games, not current club league labels.',
        '- Transfer season labels are preserved. June/July registration conventions can differ from match seasons.',
        '- Future-dated records and incomplete seasons must not be treated as completed outcomes.',
        '- Per-90 features can use goals, assists and cards; this is not a comprehensive style dataset.',
        '- Current club, current value, highest value and latest player descriptors are not historical features.',
        '- The valuation in a transfer row has no independent observation timestamp; do not assume it is pre-transfer.',
        '- No claim about the worst club or signing is made in this phase.']
    (ROOT/'reports/phase1_audit.md').write_text('\n'.join(lines)+'\n')
    print(json.dumps(report['transfers'],indent=2))

if __name__ == '__main__':
    parser=argparse.ArgumentParser(); parser.add_argument('--cutoff')
    main(parser.parse_args().cutoff)
