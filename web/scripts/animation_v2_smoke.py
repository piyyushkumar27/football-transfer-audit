"""Animation v2 interaction and scroll checks in Chromium software rendering."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[2]
BASE = os.environ.get('BASE_URL', 'http://127.0.0.1:5173')
checks = []
errors = []

def check(name, condition=True):
    if not condition:
        raise AssertionError(name)
    checks.append(name)

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, args=['--enable-unsafe-swiftshader'])
    context = browser.new_context(viewport={'width': 1440, 'height': 1000}, reduced_motion='no-preference')
    context.add_init_script("Object.defineProperty(navigator,'deviceMemory',{configurable:true,value:8});Object.defineProperty(navigator,'hardwareConcurrency',{configurable:true,value:8})")
    page = context.new_page()
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(BASE)
    expect(page.locator('.hero-question')).to_be_visible()
    page.wait_for_timeout(1200)
    token_values = page.evaluate("""() => {
      const s = getComputedStyle(document.documentElement);
      return {
        hero: s.getPropertyValue('--motion-duration-hero').trim(),
        page: s.getPropertyValue('--motion-duration-page').trim(),
        scroll: s.getPropertyValue('--motion-duration-scroll').trim(),
        load: s.getPropertyValue('--motion-duration-loading').trim(),
        hover: s.getPropertyValue('--motion-duration-hover').trim(),
        press: s.getPropertyValue('--motion-duration-press').trim(),
      };
    }""")
    check('Motion tokens encode requested 600/350/200/150ms timings', token_values == {
        'hero': '.6s', 'page': '.35s', 'scroll': '.6s', 'load': '.9s', 'hover': '.2s', 'press': '.15s'
    })

    cta = page.locator('.hero-actions .primary')
    cta.scroll_into_view_if_needed()
    cta.hover()
    page.wait_for_timeout(250)
    hover_scale = cta.evaluate("e => new DOMMatrix(getComputedStyle(e).transform).a")
    hover_shadow = cta.evaluate("e => getComputedStyle(e).boxShadow")
    check('CTA hover scales to 1.03 and applies a soft shadow', abs(hover_scale - 1.03) < .01 and '4px' in hover_shadow)
    page.wait_for_timeout(220)
    page.mouse.down()
    press_animation = cta.evaluate("e => ({name: getComputedStyle(e).animationName, duration: getComputedStyle(e).animationDuration})")
    check('CTA press runs the 150ms press-and-return keyframe', press_animation == {'name': 'cta-press-return', 'duration': '0.15s'})
    page.mouse.up()

    dots = page.locator('.loading-dots')
    expect(dots).to_have_count(0)
    anim = page.evaluate("""() => {
      const dots = document.createElement('span'); dots.className = 'loading-dots';
      dots.innerHTML = '<i></i><i></i><i></i>'; document.body.appendChild(dots);
      return [...dots.children].map(e => ({duration: getComputedStyle(e).animationDuration, delay: getComputedStyle(e).animationDelay}));
    }""")
    check('Three loading dots loop with 200ms stagger', [x['delay'] for x in anim] == ['0s', '0.2s', '0.4s'] and all(x['duration'] == '0.9s' for x in anim))

    panel = page.locator('.chart-grid .panel').first
    panel.scroll_into_view_if_needed()
    page.wait_for_timeout(750)
    final_opacity = float(panel.evaluate("e => getComputedStyle(e).opacity"))
    check('Intersection-triggered panel reaches full opacity after entering the viewport', final_opacity > .99)

    tile = page.locator('.finding-tile').first
    tile.scroll_into_view_if_needed()
    tile.hover()
    page.wait_for_timeout(250)
    tile_transform = tile.evaluate("e => new DOMMatrix(getComputedStyle(e).transform).m42")
    check('Feature tile hover elevates by five pixels', abs(tile_transform + 5) < 1)

    page.get_by_role('button', name='Value gaps', exact=True).click()
    expect(page.locator('.tab-view')).to_be_visible()
    page.wait_for_timeout(850)
    x = page.locator('.tab-view').evaluate("e => new DOMMatrix(getComputedStyle(e).transform).m41")
    check('Page transition settles at the incoming zero-x position', abs(x) < 1)
    check('No uncaught browser exceptions', not errors)
    browser.close()

print(json.dumps({'passed': len(checks), 'checks': checks, 'errors': errors,
                  'renderer': 'Chromium software rendering; not a physical-device FPS benchmark'}, indent=2))
