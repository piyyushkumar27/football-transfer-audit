"""Matches rendered Dataset card values to committed cleaning and league outputs."""
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from scripts.dataset_card import read_clean_counts, read_season_coverage

BASE = os.environ.get('BASE_URL', 'http://127.0.0.1:4173/')
checks = []
def check(name, ok=True):
    if not ok:
        raise AssertionError(name)
    checks.append(name)

expected = [(name.replace('_', ' ').title(), count) for name, count in read_clean_counts()]
coverage, seasons = read_season_coverage()
with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    for width in (320, 390, 768, 1440):
        page = browser.new_page(viewport={'width': width, 'height': 900})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(BASE, wait_until='networkidle')
        card = page.locator('.dataset-card')
        card.scroll_into_view_if_needed()
        expect(page.get_by_role('heading', name='Dataset', exact=True)).to_be_visible()
        actual = card.locator('.dataset-table-row').evaluate_all("rows => rows.map(row => [row.querySelector('span').textContent.trim(), Number(row.querySelector('strong').textContent.replaceAll(',', ''))])")
        check(f'{width}px all eight clean row counts match reports/phase1_audit.md', actual == [list(row) for row in expected])
        facts = card.locator('.dataset-card-facts').inner_text()
        check(f'{width}px coverage matches committed leagues.json season span', coverage in facts and f'{seasons} seasons' in facts)
        link = card.get_by_role('link', name='Methodology and data limitations')
        box = link.bounding_box()
        check(f'{width}px methodology link has a 44px target', box is not None and box['height'] >= 44)
        check(f'{width}px no horizontal overflow', page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
        check(f'{width}px no uncaught browser exceptions', not errors)
        if width == 1440:
            link.click()
            expect(page.locator('.methodology-page')).to_be_visible()
            expect(page.get_by_role('heading', name='HOW THIS AUDIT WORKS.')).to_be_visible()
            check('Dataset card link opens the Methodology page')
        page.close()
    browser.close()
print({'passed': len(checks), 'checks': checks})
