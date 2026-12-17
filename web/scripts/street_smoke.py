import json
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'reports/street';OUT.mkdir(exist_ok=True)
checks=[];errors=[]
with sync_playwright() as p:
 b=p.chromium.launch(args=['--enable-unsafe-swiftshader'])
 q=b.new_page(viewport={'width':1440,'height':1000});q.on('pageerror',lambda e:errors.append(str(e)));q.goto('http://127.0.0.1:5173')
 expect(q.locator('.hero-visual')).to_have_attribute('data-3d','ready')
 expect(q.locator('.hero-player-card img')).to_have_count(3)
 q.get_by_role('button',name='PAUSE FX Ⅱ',exact=True).click()
 expect(q.locator('html')).to_have_attribute('data-street-motion','off')
 assert q.locator('.street-ticker-track').evaluate("e=>getComputedStyle(e).animationPlayState")=='paused';checks.append('FX pause stops decorative continuous animations')
 q.get_by_role('button',name='PLAY FX ↗',exact=True).click();expect(q.locator('html')).to_have_attribute('data-street-motion','on');checks.append('FX resume works')
 box=q.locator('.hero-media').bounding_box();q.mouse.move(box['x']+box['width']*.75,box['y']+box['height']*.3);q.wait_for_timeout(350)
 assert q.locator('.hero-media').evaluate("e=>e.style.getPropertyValue('--tilt-y')") not in ['', '0deg'];checks.append('Pointer position drives bounded stadium tilt')
 q.mouse.move(5,5);q.wait_for_timeout(350);assert q.locator('.hero-media').evaluate("e=>e.style.getPropertyValue('--tilt-y')")=='0deg';checks.append('Pointer exit resets stadium tilt')
 q.locator('.kpis').scroll_into_view_if_needed();q.wait_for_timeout(1500)
 assert q.locator('.street-progress').evaluate("e=>getComputedStyle(e).transform")!='none';checks.append('Reading progress reacts to scroll')
 q.evaluate('window.scrollTo(0,0)');q.wait_for_timeout(700);q.screenshot(path=str(OUT/'desktop.png'))
 assert q.evaluate('document.documentElement.scrollWidth<=innerWidth');checks.append('Desktop has no page overflow')
 for width in [390,768]:
  c=b.new_context(viewport={'width':width,'height':844},reduced_motion='reduce');r=c.new_page();r.on('pageerror',lambda e:errors.append(str(e)));r.goto('http://127.0.0.1:5173')
  expect(r.get_by_role('button',name='REDUCED MOTION',exact=True)).to_be_disabled()
  assert r.locator('.street-ticker-track').evaluate("e=>getComputedStyle(e).animationName")=='none';checks.append(f'{width}px reduced motion disables ticker animation')
  assert r.evaluate('document.documentElement.scrollWidth<=innerWidth');checks.append(f'{width}px no page overflow')
  assert r.locator('.club-card').evaluate("e=>getComputedStyle(e).backgroundColor")=='rgb(36, 72, 237)';checks.append(f'{width}px club card retains contrasting cobalt surface')
  r.get_by_role('button',name='Toggle navigation').click();r.get_by_role('button',name='Matchday',exact=True).click();expect(r.locator('.director-board')).to_be_visible();checks.append(f'{width}px mobile navigation is clickable')
  r.get_by_role('button',name='Toggle navigation').click();r.get_by_role('button',name='The audit',exact=True).click();r.wait_for_timeout(500);r.screenshot(path=str(OUT/f'mobile-{width}.png'),full_page=True);c.close()
 b.close()
assert not errors,errors
(OUT/'street_qa.json').write_text(json.dumps({'checks':checks,'errors':errors},indent=2));print(json.dumps({'passed':len(checks),'errors':errors}))
