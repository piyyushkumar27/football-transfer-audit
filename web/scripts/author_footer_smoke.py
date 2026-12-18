"""Checks static author links, keyboard focus, reduced motion and narrow layouts."""
import os
from playwright.sync_api import sync_playwright, expect

BASE = os.environ.get('BASE_URL', 'http://127.0.0.1:4173/')
checks = []
def check(name, ok=True):
    if not ok:
        raise AssertionError(name)
    checks.append(name)

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    for width in (320, 390, 768, 1440):
        page = browser.new_page(viewport={'width': width, 'height': 900})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.goto(BASE, wait_until='networkidle')
        if width == 1440:
            expect(page.get_by_role('button', name='Built by Piyush')).to_be_visible()
            check('navigation credits Piyush')
        page.locator('.author-site-footer').scroll_into_view_if_needed()
        expect(page.get_by_role('heading', name='Built by Piyush', exact=True)).to_be_visible()
        profile = page.get_by_role('link', name='GitHub profile for Piyush')
        repo = page.locator('.author-repo-link')
        expect(profile).to_have_attribute('href', 'https://github.com/piyyushkumar27')
        expect(profile).to_have_attribute('target', '_blank')
        expect(profile).to_have_attribute('rel', 'noopener noreferrer')
        expect(repo).to_have_attribute('href', 'https://github.com/piyyushkumar27/football-transfer-audit')
        expect(repo).to_have_attribute('target', '_blank')
        expect(repo).to_have_attribute('rel', 'noopener noreferrer')
        check(f'{width}px real author destinations and safe rel attributes')
        check(f'{width}px contact placeholders do not render clickable links', page.locator('a[href^="mailto:"], a[href*="linkedin.com"]').count() == 0 and page.get_by_text('PASTE REAL', exact=False).count() == 0)
        for link in (profile, repo):
            box = link.bounding_box()
            check(f'{width}px {link.get_attribute("class")} meets 44px target', box is not None and box['width'] >= 44 and box['height'] >= 44)
        check(f'{width}px page has no horizontal overflow', page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
        profile.evaluate('(el) => el.focus({focusVisible:true})')
        focus = profile.evaluate("e => ({active: document.activeElement === e, outline: getComputedStyle(e).outlineStyle})")
        check(f'{width}px GitHub link exposes a visible focus ring', focus['active'] and focus['outline'] != 'none')
        check(f'{width}px no uncaught browser exceptions', not errors)
        page.close()
    context = browser.new_context(viewport={'width': 390, 'height': 900}, reduced_motion='reduce', java_script_enabled=False)
    page = context.new_page()
    page.goto(BASE, wait_until='networkidle')
    expect(page.get_by_role('heading', name='Built by Piyush', exact=True)).to_be_visible()
    expect(page.get_by_role('link', name='GitHub profile for Piyush')).to_have_attribute('href', 'https://github.com/piyyushkumar27')
    check('author section and real GitHub link remain readable with JavaScript disabled')
    context.close()
    browser.close()

print({'passed': len(checks), 'checks': checks})
