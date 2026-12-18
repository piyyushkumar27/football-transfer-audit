"""Data-backed player profile, fee-state, valuation-parity, keyboard and responsive checks."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[2]
BASE = os.environ.get('BASE_URL', 'http://127.0.0.1:4174')
AUDIT = json.loads((ROOT / 'web/public/data/audit.json').read_text())
MEDIA = json.loads((ROOT / 'web/public/data/media-catalog.json').read_text())
checks = []
errors = []

def check(name, ok=True):
    if not ok:
        raise AssertionError(name)
    checks.append(name)

def open_profile(page, row):
    page.get_by_label('Search players', exact=True).fill(row['player_name'])
    trigger = page.get_by_role('button', name=f"View data profile for {row['player_name']}").first
    expect(trigger).to_be_visible()
    trigger.click()
    dialog = page.get_by_role('dialog', name=row['player_name'])
    expect(dialog).to_be_visible()
    expect(dialog).to_have_attribute('data-player-id', str(row['player_id']))
    return trigger, dialog

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    context = browser.new_context(viewport={'width': 1440, 'height': 1000}, reduced_motion='reduce')
    page = context.new_page()
    requests = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('request', lambda request: requests.append(request.url))
    page.goto(BASE, wait_until='networkidle')
    check('Player profile module is not requested on the initial page load',
          not any('PlayerProfile-' in url for url in requests))
    page.get_by_role('button', name='Value gaps', exact=True).click()
    page.get_by_role('button', name='Not scored', exact=True).click()

    unknown = next(row for row in AUDIT['transfers'] if row['transfer_fee'] is None and row['player_id'] is not None)
    trigger, dialog = open_profile(page, unknown)
    check('Player profile module loads only after an explicit profile request',
          any('PlayerProfile-' in url for url in requests))
    expect(dialog.locator('.profile-fee-summary')).to_contain_text('1 unknown-fee records')
    expect(dialog.locator('.profile-table-wrap').last).to_contain_text('Unknown fee · not treated as zero')
    chart_count = int(dialog.locator('.profile-valuation-chart').get_attribute('data-valuation-row-count'))
    expect(dialog.locator('.profile-valuations-table tbody tr')).to_have_count(chart_count)
    expect(dialog.locator('.profile-valuation-chart svg')).to_have_attribute('aria-label', 'Earlier valuation estimates and model-estimated values. Exact values are listed in the table below.')
    portrait = dialog.locator('.profile-portrait img')
    portrait_id = str(unknown['player_id'])
    if portrait_id in MEDIA['players']:
        if portrait.count():
            expected_file = MEDIA['players'][portrait_id]['src'].rsplit('/', 1)[-1]
            check('Profile portrait, if loaded, is the exact player-ID catalogue entry', expected_file in (portrait.get_attribute('src') or ''))
        else:
            expect(dialog.locator('.profile-portrait .portrait-fallback')).to_be_visible()
            check('Failed sourced portrait falls back to initials without substitution')
    else:
        expect(dialog.locator('.profile-portrait .portrait-fallback')).to_be_visible()
        check('Unlisted portrait uses initials and does not match by name')
    expect(dialog.locator('.profile-rights-note')).to_contain_text('sourced illustrative image')
    expect(dialog.locator('.profile-rights-note a')).to_have_attribute('href', '/data/media-catalog.json')
    check('Unknown-fee profile is matched by player ID and does not display a zero amount')
    check('Profile valuation chart and exact-value table have identical source-row counts', chart_count == dialog.locator('.profile-valuations-table tbody tr').count())
    check('Portrait rights/caveat and credits link are present')

    # Confirm the close button receives focus, the trap wraps, and Escape restores the trigger.
    close = dialog.get_by_role('button', name=f"Close {unknown['player_name']} profile")
    expect(close).to_be_focused()
    page.keyboard.press('Shift+Tab')
    check('Shift+Tab from the first modal control wraps to the last', page.evaluate("document.activeElement.matches('.profile-rights-note a')"))
    page.keyboard.press('Tab')
    expect(close).to_be_focused()
    page.keyboard.press('Escape')
    expect(page.get_by_role('dialog')).to_have_count(0)
    expect(trigger).to_be_focused()
    check('Keyboard focus stays in the modal and Escape closes/restores focus')

    zero = next(row for row in AUDIT['transfers'] if row['transfer_fee'] == 0 and row['player_id'] is not None)
    trigger, dialog = open_profile(page, zero)
    expect(dialog.locator('.profile-fee-summary')).to_contain_text('1 zero-fee records')
    expect(dialog.locator('.profile-table-wrap').last).to_contain_text('Recorded zero fee')
    expect(dialog.locator('.profile-fee-summary')).to_contain_text('0 unknown-fee records')
    check('Recorded zero-fee profile is visibly distinct from unknown fees')
    page.keyboard.press('Escape')

    page.get_by_role('button', name='January lab', exact=True).click()
    january = next(row for row in AUDIT['january'] if row['player_id'] is not None)
    page.get_by_label('Search players', exact=True).fill(january['player_name'])
    jan_trigger = page.get_by_role('button', name=f"View data profile for {january['player_name']}").first
    jan_trigger.click()
    jan_dialog = page.get_by_role('dialog', name=january['player_name'])
    expect(jan_dialog).to_have_attribute('data-player-id', str(january['player_id']))
    expect(jan_dialog.locator('.profile-table-wrap').first).to_contain_text('1 January 2025 screening snapshot')
    expect(jan_dialog.locator('.profile-facts')).to_contain_text(january['last_observed_club'])
    check('January shortlist profile uses dated pipeline fields and labels its observed club as historical')
    page.keyboard.press('Escape')
    page.get_by_role('button', name='Twin finder', exact=True).click()
    page.get_by_label('Search players', exact=True).fill('Mohamed Salah')
    page.locator('.player-options button').first.click()
    twin_trigger = page.get_by_role('button', name='View data profile for Mohamed Salah').first
    twin_trigger.click()
    twin_dialog = page.get_by_role('dialog', name='Mohamed Salah')
    expect(twin_dialog.locator('#profile-twin-title')).to_have_text('Limited per-90 statistics')
    expect(twin_dialog.locator('.profile-twin-facts')).to_contain_text('Goals per 90')
    expect(twin_dialog.locator('.profile-twin-facts')).to_contain_text('Assists per 90')
    check('Twin finder opens a profile with only its dated per-90 source fields')

    for width in (320, 390, 768, 1440):
        page.set_viewport_size({'width': width, 'height': 900})
        check(f'{width}px profile keeps the document free of horizontal overflow', page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
        box = twin_dialog.bounding_box()
        check(f'{width}px profile dialog remains inside the viewport', box is not None and box['x'] >= 0 and box['x'] + box['width'] <= width)
    check('No uncaught browser errors', not errors)
    browser.close()

report = {'passed': len(checks), 'checks': checks, 'errors': errors,
          'renderer': 'Chromium software rendering; not a physical-device benchmark'}
out = ROOT / 'reports/phase5/player-profile-browser-qa.json'
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(json.dumps(report, indent=2) + '\n')
print(json.dumps(report, indent=2))
