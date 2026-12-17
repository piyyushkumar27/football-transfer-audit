"""Capture the pre-round Animation baseline from a production Vite preview."""
import gzip
import hashlib
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[2]
WEB = ROOT / 'web'
OUT = ROOT / 'reports/animation/before'
OUT.mkdir(parents=True, exist_ok=True)
BASE = os.environ.get('BASE_URL', 'http://127.0.0.1:5173')

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, args=['--enable-unsafe-swiftshader'])
    context = browser.new_context(viewport={'width': 1440, 'height': 1000}, device_scale_factor=1)
    context.add_init_script("Object.defineProperty(navigator,'deviceMemory',{configurable:true,value:8});Object.defineProperty(navigator,'hardwareConcurrency',{configurable:true,value:8})")
    page = context.new_page()
    page.goto(BASE)
    expect(page.locator('.hero-question')).to_be_visible(timeout=30000)
    page.wait_for_timeout(1600)
    shots = []
    def capture(name, full_page=False):
        path = OUT / name
        page.screenshot(path=str(path), full_page=full_page, animations='disabled')
        shots.append({'file': name, 'bytes': path.stat().st_size,
                      'sha256': hashlib.sha256(path.read_bytes()).hexdigest()})
    capture('hero-desktop.png')
    capture('overview-desktop.png', True)
    page.get_by_role('button', name='Value gaps', exact=True).click()
    page.wait_for_timeout(800)
    capture('value-gaps-desktop.png', True)
    page.get_by_role('button', name='Matchday', exact=True).click()
    page.wait_for_timeout(1000)
    capture('matchday-desktop.png', True)
    page.get_by_role('button', name='Method', exact=True).click()
    page.wait_for_timeout(800)
    capture('methodology-desktop.png', True)
    desktop_resources = page.evaluate("""() => performance.getEntriesByType('resource')
      .filter(e => /\\.js(?:$|\\?)/.test(e.name))
      .map(e => ({url: new URL(e.name).pathname.split('/').pop(), transfer_bytes: e.transferSize, decoded_bytes: e.decodedBodySize}))""")
    context.close()

    overflow = []
    for width in [320, 390, 768, 1440]:
        mobile = browser.new_context(viewport={'width': width, 'height': 844}, is_mobile=width < 768, has_touch=width < 768, device_scale_factor=1)
        mobile.add_init_script("Object.defineProperty(navigator,'deviceMemory',{configurable:true,value:8});Object.defineProperty(navigator,'hardwareConcurrency',{configurable:true,value:8})")
        await_page = mobile.new_page()
        await_page.goto(BASE)
        expect(await_page.locator('.hero-question')).to_be_visible(timeout=30000)
        if width == 390:
            await_page.wait_for_timeout(400)
            await_page.screenshot(path=str(OUT / 'overview-mobile-390.png'), full_page=True, animations='disabled')
            pth = OUT / 'overview-mobile-390.png'
            shots.append({'file': pth.name, 'bytes': pth.stat().st_size, 'sha256': hashlib.sha256(pth.read_bytes()).hexdigest()})
        overflow.append(await_page.evaluate("({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,overflow:document.documentElement.scrollWidth>innerWidth})"))
        mobile.close()
    browser.close()

assets = []
for path in sorted((WEB / 'dist/assets').iterdir()):
    if path.suffix not in ['.js', '.css']:
        continue
    raw = path.read_bytes()
    assets.append({'file': path.name, 'type': path.suffix[1:], 'bytes': len(raw),
                   'gzip_bytes': len(gzip.compress(raw, mtime=0))})
html = (WEB / 'dist/index.html').read_text()
entry_js = next((a for a in assets if a['type'] == 'js' and a['file'] in html), None)
entry_css = next((a for a in assets if a['type'] == 'css' and a['file'] in html), None)
manifest = {
    'capture': 'pre-animation-round working tree',
    'head_commit': os.popen(f'git -C {ROOT} rev-parse HEAD').read().strip(),
    'base_url': BASE,
    'renderer': 'Playwright Chromium software WebGL/SwiftShader, headless, DPR 1; not physical-device performance',
    'screenshots': shots,
    'responsive_overflow': overflow,
    'production_assets': assets,
    'entry_js': entry_js,
    'entry_css': entry_css,
    'desktop_js_resource_timing': desktop_resources,
}
(OUT / 'bundle_sizes.json').write_text(json.dumps({'entry_js': entry_js, 'entry_css': entry_css,
    'assets': assets, 'desktop_js_resource_timing': desktop_resources}, indent=2))
(OUT / 'baseline_manifest.json').write_text(json.dumps(manifest, indent=2))
print(json.dumps({'screenshots': len(shots), 'overflow': overflow, 'entry_js': entry_js, 'assets': len(assets)}, indent=2))
