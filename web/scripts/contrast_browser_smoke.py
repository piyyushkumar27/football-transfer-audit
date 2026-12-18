"""Checks rendered text/surface pairs for the new vibrant components."""
import json,re
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[2]
AUDIT=json.loads((ROOT/'web/public/data/audit.json').read_text())
BASE=__import__('os').environ.get('BASE_URL','http://127.0.0.1:5173')
OUT=ROOT/'reports/vibrant/contrast_browser_qa.json'
def rgb(value):
    nums=[int(x) for x in re.findall(r'\d+',value)[:3]]
    return '#'+''.join(f'{v:02x}' for v in nums)
def lum(h):
    values=[int(h[i:i+2],16)/255 for i in (1,3,5)]
    values=[v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in values]
    return .2126*values[0]+.7152*values[1]+.0722*values[2]
def ratio(a,b):
    x,y=lum(a),lum(b)
    return (max(x,y)+.05)/(min(x,y)+.05)
checks=[];failures=[]
def inspect(page,label,fg_selector,bg_selector,minimum=4.5):
    fg=rgb(page.locator(fg_selector).first.evaluate('(e)=>getComputedStyle(e).color'))
    bg=rgb(page.locator(bg_selector).first.evaluate('(e)=>getComputedStyle(e).backgroundColor'))
    value=ratio(fg,bg);row={'label':label,'foreground':fg,'background':bg,'ratio':round(value,3),'minimum':minimum}
    checks.append(row)
    if value<minimum:failures.append(row)
def inspect_fill(page,label,element_selector,bg_selector,minimum=4.5):
    fg=rgb(page.locator(element_selector).first.evaluate('(e)=>getComputedStyle(e).fill'))
    bg=rgb(page.locator(bg_selector).first.evaluate('(e)=>getComputedStyle(e).backgroundColor'))
    value=ratio(fg,bg);row={'label':label,'foreground':fg,'background':bg,'ratio':round(value,3),'minimum':minimum}
    checks.append(row)
    if value<minimum:failures.append(row)
with sync_playwright() as p:
    browser=p.chromium.launch()
    page=browser.new_page(viewport={'width':1440,'height':1000},reduced_motion='reduce')
    page.goto(BASE,wait_until='networkidle')
    for args in [
      ('Body text on site surface','body','body',4.5),
      ('Hero body copy','.hero-copy > p','body',4.5),
      ('Primary button label','.primary','.primary',4.5),
      ('Ticker text','.street-ticker-track > span','.street-ticker',4.5),
      ('Ticker yellow accent','.street-ticker-track b','.street-ticker',4.5),
      ('Selected effects-mode label','.effects-control button[aria-pressed="true"]','.effects-control button[aria-pressed="true"]',4.5),
      ('Cobalt report heading','.club-card .club-identity h3','.club-card',4.5),
      ('Cobalt report secondary text','.club-card .club-identity p','.club-card',4.5),
      ('Orange key-finding body','.finding-tile.orange-tile p','.finding-tile.orange-tile',4.5),
      ('Cobalt key-finding body','.finding-tile.cobalt-tile p','.finding-tile.cobalt-tile',4.5),
      ('Yellow key-finding body','.finding-tile.model-tile p','.finding-tile.model-tile',4.5),
      ('Key finding link label','.key-findings-method','.key-findings-method',4.5),
      ('KPI value on pale-blue card','.kpi > strong','.kpis',4.5),
      ('Footer link on dark footer','footer a','footer',4.5),
    ]: inspect(page,*args)
    page.get_by_role('button',name='Value gaps',exact=True).click()
    inspect(page,'Hot-pink movement index','.deal-card .rank-no','.deal-card .rank-no',4.5)
    inspect(page,'Positive gap score on cobalt','.deal-card .gap-score.lime','.deal-card .gap-score.lime',4.5)
    page.get_by_role('button',name='Above model value',exact=True).click()
    inspect(page,'Negative gap score on orange','.deal-card .gap-score.warm','.deal-card .gap-score.warm',4.5)
    page.get_by_role('button',name='Matchday',exact=True).click()
    inspect(page,'Matchday headline on cobalt','.matchday-banner h1','.matchday-banner',4.5)
    inspect(page,'Matchday yellow headline accent','.matchday-banner h1 > span','.matchday-banner',4.5)
    inspect(page,'Board action on orange','.director-board .primary','.director-board .primary',4.5)
    page.get_by_role('button',name='Method',exact=True).click()
    for args in [
      ('Methodology paragraph on site surface','.methodology-hero > p','body',4.5),
      ('Method jump link label','.methodology-jumps a','.methodology-jumps a',4.5),
      ('Zero-fee explanation','.methodology-callouts > div:first-child p','.methodology-callouts > div:first-child',4.5),
      ('Unknown-fee explanation','.methodology-callouts > div:nth-child(2) p','.methodology-callouts > div:nth-child(2)',4.5),
      ('Positive-fee explanation','.methodology-callouts > div:nth-child(3) p','.methodology-callouts > div:nth-child(3)',4.5),
      ('Model card explanation','.methodology-model-grid > div:first-child p','.methodology-model-grid > div:first-child',4.5),
      ('Cobalt model card explanation','.methodology-model-grid > div:nth-child(2) p','.methodology-model-grid > div:nth-child(2)',4.5),
      ('Off-white limitation text','.limitation-list li','.limitation-list li',4.5),
      ('Cobalt bottomline text','.methodology-bottomline p','.methodology-bottomline',4.5),
    ]: inspect(page,*args)
    unknown=next(row for row in AUDIT['transfers'] if row['transfer_fee'] is None)
    page.get_by_role('button',name='Value gaps',exact=True).click()
    page.get_by_role('button',name='Not scored',exact=True).click()
    page.get_by_label('Search players',exact=True).fill(unknown['player_name'])
    page.get_by_role('button',name=f"View data profile for {unknown['player_name']}").first.click()
    page.get_by_role('dialog',name=unknown['player_name']).wait_for()
    for args in [
      ('Profile title on white header','.player-profile-identity h2','.player-profile-header',4.5),
      ('Profile section heading','.profile-section-heading h3','.player-profile-dialog',4.5),
      ('Profile supporting copy','.profile-section-heading p','.player-profile-dialog',4.5),
      ('Profile fact labels','.profile-facts dt','.profile-facts > div',4.5),
      ('Profile fact values','.profile-facts dd','.profile-facts > div',4.5),
      ('Profile table values','.profile-table-wrap tbody td','.profile-table-wrap',4.5),
      ('Profile fee-state chips','.profile-fee-summary span','.profile-fee-summary span',4.5),
      ('Profile rights note','.profile-rights-note','.profile-rights-note',4.5),
      ('Profile credits link','.profile-rights-note a','.profile-rights-note',4.5),
    ]: inspect(page,*args)
    inspect_fill(page,'Profile SVG date label','.profile-chart-date','.player-profile-dialog',4.5)
    browser.close()
OUT.parent.mkdir(parents=True,exist_ok=True);OUT.write_text(json.dumps({'checks':checks,'failures':failures},indent=2)+'\n')
print(json.dumps({'pairs_checked':len(checks),'failures':failures},indent=2))
if failures:raise SystemExit(1)
