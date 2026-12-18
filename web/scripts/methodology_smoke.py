import os
import json
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[2]
results=[]
with sync_playwright() as p:
    browser=p.chromium.launch()
    for width in (320,390,768,1440):
        page=browser.new_page(viewport={'width':width,'height':900},reduced_motion='reduce')
        page.goto(os.environ.get('BASE_URL', 'http://127.0.0.1:5173'),wait_until='networkidle')
        if width<=800:
            page.get_by_role('button',name='Toggle navigation').click()
        method=page.get_by_role('button',name='Method',exact=True)
        method.focus();page.keyboard.press('Enter')
        expect(page.locator('.methodology-page')).to_be_visible()
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
        results.append(f'{width}px keyboard navigation opens Method page without overflow')
        page.get_by_role('link',name='Known limitations').click()
        expect(page).to_have_url(__import__('re').compile(r'#limitations$'))
        results.append(f'{width}px in-page limitations link is operable')
        page.close()
    browser.close()
(ROOT/'reports/vibrant/methodology_responsive.json').write_text(json.dumps({'passed':len(results),'checks':results},indent=2)+'\n')
print(json.dumps({'passed':len(results),'checks':results}))
