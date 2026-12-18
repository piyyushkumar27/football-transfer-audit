"""Portrait deck, control policy and responsive baseline checks."""
import os
import json
import re
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
out = Path(__file__).resolve().parents[2] / 'reports/redesign'
out.mkdir(exist_ok=True)
checks = []
errors = []
with sync_playwright() as p:
    browser = p.chromium.launch(args=['--enable-unsafe-swiftshader'])
    desktop = browser.new_context(viewport={'width': 1440, 'height': 1000})
    desktop.add_init_script("Object.defineProperty(navigator,'deviceMemory',{configurable:true,value:8});Object.defineProperty(navigator,'hardwareConcurrency',{configurable:true,value:8})")
    page = desktop.new_page()
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(os.environ.get('BASE_URL', 'http://127.0.0.1:5173'))
    expect(page.locator('.hero-visual')).to_have_attribute('data-3d', 'ready')
    expect(page.locator('.hero-player-card img')).to_have_count(3)
    expect(page.locator('.photo-pause')).to_have_count(0)
    expect(page.get_by_role('button', name=re.compile('Pause|Resume'))).to_have_count(0)
    checks.append('Portrait deck retains three sourced cards with no pause/resume controls')
    initial = int(page.locator('.photo-deck').get_attribute('data-active'))
    page.wait_for_timeout(3900)
    advanced = int(page.locator('.photo-deck').get_attribute('data-active'))
    assert advanced != initial
    checks.append('Visible portrait deck advances automatically')
    page.get_by_role('button', name='Next player photo').click()
    assert int(page.locator('.photo-deck').get_attribute('data-active')) == (advanced + 1) % 3
    checks.append('Next portrait interaction advances to the next card')
    page.get_by_role('button', name='Previous player photo').click()
    assert int(page.locator('.photo-deck').get_attribute('data-active')) == advanced
    checks.append('Previous portrait interaction returns to the prior card')
    page.mouse.move(10, 10)
    page.locator('.stats-grid').scroll_into_view_if_needed() if page.locator('.stats-grid').count() else page.mouse.wheel(0, 850)
    page.wait_for_timeout(1400)
    page.evaluate('window.scrollTo(0,0)')
    page.wait_for_timeout(300)
    page.screenshot(path=str(out / 'desktop.png'), full_page=True)
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    checks.append('Desktop has no horizontal overflow')
    for width in [390, 768]:
        context = browser.new_context(viewport={'width': width, 'height': 844}, reduced_motion='reduce')
        reduced = context.new_page()
        reduced.on('pageerror', lambda error: errors.append(str(error)))
        reduced.goto(os.environ.get('BASE_URL', 'http://127.0.0.1:5173'))
        expect(reduced.locator('.hero-player-card img')).to_have_count(3)
        expect(reduced.locator('.photo-pause')).to_have_count(0)
        active = int(reduced.locator('.photo-deck').get_attribute('data-active'))
        reduced.wait_for_timeout(3800)
        assert int(reduced.locator('.photo-deck').get_attribute('data-active')) == active
        reduced.get_by_role('button', name='Next player photo').click()
        assert int(reduced.locator('.photo-deck').get_attribute('data-active')) != active
        assert reduced.evaluate('document.documentElement.scrollWidth<=innerWidth')
        checks.append(f'{width}px reduced-motion deck is static/manual and has no overflow')
        reduced.screenshot(path=str(out / f'mobile-{width}.png'), full_page=True)
        context.close()
    browser.close()
assert not errors, errors
(out / 'redesign_qa.json').write_text(json.dumps({'checks': checks, 'errors': errors}, indent=2))
print(json.dumps({'checks': checks, 'errors': errors}, indent=2))
