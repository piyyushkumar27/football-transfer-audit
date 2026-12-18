"""Responsive and rendered-state QA for the Step 7 vibrant application palette."""
import os
import json
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'reports/vibrant/vibrant_app_browser_qa.json'
checks=[];errors=[]
WIDTHS=[320,390,768,1440]
VIEWS=[('The audit','.key-findings'),('Value gaps','.deal-card'),('Twin finder','.radar-series-key'),('January lab','.january-cards article'),('Matchday','.director-board'),('Method','.methodology-page')]
with sync_playwright() as p:
    browser=p.chromium.launch()
    page=browser.new_page(viewport={'width':1440,'height':900},reduced_motion='reduce')
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(os.environ.get('BASE_URL', 'http://127.0.0.1:5173'),wait_until='networkidle')
    for view,selector in VIEWS:
        if view!='The audit':
            page.get_by_role('button',name=view,exact=True).click()
        expect(page.locator(selector).first).to_be_visible()
        page.wait_for_timeout(600)
        for width in WIDTHS:
            page.set_viewport_size({'width':width,'height':900})
            page.wait_for_timeout(100)
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),f'{width}px {view} overflow'
            expect(page.locator(selector).first).to_be_visible()
            checks.append(f'{width}px {view} renders without page overflow')
            if width==320 and view=='Matchday':
                page.locator('.draft-player').first.click()
                expect(page.locator('.director-board .primary')).to_be_disabled()
                assert page.locator('.director-board .primary').evaluate('(e)=>getComputedStyle(e).opacity')=='1'
                checks.append('Disabled Matchday action remains visible at full opacity')
        page.set_viewport_size({'width':1440,'height':900})
    browser.close()
assert not errors,errors
OUT.parent.mkdir(parents=True,exist_ok=True)
OUT.write_text(json.dumps({'checks':checks,'page_errors':errors},indent=2)+'\n')
print(json.dumps({'passed':len(checks),'errors':errors},indent=2))
