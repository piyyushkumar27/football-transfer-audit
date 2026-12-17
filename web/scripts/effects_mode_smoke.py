"""Motion Off toggle, system preference, persistence and control-policy checks."""
import json
import re
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'reports/vibrant/effects_mode_browser_qa.json'
BASE = 'http://127.0.0.1:5173'
checks = []
errors = []
with sync_playwright() as p:
    browser = p.chromium.launch(args=['--enable-unsafe-swiftshader'])
    context = browser.new_context(viewport={'width': 1440, 'height': 1000})
    page = context.new_page()
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(BASE, wait_until='networkidle')
    toggle = page.get_by_role('button', name=re.compile('^Motion on'))
    expect(toggle).to_have_count(1)
    expect(toggle).to_have_attribute('aria-pressed', 'false')
    expect(toggle).to_be_visible()
    expect(toggle.locator('svg')).to_have_attribute('aria-hidden', 'true')
    expect(page.locator('.street-effects-control')).to_have_count(0)
    expect(page.get_by_role('button', name=re.compile('Pause|Resume|Effects mode|FX MODE', re.I))).to_have_count(0)
    checks.append('One footer Motion icon is accessible; pause/resume and Full/Reduced/Off controls are absent')
    toggle.focus()
    page.keyboard.press('Enter')
    off = page.get_by_role('button', name=re.compile('^Motion off'))
    expect(off).to_have_attribute('aria-pressed', 'true')
    expect(page.locator('html')).to_have_attribute('data-effects-mode', 'off')
    expect(page.locator('html')).to_have_attribute('data-motion', 'off')
    expect(page.locator('.street-sticker')).to_be_hidden()
    expect(page.locator('.street-progress')).to_be_hidden()
    assert page.locator('.street-ticker-track').evaluate('(e)=>getComputedStyle(e).animationName') == 'none'
    assert page.evaluate("localStorage.getItem('motion-off')") == 'true'
    checks.append('Keyboard activation turns motion Off, applies a static scene and persists the preference')
    page.get_by_role('button', name='Value gaps', exact=True).click()
    page.get_by_role('button', name='Audit the inputs').first.click()
    expect(page.locator('.input-details').first).to_be_visible()
    checks.append('Motion Off keeps value-gap details interactive with no flip tween')
    page.reload(wait_until='networkidle')
    expect(page.get_by_role('button', name=re.compile('^Motion off'))).to_have_attribute('aria-pressed', 'true')
    expect(page.locator('html')).to_have_attribute('data-effects-mode', 'off')
    checks.append('Motion Off persists after reload')
    for width in [320, 390, 768, 1440]:
        page.set_viewport_size({'width': width, 'height': 900})
        page.wait_for_timeout(100)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), f'{width}px overflow'
        checks.append(f'{width}px Motion Off view has no horizontal overflow')
    context.close()
    reduced = browser.new_page(viewport={'width': 390, 'height': 844}, reduced_motion='reduce')
    reduced.on('pageerror', lambda error: errors.append(str(error)))
    reduced.goto(BASE, wait_until='networkidle')
    system_toggle = reduced.get_by_role('button', name=re.compile('^Motion off because reduced motion'))
    expect(system_toggle).to_be_disabled()
    expect(system_toggle).to_have_attribute('aria-pressed', 'true')
    expect(reduced.locator('html')).to_have_attribute('data-effects-mode', 'reduced')
    assert reduced.evaluate('document.documentElement.scrollWidth<=innerWidth')
    checks.append('System reduced-motion keeps one labeled Off toggle disabled and renders a static view')
    reduced.close()
    browser.close()
assert not errors, errors
OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(json.dumps({'checks': checks, 'page_errors': errors}, indent=2) + '\n')
print(json.dumps({'passed': len(checks), 'errors': errors}, indent=2))
