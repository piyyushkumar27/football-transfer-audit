"""Checks author/contact claims, deliberately omitted unverified links and narrow layouts."""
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
        status = page.locator('.author-contact-status')
        expect(status).to_contain_text('LinkedIn and email: not provided')
        expect(status).to_contain_text('GitHub profile and repository: not verified')
        check(f'{width}px missing contact details and unverified GitHub destinations are disclosed')
        check(f'{width}px author area contains no clickable profile or repository URL',
              page.locator('.author-contact-status a, .author-site-footer a[href*="github.com"], .author-site-footer a[href^="mailto:"], .author-site-footer a[href*="linkedin.com"]').count() == 0)
        check(f'{width}px page has no horizontal overflow', page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
        check(f'{width}px no uncaught browser exceptions', not errors)
        page.close()
    context = browser.new_context(viewport={'width': 390, 'height': 900}, reduced_motion='reduce', java_script_enabled=False)
    page = context.new_page()
    page.goto(BASE, wait_until='networkidle')
    expect(page.get_by_role('heading', name='Built by Piyush', exact=True)).to_be_visible()
    expect(page.locator('.author-contact-status')).to_contain_text('links intentionally omitted')
    check('author section and contact-status disclosure remain readable with JavaScript disabled')
    context.close()
    browser.close()

print({'passed': len(checks), 'checks': checks})
