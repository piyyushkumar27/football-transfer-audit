"""Render the static Dataset card from committed cleaning and league outputs."""
from __future__ import annotations

import html
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
AUDIT_LOG = ROOT / 'reports/phase1_audit.md'
LEAGUES_JSON = ROOT / 'web/public/data/leagues.json'
INDEX_HTML = ROOT / 'web/index.html'
START = '<!-- DATASET-CARD:START -->'
END = '<!-- DATASET-CARD:END -->'
ROW = re.compile(r'^\|\s*([a-z_]+)\s*\|\s*([\d,]+)\s*\|\s*([\d,]+)\s*\|\s*([\d,]+)\s*\|$')


def read_clean_counts():
    counts = []
    for line in AUDIT_LOG.read_text(encoding='utf-8').splitlines():
        match = ROW.match(line)
        if match:
            table, _raw_rows, clean_rows, _duplicates = match.groups()
            counts.append((table, int(clean_rows.replace(',', ''))))
    if len(counts) != 8:
        raise ValueError(f'Expected eight source tables in {AUDIT_LOG}, found {len(counts)}')
    return counts


def read_season_coverage():
    payload = json.loads(LEAGUES_JSON.read_text(encoding='utf-8'))
    seasons = sorted({
        season['season']
        for league in payload['leagues']
        for season in league['seasons']
    })
    if not seasons:
        raise ValueError(f'No league seasons found in {LEAGUES_JSON}')
    start, end = seasons[0], seasons[-1]
    label = f'{start}/{(start + 1) % 100:02d}–{end}/{(end + 1) % 100:02d}'
    return label, len(seasons)


def render_card():
    counts = read_clean_counts()
    coverage, season_count = read_season_coverage()
    rows = '\n'.join(
        '      <li class="dataset-table-row"><span>'
        + html.escape(table.replace('_', ' ').title())
        + '</span><strong>'
        + f'{count:,}'
        + '</strong></li>'
        for table, count in counts
    )
    return f'''<!-- prettier-ignore -->
<section class="dataset-card" aria-labelledby="dataset-card-title">
  <div class="dataset-card-heading">
    <span class="eyebrow">DATA / PROVENANCE</span>
    <h2 id="dataset-card-title">Dataset</h2>
  </div>
  <div class="dataset-card-facts">
    <p><strong>Source</strong> Kaggle Player Scores (davidcariboo), Transfermarkt-derived</p>
    <p>
      <strong>Coverage</strong> {html.escape(coverage)} · {season_count} seasons. Premier League
      transfer audit; Premier League and La Liga appearance explorer.
    </p>
  </div>
  <div class="dataset-card-tables">
    <h3>Source tables · cleaned rows</h3>
    <ul aria-label="Clean row counts from the Phase 1 audit">
{rows}
    </ul>
  </div>
  <a class="dataset-method-link" href="./?view=method#method-data">
    Methodology and data limitations <span aria-hidden="true">↗</span>
  </a>
</section>'''


def update_index():
    source = INDEX_HTML.read_text(encoding='utf-8')
    if source.count(START) != 1 or source.count(END) != 1:
        raise ValueError('Dataset card markers must occur exactly once in web/index.html')
    before, rest = source.split(START, 1)
    _, after = rest.split(END, 1)
    card = '\n'.join('      ' + line if line else '' for line in render_card().splitlines())
    updated = before + START + '\n' + card + '\n      ' + END + after
    if updated != source:
        INDEX_HTML.write_text(updated, encoding='utf-8')
    return updated != source


if __name__ == '__main__':
    changed = update_index()
    print('Rendered static dataset card from reports/phase1_audit.md and web/public/data/leagues.json' if changed else 'Dataset card already current')
