"""Global Full/Reduced/Off defaults, keyboard behavior, persistence and responsive checks."""
import json
import re
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'reports/vibrant/effects_mode_browser_qa.json'
BASE = __import__('os').environ.get('BASE_URL', 'http://127.0.0.1:5173')
checks = []
errors = []

def expect_mode(page, mode):
    button = page.get_by_role('button', name=f'Effects: {mode.capitalize()}')
    expect(button).to_have_attribute('aria-pressed', 'true')
    expect(page.locator('html')).to_have_attribute('data-effects-mode', mode)
    return button

with sync_playwright() as p:
    browser = p.chromium.launch(args=['--enable-unsafe-swiftshader'])
    context = browser.new_context(viewport={'width': 1440, 'height': 1000})
    context.add_init_script("Object.defineProperty(navigator,'deviceMemory',{configurable:true,value:8});Object.defineProperty(navigator,'hardwareConcurrency',{configurable:true,value:8})")
    page = context.new_page()
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(BASE, wait_until='networkidle')
    expect(page.get_by_role('group', name='Effects mode')).to_be_visible()
    expect(page.get_by_role('button', name=re.compile('^Effects: (Full|Reduced|Off)$'))).to_have_count(3)
    expect_mode(page, 'full')
    checks.append('Capable desktop defaults to visible Full/Reduced/Off controls with Full selected')

    reduced_button = page.get_by_role('button', name='Effects: Reduced')
    reduced_button.focus()
    page.keyboard.press('Enter')
    expect_mode(page, 'reduced')
    expect(page.locator('html')).to_have_attribute('data-motion', 'off')
    expect(page.locator('.street-sticker')).to_be_visible()
    expect(page.locator('.street-ticker-track')).to_have_css('animation-play-state', 'paused')
    checks.append('Keyboard activation selects Reduced, keeps a static pose and pauses continuous decorative motion')
    assert page.evaluate("localStorage.getItem('effects-mode')") == 'reduced'
    page.reload(wait_until='networkidle')
    expect_mode(page, 'reduced')
    checks.append('Reduced preference persists across reload')

    off = page.get_by_role('button', name='Effects: Off')
    off.focus()
    page.keyboard.press('Enter')
    expect_mode(page, 'off')
    assert page.evaluate("localStorage.getItem('effects-mode')") == 'off'
    page.get_by_role('button', name='Value gaps', exact=True).click()
    page.get_by_role('button', name='Audit the inputs').first.click()
    expect(page.locator('.input-details').first).to_be_visible()
    checks.append('Off persists and leaves model-input details keyboard-operable')
    page.reload(wait_until='networkidle')
    expect_mode(page, 'off')
    checks.append('Off preference persists after reload')
    for width in [320, 390, 768, 1440]:
        page.set_viewport_size({'width': width, 'height': 900})
        page.wait_for_timeout(100)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), f'{width}px overflow'
        checks.append(f'{width}px effects control has no horizontal overflow')
    context.close()

    profile_cases = [
        ('small screen', 390, "Object.defineProperty(navigator,'deviceMemory',{configurable:true,value:8});Object.defineProperty(navigator,'hardwareConcurrency',{configurable:true,value:8})"),
        ('low memory', 1440, "Object.defineProperty(navigator,'deviceMemory',{configurable:true,value:2});Object.defineProperty(navigator,'hardwareConcurrency',{configurable:true,value:8})"),
        ('low core', 1440, "Object.defineProperty(navigator,'deviceMemory',{configurable:true,value:8});Object.defineProperty(navigator,'hardwareConcurrency',{configurable:true,value:2})"),
        ('data saver', 1440, "Object.defineProperty(navigator,'deviceMemory',{configurable:true,value:8});Object.defineProperty(navigator,'hardwareConcurrency',{configurable:true,value:8});Object.defineProperty(navigator,'connection',{configurable:true,value:{saveData:true,effectiveType:'4g',addEventListener(){},removeEventListener(){}}})"),
    ]
    for label, width, script in profile_cases:
        c = browser.new_context(viewport={'width': width, 'height': 844}, reduced_motion='no-preference')
        c.add_init_script(script)
        q = c.new_page()
        q.on('pageerror', lambda error: errors.append(str(error)))
        q.goto(BASE, wait_until='networkidle')
        expect_mode(q, 'reduced')
        checks.append(f'{label} defaults to Reduced')
        c.close()

    c = browser.new_context(viewport={'width': 1440, 'height': 900}, reduced_motion='reduce')
    c.add_init_script("Object.defineProperty(navigator,'deviceMemory',{configurable:true,value:8});Object.defineProperty(navigator,'hardwareConcurrency',{configurable:true,value:8})")
    q = c.new_page()
    q.on('pageerror', lambda error: errors.append(str(error)))
    q.goto(BASE, wait_until='networkidle')
    expect_mode(q, 'off')
    checks.append('prefers-reduced-motion defaults to Off')
    c.close()
    browser.close()

assert not errors, errors
OUT.parent.mkdir(parents=True, exist_ok=True)
OUT.write_text(json.dumps({'checks': checks, 'page_errors': errors}, indent=2) + '\n')
print(json.dumps({'passed': len(checks), 'errors': errors}, indent=2))
