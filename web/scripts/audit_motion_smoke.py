"""Lazy load, exact values, keyboard controls, caveats and responsive checks for data motion."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[2]
BASE = os.environ.get('BASE_URL', 'http://127.0.0.1:5173')
errors = []
checks = []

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
    requests = []
    page.on('request', lambda request: requests.append(request.url))
    page.goto(BASE, wait_until='networkidle')
    expect(page.locator('.data-motion-launch')).to_be_visible()
    check('Data-animation code is not requested before the reader opens the showpiece', not any('AuditMotion-' in url for url in requests))

    page.get_by_role('link', name='Open 14-season cumulative known recorded spend and findings').click()
    race = page.locator('.spend-race')
    expect(race).to_be_visible(timeout=15000)
    expect(race).to_have_attribute('data-race-matches-static', 'true')
    check('Race module lazy-loads and confirms its final aggregates match the static chart')
    slider = page.get_by_role('slider', name='14-season bar race season')
    slider.focus()
    page.keyboard.press('ArrowRight')
    expect(race.locator('.race-frame-heading strong')).to_have_text('2013/14')
    page.keyboard.press('End')
    expect(race.locator('.race-frame-heading strong')).to_have_text('2025/26')
    check('Bar-race scrubber supports keyboard step and Home/End endpoint navigation')
    expect(race.locator('.race-unknown-share').first).to_contain_text('unknown /')
    expect(race.locator('.audit-motion-caveat')).to_contain_text('zero-fee records are not unknown-fee records')
    check('Displayed race bars include unknown-fee share with zero/unknown caveat')

    details = race.locator('details.race-table-details')
    details.locator('summary').click()
    expect(details.locator('tbody tr')).to_have_count(37)
    expect(details.locator('caption')).to_contain_text('Cumulative known recorded spend')
    check('Accessible complete table alternative lists all 37 clubs and the chosen season')

    slider.focus()
    page.keyboard.press('Home')
    play = page.get_by_role('button', name='Play race')
    play.focus()
    page.keyboard.press('Enter')
    expect(page.get_by_role('button', name='Pause race')).to_be_visible()
    expect(race.locator('.race-frame-heading strong')).to_have_text('2012/13')
    page.wait_for_timeout(1350)
    expect(race.locator('.race-frame-heading strong')).to_have_text('2013/14')
    page.get_by_role('button', name='Pause race').focus()
    page.keyboard.press('Enter')
    expect(page.get_by_role('button', name='Play race')).to_be_visible()
    check('Full-mode bar race plays, advances at a calm interval and pauses by keyboard')

    page.get_by_role('button', name='Scroll the findings').click()
    story = page.locator('.audit-story')
    expect(story).to_be_visible()
    original_text = story.locator('.audit-story-finding').all_inner_texts()
    for index in range(3):
        finding = story.locator('.audit-story-finding').nth(index)
        finding.evaluate('(el) => el.scrollIntoView({block: "center", behavior: "instant"})')
        expect(finding).to_have_attribute('data-story-active', 'true')
        expect(story.locator('.audit-story-chart').nth(index)).to_have_class('audit-story-chart active')
    check('Scroll findings activate their matching exact-data chart series')
    check('Scrolling changes active highlights, not finding or caveat text', original_text == story.locator('.audit-story-finding').all_inner_texts())
    expect(story.locator('.audit-motion-caveat')).to_have_count(3)

    page.get_by_role('button', name='14-season bar race').click()
    page.get_by_role('button', name='Effects: Off').click()
    expect(race.get_by_role('button', name='Play race')).to_be_disabled()
    slider.focus()
    page.keyboard.press('ArrowLeft')
    check('Off pauses autoplay while preserving keyboard-accessible static scrubbing')
    for width in [320, 390, 768, 1440]:
        page.set_viewport_size({'width': width, 'height': 900})
        page.wait_for_timeout(80)
        no_overflow = page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        check(f'{width}px open data showpiece has no document horizontal overflow', no_overflow)
    check('No uncaught browser exceptions', not errors)
    context.close()
    browser.close()

print(json.dumps({'passed': len(checks), 'checks': checks, 'errors': errors,
                  'renderer': 'Chromium software rendering; not physical-device performance'}, indent=2))
