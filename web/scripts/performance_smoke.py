"""Collects reproducible software-rendered bundle/resource timings for effects modes."""
import os
import json
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'reports/vibrant/performance_browser.json'
BASE=os.environ.get('BASE_URL', 'http://127.0.0.1:5173')
results={}
def set_mode(context,mode):
    context.add_init_script(f"localStorage.setItem('effects-mode', '{mode}')")
    context.add_init_script(f"localStorage.setItem('motion-off', '{str(mode == 'off').lower()}')")
def resources(page):
    return page.evaluate('''() => {
      const nav=performance.getEntriesByType('navigation')[0];
      const entries=performance.getEntriesByType('resource')
        .filter(e=>e.name.includes('/assets/') && /\\.js(?:$|\\?)/.test(e.name))
        .map(e=>({file:e.name.split('/').pop().split('?')[0],decoded_bytes:e.decodedBodySize,transfer_bytes:e.transferSize,duration_ms:Number(e.duration.toFixed(2))}));
      return {entries,decoded_js_bytes:entries.reduce((n,e)=>n+e.decoded_bytes,0),transfer_js_bytes:entries.reduce((n,e)=>n+e.transfer_bytes,0),navigation:{dom_content_loaded_ms:Number(nav.domContentLoadedEventEnd.toFixed(2)),load_ms:Number(nav.loadEventEnd.toFixed(2)),response_ms:Number(nav.responseEnd.toFixed(2))}};
    }''')
def initial(browser,mode):
    context=browser.new_context(viewport={'width':1440,'height':1000},reduced_motion='reduce' if mode=='reduced' else 'no-preference')
    context.add_init_script("Object.defineProperty(navigator,'deviceMemory',{configurable:true,value:8});Object.defineProperty(navigator,'hardwareConcurrency',{configurable:true,value:8})")
    set_mode(context,mode)
    page=context.new_page();page.goto(BASE,wait_until='networkidle')
    expect(page.locator('html')).to_have_attribute('data-effects-mode',mode)
    if mode=='full':
        expect(page.locator('.hero-visual')).to_have_attribute('data-3d','ready',timeout=15000)
    else:
        expect(page.locator('.hero-visual')).to_have_attribute('data-3d','static')
    data=resources(page)
    files=[e['file'] for e in data['entries']]
    if mode!='full':
        assert not any(any(token in file for token in ['react-three-fiber','FootballScene-','GalaxyScene-','CinemaScene-']) for file in files),files
    results[mode]={'initial':data,'three_runtime_requested':any('react-three-fiber' in f for f in files)}
    context.close()
def scene(browser,kind):
    context=browser.new_context(viewport={'width':1440,'height':1000})
    context.add_init_script("Object.defineProperty(navigator,'deviceMemory',{configurable:true,value:8});Object.defineProperty(navigator,'hardwareConcurrency',{configurable:true,value:8})")
    set_mode(context,'full')
    page=context.new_page();page.goto(BASE,wait_until='networkidle')
    page.get_by_role('button',name='Matchday',exact=True).click()
    if kind=='Galaxy':
        page.locator('.experience-nav').get_by_role('button',name='Transfer galaxy').click()
        before={e['file'] for e in resources(page)['entries']}
        page.get_by_role('button',name='Enter 3D galaxy',exact=True).click()
        expect(page.locator('.galaxy-viewport canvas')).to_have_count(1)
        selector='.galaxy-viewport canvas';module='GalaxyScene-'
    else:
        page.get_by_role('button',name='The audit',exact=True).click()
        before={e['file'] for e in resources(page)['entries']}
        page.get_by_role('button',name='Play the matchday intro').click()
        expect(page.locator('.cinema canvas')).to_have_count(1)
        selector='.cinema canvas';module='CinemaScene-'
    after=resources(page)
    loaded=[e for e in after['entries'] if e['file'] not in before]
    own=[e for e in loaded if module in e['file']]
    assert own,f'{kind} module not seen in resource timing: {after["entries"]}'
    results[kind.lower()]={'scene_canvas_count':page.locator(selector).count(),'new_js_resources':loaded,'scene_module_bytes':sum(e['decoded_bytes'] for e in own)}
    context.close()
with sync_playwright() as p:
    browser=p.chromium.launch(args=['--enable-unsafe-swiftshader'])
    for mode in ['full','reduced','off']:
        initial(browser,mode)
    scene(browser,'Galaxy')
    scene(browser,'Cinema')
    browser.close()
OUT.parent.mkdir(parents=True,exist_ok=True)
OUT.write_text(json.dumps({'environment':'Playwright Chromium + software WebGL/SwiftShader; desktop device-memory/core hints are overridden to 8/8 so Full can be compared consistently','device_profile_override':{'deviceMemory_gb':8,'hardwareConcurrency':8,'effectiveType':'4g','saveData':False},'base_url':BASE,'results':results},indent=2)+'\n')
print(json.dumps({mode:results[mode]['initial']['transfer_js_bytes'] for mode in ['full','reduced','off']} | {'galaxy_module_bytes':results['galaxy']['scene_module_bytes'],'cinema_module_bytes':results['cinema']['scene_module_bytes']},indent=2))
