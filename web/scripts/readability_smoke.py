"""Checks small-screen type floors, chart readability and page-level overflow."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[2]
BASE = os.environ.get('BASE_URL', 'http://127.0.0.1:4174')
checks = []
errors = []

def check(name, ok=True):
    if not ok:
        raise AssertionError(name)
    checks.append(name)

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    for width in (320, 390, 768, 1440):
        page = browser.new_page(viewport={'width': width, 'height': 920}, reduced_motion='reduce')
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(BASE, wait_until='networkidle')
        expect(page.locator('.ranking')).to_be_visible()
        targets = {
            'ranking headers': '.ranking th',
            'spend chart labels': '.club-chart-tick',
            'chart caption': '.panel-caption',
        }
        minimum = 10 if width <= 480 else 8
        for label, selector in targets.items():
            target = page.locator(selector).first
            expect(target).to_be_visible()
            size = target.evaluate('(e) => parseFloat(getComputedStyle(e).fontSize)')
            check(f'{width}px {label} font size is at least {minimum}px', size >= minimum)
        check(f'{width}px page has no horizontal overflow',
              page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
        page.close()
    check('No uncaught browser JavaScript errors', not errors)
    browser.close()

report = {'passed': len(checks), 'checks': checks, 'errors': errors,
          'renderer': 'Chromium software rendering; not a physical-device benchmark'}
out = ROOT / 'reports/master/readability-browser-qa.json'
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(json.dumps(report, indent=2) + '\n')
print(json.dumps(report, indent=2))
