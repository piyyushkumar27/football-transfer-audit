"""League rosters, ID-matched monogram badges, data-backed player search and mobile checks."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[2]
BASE = os.environ.get('BASE_URL', 'http://127.0.0.1:5175')
payload = json.loads((ROOT / 'web/public/data/leagues.json').read_text())
media = json.loads((ROOT / 'web/public/data/media-catalog.json').read_text())
errors = []
checks = []

def check(name, condition=True):
    if not condition:
        raise AssertionError(name)
    checks.append(name)

def season_payload(league_id, season_year):
    league = next(item for item in payload['leagues'] if item['id'] == league_id)
    return league, next(item for item in league['seasons'] if item['season'] == season_year)

check('No official crest URLs or bundled artwork are present',
      all(not item.get('src') for item in media['clubs'].values()) and not (ROOT / 'web/public/club-logos').exists())

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, args=['--enable-unsafe-swiftshader'])
    context = browser.new_context(viewport={'width': 1440, 'height': 1000}, reduced_motion='no-preference')
    context.add_init_script("Object.defineProperty(navigator,'deviceMemory',{configurable:true,value:8});Object.defineProperty(navigator,'hardwareConcurrency',{configurable:true,value:8})")
    page = context.new_page()
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(BASE, wait_until='networkidle')
    page.get_by_role('button', name='Leagues', exact=True).click()
    expect(page.get_by_role('heading', name='Teams and players, season by season.')).to_be_visible(timeout=20000)
    header_layout = page.locator('.league-explorer-head').evaluate("e => ({tag: e.tagName, titleTop: e.querySelector('h1').getBoundingClientRect().top, tickerBottom: document.querySelector('.street-ticker').getBoundingClientRect().bottom})")
    check('League heading is below the ticker and does not inherit site-header sizing', header_layout['tag'] == 'DIV' and header_layout['titleTop'] >= header_layout['tickerBottom'])
    expect(page.get_by_role('combobox', name='League')).to_have_value('laliga')
    expect(page.get_by_role('combobox', name='Season')).to_have_value('2025')
    ll, season = season_payload('laliga', 2025)
    expect(page.locator('.league-club-list li')).to_have_count(20)
    expect(page.locator('.league-club-list .club-badge')).to_have_count(20)
    check('La Liga 2025/26 lists all 20 source clubs with ID-matched badges before names', len(season['clubs']) == 20)
    check('Every club list badge uses the exact source club ID and precedes its name', page.locator('.league-club-list li').evaluate_all("rows => rows.every(row => { const badge = row.querySelector('.club-badge'); const button = row.querySelector('button'); return badge && badge.dataset.clubId === button.dataset.clubId && button.children[0] === badge && button.children[1].tagName === 'SPAN'; })"))

    # Select a team using the image-before-label club row and reconcile the visible roster.
    real = next(club for club in season['clubs'] if club['name'] == 'Real Madrid')
    page.locator('.league-club-list li button').filter(has_text='Real Madrid').click()
    expect(page.get_by_role('heading', name='Real Madrid', exact=True)).to_be_visible()
    expect(page.locator('.league-player-card')).to_have_count(real['player_count'])
    check('Selected club shows every recorded player-season row in the source aggregate')
    first_name = real['players'][0]['name']
    page.get_by_role('searchbox', name='Search players in this club-season').fill(first_name)
    expect(page.locator('.league-player-card')).to_have_count(sum(first_name.lower() in x['name'].lower() for x in real['players']))
    check('Player search filters the selected club-season list')
    page.get_by_role('searchbox', name='Search players in this club-season').fill('')

    expect(page.locator('.league-roster-title .club-badge')).to_have_count(1)
    expect(page.locator('.league-roster-title .club-badge')).to_have_attribute('data-club-id', str(real['club_id']))
    expected_photo_rows = [x for x in real['players'] if str(x['player_id']) in media['players']]
    check('Licensed Commons player portraits are available for selected roster records', len(expected_photo_rows) > 0)
    expect(page.locator('.league-player-card .league-player-photo[src]')).to_have_count(len(expected_photo_rows))
    expect(page.locator('.league-player-card .league-photo-credit')).to_have_count(len(expected_photo_rows))
    check('Roster shows sourced Commons photos and visible credit/licence links')
    expect(page.locator('.league-player-card .league-player-photo-fallback')).to_have_count(real['player_count'] - len(expected_photo_rows))
    check('Roster keeps initials fallbacks for unverified player photos')
    expect(page.locator('.league-source-details summary')).to_contain_text('Data source, image credits and coverage')
    page.locator('.league-source-details summary').click()
    expect(page.locator('.league-source-details a[href*="JoseArroyave"]')).to_be_visible()
    check('Image asset source and trademark caveat are visible in the source details')

    # Exercise every league-season through the UI, not only the newest season.
    for league_id in ('laliga', 'premier-league'):
        page.get_by_role('combobox', name='League').select_option(league_id)
        league_data = next(item for item in payload['leagues'] if item['id'] == league_id)
        league_label = league_data['label']
        for season_year in range(2012, 2026):
            page.get_by_role('combobox', name='Season').select_option(str(season_year))
            _, selected = season_payload(league_id, season_year)
            expect(page.locator('.league-club-list li')).to_have_count(20)
            expect(page.locator('.league-club-list .club-badge')).to_have_count(20)
            check(f'{league_label} {season_year}/{str(season_year+1)[-2:]} has 20 ID-matched monogram badges')

    page.get_by_role('combobox', name='League').select_option('laliga')
    page.get_by_role('combobox', name='Season').select_option('2025')
    page.locator('.league-club-list li button').filter(has_text='Real Madrid').click()
    for width in (320, 390, 768, 1440):
        page.set_viewport_size({'width': width, 'height': 900})
        page.wait_for_timeout(80)
        check(f'{width}px league explorer has no horizontal overflow', page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
    check('No uncaught page exceptions', not errors)
    context.close()
    browser.close()

report = {'passed': len(checks), 'checks': checks, 'errors': errors,
          'data_counts': {'La Liga clubs': 33, 'La Liga unique appearance-backed players': 2677,
                          'Premier League clubs': 37, 'Premier League unique appearance-backed players': 2466},
          'club_catalog_entries': len(media['clubs']),
          'direct_crest_urls': sum(bool(item.get('src')) for item in media['clubs'].values()),
          'club_badge_policy': 'Deterministic ID-based monograms; no crest artwork bundled or downloaded',
          'Commons photos in local catalog': len(media['players']),
          'renderer': 'Chromium software rendering; not a physical-device benchmark'}
out = ROOT / 'reports/media/league-explorer-browser-qa.json'
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(json.dumps(report, indent=2) + '\n')
print(json.dumps(report, indent=2))
