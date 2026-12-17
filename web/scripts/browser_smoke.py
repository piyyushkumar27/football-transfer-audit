"""Optional browser QA: pip install playwright && python -m playwright install chromium.
Run from project root with Vite running. BASE_URL can point to a production preview.
"""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'web/test-results';OUT.mkdir(exist_ok=True)
BASE=os.environ.get('BASE_URL','http://127.0.0.1:5173')
checks=[]

def check(name,condition=True):
    if not condition:raise AssertionError(name)
    checks.append(name)

with sync_playwright() as p:
    browser=p.chromium.launch(headless=True)
    context=browser.new_context(viewport={'width':1440,'height':1000},accept_downloads=True)
    page=context.new_page();errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(BASE);expect(page.locator('.kpi')).to_have_count(4)
    expect(page.locator('.recharts-surface')).to_have_count(2)
    page.screenshot(path=str(OUT/'desktop-overview.png'),full_page=True)
    check('Desktop overview and two charts render')
    page.get_by_label('Season',exact=True).select_option('2025')
    expect(page.locator('.ranking .tag')).to_have_text('20 CLUBS')
    page.get_by_label('Club report card',exact=True).select_option('281')
    expect(page.locator('.club-identity h3')).to_have_text('Man. City')
    page.get_by_label('Club report card',exact=True).select_option('1032') # Reading
    expect(page.locator('.club-card')).to_contain_text('No PL records')
    check('Season/club filters update; non-participating club has explicit empty state')
    page.get_by_role('button',name='Value gaps',exact=True).click()
    page.get_by_label('Search players',exact=True).fill('Marco Bizot')
    expect(page.locator('.deal-card')).to_have_count(1)
    page.get_by_role('button',name='Audit the inputs').click()
    expect(page.locator('.input-details')).to_be_visible()
    page.get_by_label('Search players',exact=True).fill('')
    page.get_by_role('button',name='Above model value',exact=True).click()
    expect(page.locator('.deal-card').first.locator('.gap-score')).to_have_class('gap-score warm')
    page.get_by_role('button',name='Not scored',exact=True).click()
    expect(page.locator('.unscored').first).to_be_visible()
    check('Deal search, directions, unscored states and dated input details work')
    page.get_by_role('button',name='Twin finder',exact=True).click()
    expect(page.locator('.twin-match')).to_have_count(5)
    expect(page.locator('.twin-match').first).to_contain_text('Myziane Maolida')
    page.get_by_label('Search players',exact=True).fill('Mohamed Salah')
    page.locator('.player-options button').first.click()
    expect(page.locator('.twin-feature h2')).to_have_text('Mohamed Salah')
    page.locator('.twin-match').nth(1).click()
    expect(page.locator('.twin-match').nth(1)).to_have_class('twin-match chosen')
    page.screenshot(path=str(OUT/'desktop-twins.png'),full_page=True)
    check('Twin search, self-exclusion and comparison selection work')
    page.get_by_role('button',name='January lab',exact=True).click()
    before=page.locator('.january-layout .results-label').inner_text()
    page.locator('#budget').fill('5');page.locator('#budget').dispatch_event('input')
    expect(page.locator('.slider-label').first).to_contain_text('€5m')
    check('January valuation-ceiling filter changes result count',before!=page.locator('.january-layout .results-label').inner_text())
    page.get_by_label('Search players',exact=True).fill('not-a-real-player-123')
    expect(page.locator('.empty')).to_be_visible()
    page.get_by_label('Search players',exact=True).fill('')
    page.locator('.save-button').first.click()
    expect(page.locator('.watch-count')).to_contain_text('1')
    with page.expect_download() as info:page.get_by_role('button',name='Export watchlist').click()
    info.value.save_as(str(OUT/'watchlist.csv'))
    check('January name search, saving and CSV download work')
    page.get_by_role('button',name='The audit',exact=True).click()
    page.get_by_role('button',name='January lab',exact=True).click()
    expect(page.locator('.watch-count')).to_contain_text('1')
    check('Watchlist persists while navigating tabs')
    page.get_by_role('button',name='Built by Piyush').click()
    expect(page.locator('.method')).to_be_in_viewport()
    check('Analyst/methodology control opens visible content')
    context.close()
    for width in [390,768]:
        context=browser.new_context(viewport={'width':width,'height':844},is_mobile=width<500,has_touch=width<500,reduced_motion='reduce')
        page=context.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(BASE);expect(page.locator('.kpi')).to_have_count(4)
        expect(page.locator('.recharts-surface')).to_have_count(2)
        if width==390:page.screenshot(path=str(OUT/'mobile-overview.png'),full_page=True)
        check(f'{width}px overview has no page-level horizontal overflow',page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
        for name in ['Value gaps','Twin finder','January lab']:
            page.get_by_role('button',name='Toggle navigation').click()
            page.get_by_role('button',name=name,exact=True).click()
            if name=='Twin finder':expect(page.locator('.twin-match')).to_have_count(5)
            check(f'{width}px {name} has no page-level horizontal overflow',page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
        context.close()
    check('No uncaught browser JavaScript errors',not errors)
    browser.close()
Path(os.environ.get('QA_REPORT',str(ROOT/'reports/phase5/browser_qa.json'))).write_text(json.dumps({'base_url':BASE,'checks_passed':checks,'page_errors':errors},indent=2))
print(json.dumps({'passed':len(checks),'errors':errors},indent=2))
