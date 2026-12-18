import os
import json
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'reports/street'
OUT.mkdir(exist_ok=True)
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
    page.get_by_role('button', name='Effects: Off').click()
    expect(page.locator('html')).to_have_attribute('data-street-motion', 'off')
    expect(page.locator('html')).to_have_attribute('data-motion', 'off')
    assert page.locator('.street-ticker-track').evaluate("e=>getComputedStyle(e).animationName") == 'none'
    checks.append('Motion Off stops ticker and all decorative continuous animations')
    page.get_by_role('button', name='Effects: Full').click()
    expect(page.locator('html')).to_have_attribute('data-street-motion', 'on')
    assert page.locator('.street-ticker-track').evaluate("e=>getComputedStyle(e).animationName") != 'none'
    checks.append('Motion toggle restores automatic motion')
    page.locator('.hero-media').scroll_into_view_if_needed()
    box = page.locator('.hero-media').bounding_box()
    page.mouse.move(box['x'] + box['width'] * .75, box['y'] + box['height'] * .3)
    page.wait_for_timeout(350)
    assert page.locator('.hero-media').evaluate("e=>e.style.getPropertyValue('--tilt-y')") not in ['', '0deg']
    checks.append('Pointer position drives bounded stadium tilt')
    page.mouse.move(5, 5); page.wait_for_timeout(350)
    assert page.locator('.hero-media').evaluate("e=>e.style.getPropertyValue('--tilt-y')") == '0deg'
    checks.append('Pointer exit resets stadium tilt')
    page.locator('.kpis').scroll_into_view_if_needed(); page.wait_for_timeout(1500)
    assert page.locator('.street-progress').evaluate("e=>getComputedStyle(e).transform") != 'none'
    checks.append('Reading progress reacts to scroll')
    page.evaluate('window.scrollTo(0,0)'); page.wait_for_timeout(700)
    page.screenshot(path=str(OUT / 'desktop.png'))
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    checks.append('Desktop has no page overflow')
    for width in [390, 768]:
        context = browser.new_context(viewport={'width': width, 'height': 844}, reduced_motion='reduce')
        reduced = context.new_page(); reduced.on('pageerror', lambda error: errors.append(str(error)))
        reduced.goto(os.environ.get('BASE_URL', 'http://127.0.0.1:5173'))
        expect(reduced.get_by_role('button', name='Effects: Off')).to_have_attribute('aria-pressed', 'true')
        assert reduced.locator('.street-ticker-track').evaluate("e=>getComputedStyle(e).animationName") == 'none'
        checks.append(f'{width}px reduced motion disables ticker loop')
        assert reduced.evaluate('document.documentElement.scrollWidth<=innerWidth')
        checks.append(f'{width}px no page overflow')
        assert reduced.locator('.club-card').evaluate("e=>getComputedStyle(e).backgroundColor") == 'rgb(240, 242, 245)'
        checks.append(f'{width}px club card retains clean neutral surface')
        reduced.get_by_role('button', name='Toggle navigation').click()
        reduced.get_by_role('button', name='Matchday', exact=True).click()
        expect(reduced.locator('.director-board')).to_be_visible()
        checks.append(f'{width}px mobile navigation is clickable')
        reduced.get_by_role('button', name='Toggle navigation').click()
        reduced.get_by_role('button', name='The audit', exact=True).click()
        reduced.wait_for_timeout(500)
        reduced.screenshot(path=str(OUT / f'mobile-{width}.png'), full_page=True)
        context.close()
    browser.close()
assert not errors, errors
(OUT / 'street_qa.json').write_text(json.dumps({'checks': checks, 'errors': errors}, indent=2))
print(json.dumps({'passed': len(checks), 'errors': errors}))
