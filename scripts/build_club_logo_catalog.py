"""Build club source metadata without downloading or bundling crest artwork.

Club badges intentionally render deterministic neutral monograms. Existing source-page,
license and trademark notes are retained for auditability; direct image URLs are omitted.
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'web/public/data'
MEDIA_CATALOG = DATA / 'media-catalog.json'
REPOSITORY = 'https://github.com/JoseArroyave/football-logos'


def main():
    leagues = json.loads((DATA / 'leagues.json').read_text(encoding='utf-8'))
    previous = json.loads(MEDIA_CATALOG.read_text(encoding='utf-8'))
    previous_clubs = previous.get('clubs', {})
    clubs = {}
    for league in leagues['leagues']:
        for season in league['seasons']:
            for club in season['clubs']:
                key = str(club['club_id'])
                if key in clubs:
                    continue
                old = previous_clubs.get(key, {})
                entry = {'name': club['name']}
                for field in ('repository', 'source_page', 'license', 'trademark_note', 'sha256'):
                    if old.get(field):
                        entry[field] = old[field]
                clubs[key] = entry

    catalog = {
        **previous,
        'clubs': clubs,
        'repository': previous.get('repository', REPOSITORY),
        'repository_license_note': (
            'Source page metadata is retained for attribution; crest artwork is not bundled '
            'or downloaded by this project. Club marks remain third-party trademarks.'
        ),
    }
    MEDIA_CATALOG.write_text(
        json.dumps(catalog, ensure_ascii=False, separators=(',', ':')),
        encoding='utf-8',
    )
    missing = [
        {'club_id': int(club_id), 'name': club['name']}
        for club_id, club in sorted(clubs.items(), key=lambda item: int(item[0]))
    ]
    report = {
        'club_count': len(clubs),
        'direct_crest_urls': 0,
        'monogram_fallback_count': len(missing),
        'monogram_fallbacks': missing,
        'catalog': str(MEDIA_CATALOG.relative_to(ROOT)),
        'source_repository': REPOSITORY,
        'artwork_downloaded_or_bundled': False,
    }
    report_path = ROOT / 'reports/media/club-logo-coverage.json'
    report_path.parent.mkdir(parents=True, exist_ok=True)
    report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps({key: value for key, value in report.items() if key != 'monogram_fallbacks'}, indent=2))


if __name__ == '__main__':
    main()
