"""Proves Galaxy and Cinema code load only when their own 3D interaction is activated."""
import json,os,re
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[2]
BASE=os.environ.get('BASE_URL','http://127.0.0.1:5173')
OUT=ROOT/'reports/vibrant/three_lazy_qa.json'
checks=[];rows=[]
def run_scene(browser, kind):
    context=browser.new_context(viewport={'width':1440,'height':1000})
    context.add_init_script("Object.defineProperty(navigator,'deviceMemory',{configurable:true,value:8});Object.defineProperty(navigator,'hardwareConcurrency',{configurable:true,value:8})")
    page=context.new_page()
    requests=[]
    page.on('request',lambda request: requests.append(request.url))
    page.goto(BASE,wait_until='networkidle')
    page.get_by_role('button',name='Matchday',exact=True).click()
    if kind=='Galaxy':
        page.locator('.experience-nav').get_by_role('button',name='Transfer galaxy').click()
        page.get_by_role('button',name='Enter 3D galaxy',exact=True).click()
        expect(page.locator('.galaxy-viewport canvas')).to_have_count(1)
        own='GalaxyScene-';other='CinemaScene-'
    else:
        page.get_by_role('button',name='The audit',exact=True).click()
        page.get_by_role('button',name=re.compile('Play the matchday intro')).click()
        expect(page.locator('.cinema canvas')).to_have_count(1)
        own='CinemaScene-';other='GalaxyScene-'
    own_urls=[url for url in requests if own in url]
    other_urls=[url for url in requests if other in url]
    assert own_urls,f'{kind} module was not requested: {requests}'
    assert not other_urls,f'{kind} activation also requested {other}'
    rows.append({'scene':kind,'requested_scene_modules':[Path(url.split('?')[0]).name for url in own_urls],'other_scene_modules_requested':other_urls})
    checks.append(f'{kind} loads its own scene module without fetching {other}')
    page.close();context.close()
with sync_playwright() as p:
    browser=p.chromium.launch(args=['--enable-unsafe-swiftshader'])
    run_scene(browser,'Galaxy')
    run_scene(browser,'Cinema')
    browser.close()
OUT.parent.mkdir(parents=True,exist_ok=True)
OUT.write_text(json.dumps({'base_url':BASE,'checks':checks,'scenes':rows},indent=2)+'\n')
print({'passed':len(checks),'checks':checks})
