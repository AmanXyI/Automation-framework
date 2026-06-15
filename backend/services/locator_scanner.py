from playwright.sync_api import sync_playwright
from typing import Optional


def _best_selector(el: dict) -> Optional[str]:
    """Return the most stable locator, prioritising stable attributes."""
    if el.get("testId"):
        return f'[data-testid="{el["testId"]}"]'
    if el.get("id"):
        return f'#{el["id"]}'
    if el.get("ariaLabel"):
        return f'[aria-label="{el["ariaLabel"]}"]'
    if el.get("placeholder"):
        return f'[placeholder="{el["placeholder"]}"]'
    if el.get("nameAttr"):
        return f'[name="{el["nameAttr"]}"]'
    text = (el.get("text") or "").strip()
    if text and len(text) < 60:
        return f'text={text}'
    return None


def _element_type(el: dict) -> str:
    tag = el.get("tag", "")
    role = el.get("role") or ""
    if tag == "button" or role == "button":
        return "button"
    if tag == "input":
        return el.get("type") or "input"
    if tag == "a":
        return "link"
    if tag == "select":
        return "select"
    if tag == "textarea":
        return "textarea"
    return "element"


def scan_page(url: str) -> list[dict]:
    """
    Navigate to url with a headless browser and return suggested locators
    for all interactive elements found on the page.
    """
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page()

        try:
            page.goto(url, wait_until="networkidle", timeout=30_000)
        except Exception:
            page.goto(url, timeout=30_000)

        raw = page.evaluate("""
            () => {
                const SELECTOR = [
                    'button', 'input', 'a[href]', 'select', 'textarea',
                    '[role="button"]', '[role="link"]', '[role="menuitem"]',
                    '[role="tab"]', '[role="checkbox"]', '[role="radio"]',
                    '[role="searchbox"]', '[role="combobox"]'
                ].join(', ');

                return Array.from(document.querySelectorAll(SELECTOR)).map(el => ({
                    tag:        el.tagName.toLowerCase(),
                    id:         el.id || null,
                    nameAttr:   el.getAttribute('name') || null,
                    type:       el.getAttribute('type') || null,
                    placeholder: el.getAttribute('placeholder') || null,
                    text:       (el.innerText || el.value || '').trim().substring(0, 80),
                    ariaLabel:  el.getAttribute('aria-label') || null,
                    testId:     el.getAttribute('data-testid') || null,
                    role:       el.getAttribute('role') || null,
                }));
            }
        """)
        browser.close()

    results = []
    seen = set()

    for el in raw:
        selector = _best_selector(el)
        if not selector or selector in seen:
            continue
        seen.add(selector)

        text = (el.get("text") or "").strip()
        aria = (el.get("ariaLabel") or "").strip()
        placeholder = (el.get("placeholder") or "").strip()
        description = text or aria or placeholder or selector

        results.append({
            "selector": selector,
            "element_type": _element_type(el),
            "description": description[:120],
        })

    return results
