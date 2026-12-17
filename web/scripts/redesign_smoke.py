import json
from playwright.sync_api import sync_playwright,expect
from pathlib import Path
out=Path(__file__).resolve().parents[2]/'reports/redesign';out.mkdir(exist_ok=True);checks=[];errors=[]
with sync_playwright() as p:
 b=p.chromium.launch(args=['--enable-unsafe-swiftshader']);q=b.new_page(viewport={'width':1440,'height':1000});q.on('pageerror',lambda e:errors.append(str(e)));q.goto('http://127.0.0.1:5173');expect(q.locator('.hero-visual')).to_have_attribute('data-3d','ready');expect(q.locator('.hero-player-card img')).to_have_count(3)
 q.get_by_role('button',name='Pause cards',exact=True).click();q.mouse.move(10,10);a=q.locator('.photo-deck').get_attribute('data-active');q.wait_for_timeout(3900);assert q.locator('.photo-deck').get_attribute('data-active')==a;checks.append('Persistent pause survives pointer leaving')
 q.get_by_role('button',name='Next player photo').click();assert q.locator('.photo-deck').get_attribute('data-active')==str((int(a)+1)%3);checks.append('Next card selects next player')
 q.get_by_role('button',name='Play cards',exact=True).click();q.mouse.move(10,10);a=q.locator('.photo-deck').get_attribute('data-active');q.wait_for_timeout(4000);assert q.locator('.photo-deck').get_attribute('data-active')!=a;checks.append('Automatic rotation resumes')
 q.get_by_role('button',name='Kick the football').click();q.wait_for_timeout(1500);checks.append('Kick interaction finishes without exception');q.locator('.stats-grid').scroll_into_view_if_needed() if q.locator('.stats-grid').count() else q.mouse.wheel(0,850);q.wait_for_timeout(1400);q.evaluate('window.scrollTo(0,0)');q.wait_for_timeout(300);q.screenshot(path=str(out/'desktop.png'),full_page=True)
 assert q.evaluate('document.documentElement.scrollWidth<=innerWidth');checks.append('Desktop has no horizontal overflow')
 for width in [390,768]:
  c=b.new_context(viewport={'width':width,'height':844},reduced_motion='reduce');r=c.new_page();r.on('pageerror',lambda e:errors.append(str(e)));r.goto('http://127.0.0.1:5173');expect(r.locator('.hero-player-card img')).to_have_count(3);a=r.locator('.photo-deck').get_attribute('data-active');r.wait_for_timeout(3800);assert r.locator('.photo-deck').get_attribute('data-active')==a;r.get_by_role('button',name='Next player photo').click();assert r.locator('.photo-deck').get_attribute('data-active')!=a;assert r.evaluate('document.documentElement.scrollWidth<=innerWidth');checks.append(f'{width}px reduced-motion static/manual deck and no overflow');r.screenshot(path=str(out/f'mobile-{width}.png'),full_page=True);c.close()
 b.close()
assert not errors,errors
(out/'redesign_qa.json').write_text(json.dumps({'checks':checks,'errors':errors},indent=2));print(checks)
