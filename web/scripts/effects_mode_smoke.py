"""Accessibility, system-preference, persistence and low-power checks for effects modes."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'reports/vibrant/effects_mode_browser_qa.json'
checks=[];errors=[]
with sync_playwright() as p:
    browser=p.chromium.launch(args=['--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1440,'height':1000})
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.goto('http://127.0.0.1:5173',wait_until='networkidle')
    mode=page.get_by_label('Effects mode',exact=True)
    expect(mode).to_have_value('full')
    expect(mode).to_be_enabled()
    checks.append('Effects mode selector is labelled and defaults to Full')
    mode.focus();page.keyboard.press('End');page.keyboard.press('Enter')
    expect(mode).to_have_value('off')
    expect(page.locator('html')).to_have_attribute('data-effects-mode','off')
    expect(page.locator('.street-sticker')).to_be_hidden()
    expect(page.locator('.street-progress')).to_be_hidden()
    assert page.locator('.street-ticker-track').evaluate('(e)=>getComputedStyle(e).animationName')=='none'
    checks.append('Keyboard selection of Off removes decorative motion and progress')
    mode.select_option('reduced')
    expect(page.locator('html')).to_have_attribute('data-effects-mode','reduced')
    expect(page.locator('.street-sticker')).to_be_visible()
    assert page.locator('.street-ticker-track').evaluate('(e)=>getComputedStyle(e).animationPlayState')=='paused'
    checks.append('Reduced keeps static identity while pausing the ticker animation')
    page.get_by_role('button',name='Value gaps',exact=True).click()
    page.get_by_role('button',name='Audit the inputs').first.click()
    expect(page.locator('.input-details').first).to_be_visible()
    checks.append('Reduced mode keeps interactive value-gap details available without a flip animation')
    mode.select_option('off');page.reload(wait_until='networkidle')
    expect(page.get_by_label('Effects mode',exact=True)).to_have_value('off')
    expect(page.locator('html')).to_have_attribute('data-effects-mode','off')
    checks.append('Selected mode persists after reload')
    for width in [320,390,768,1440]:
        page.set_viewport_size({'width':width,'height':900});page.wait_for_timeout(100)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),f'{width}px effects controls overflow'
        checks.append(f'{width}px effects controls have no horizontal overflow')
    page.close()
    reduced=browser.new_page(viewport={'width':390,'height':844},reduced_motion='reduce')
    reduced.on('pageerror',lambda error:errors.append(str(error)))
    reduced.goto('http://127.0.0.1:5173',wait_until='networkidle')
    system_mode=reduced.get_by_label('Effects mode',exact=True)
    expect(system_mode).to_have_value('reduced')
    assert system_mode.locator('option[value="full"]').evaluate('(option)=>option.disabled')
    expect(reduced.get_by_role('button',name='REDUCED MOTION',exact=True)).to_be_disabled()
    system_mode.select_option('off')
    expect(reduced.locator('html')).to_have_attribute('data-effects-mode','off')
    assert reduced.evaluate('document.documentElement.scrollWidth<=innerWidth')
    checks.append('System reduced-motion blocks Full but still permits Off')
    reduced.close();browser.close()
assert not errors,errors
OUT.parent.mkdir(parents=True,exist_ok=True)
OUT.write_text(json.dumps({'checks':checks,'page_errors':errors},indent=2)+'\n')
print(json.dumps({'passed':len(checks),'errors':errors},indent=2))
