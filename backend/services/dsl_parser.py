"""
Keyword-driven DSL parser: converts plain English test steps into Pytest + Playwright/requests code.
Pure rule-based regex matching — no AI, no external APIs.
"""

import re
from typing import Optional

# ---------------------------------------------------------------------------
# Keyword patterns — order matters (more specific patterns first)
# ---------------------------------------------------------------------------

WEB_PATTERNS = [
    (
        re.compile(r'^Open browser and go to ["\'](.+?)["\']$', re.IGNORECASE),
        lambda m: f'page.goto("{m.group(1)}")',
    ),
    (
        re.compile(r'^Go to ["\'](.+?)["\']$', re.IGNORECASE),
        lambda m: f'page.goto("{m.group(1)}")',
    ),
    (
        re.compile(r'^Click on button ["\'](.+?)["\']$', re.IGNORECASE),
        lambda m: f'page.click("text={m.group(1)}")',
    ),
    (
        re.compile(r'^Click on ["\'](.+?)["\']$', re.IGNORECASE),
        lambda m: f'page.click("{m.group(1)}")',
    ),
    (
        re.compile(r'^Type ["\'](.+?)["\'] in field ["\'](.+?)["\']$', re.IGNORECASE),
        lambda m: f'page.fill("[placeholder=\'{m.group(2)}\']", "{m.group(1)}")',
    ),
    (
        re.compile(r'^Fill ["\'](.+?)["\'] with ["\'](.+?)["\']$', re.IGNORECASE),
        lambda m: f'page.fill("{m.group(1)}", "{m.group(2)}")',
    ),
    (
        re.compile(r'^Assert page contains ["\'](.+?)["\']$', re.IGNORECASE),
        lambda m: f'assert "{m.group(1)}" in page.content()',
    ),
    (
        re.compile(r'^Assert page title is ["\'](.+?)["\']$', re.IGNORECASE),
        lambda m: f'assert page.title() == "{m.group(1)}"',
    ),
    (
        re.compile(r'^Assert element ["\'](.+?)["\'] is visible$', re.IGNORECASE),
        lambda m: f'assert page.is_visible("{m.group(1)}")',
    ),
    (
        re.compile(r'^Assert element ["\'](.+?)["\'] contains ["\'](.+?)["\']$', re.IGNORECASE),
        lambda m: f'assert "{m.group(2)}" in page.inner_text("{m.group(1)}")',
    ),
    (
        re.compile(r'^Assert url contains ["\'](.+?)["\']$', re.IGNORECASE),
        lambda m: f'assert "{m.group(1)}" in page.url',
    ),
    (
        re.compile(r'^Wait for ["\'](.+?)["\']$', re.IGNORECASE),
        lambda m: f'page.wait_for_selector("{m.group(1)}")',
    ),
    (
        re.compile(r'^Wait (\d+(?:\.\d+)?) seconds?$', re.IGNORECASE),
        lambda m: f'page.wait_for_timeout({int(float(m.group(1)) * 1000)})',
    ),
    (
        re.compile(r'^Take screenshot$', re.IGNORECASE),
        lambda m: 'page.screenshot(path="screenshot.png")',
    ),
    (
        re.compile(r'^Select ["\'](.+?)["\'] from dropdown ["\'](.+?)["\']$', re.IGNORECASE),
        lambda m: f'page.select_option("{m.group(2)}", "{m.group(1)}")',
    ),
    (
        re.compile(r'^Press key ["\'](.+?)["\']$', re.IGNORECASE),
        lambda m: f'page.keyboard.press("{m.group(1)}")',
    ),
    (
        re.compile(r'^Scroll to bottom$', re.IGNORECASE),
        lambda m: 'page.evaluate("window.scrollTo(0, document.body.scrollHeight)")',
    ),
    (
        re.compile(r'^Hover over ["\'](.+?)["\']$', re.IGNORECASE),
        lambda m: f'page.hover("{m.group(1)}")',
    ),
]

API_PATTERNS = [
    (
        re.compile(r'^Send GET request to ["\'](.+?)["\']$', re.IGNORECASE),
        lambda m: f'response = requests.get(BASE_URL + "{m.group(1)}", headers=headers)',
    ),
    (
        re.compile(r'^Send POST request to ["\'](.+?)["\'] with body ["\'](.+?)["\']$', re.IGNORECASE),
        lambda m: f'response = requests.post(BASE_URL + "{m.group(1)}", json={m.group(2)}, headers=headers)',
    ),
    (
        re.compile(r'^Send PUT request to ["\'](.+?)["\'] with body ["\'](.+?)["\']$', re.IGNORECASE),
        lambda m: f'response = requests.put(BASE_URL + "{m.group(1)}", json={m.group(2)}, headers=headers)',
    ),
    (
        re.compile(r'^Send DELETE request to ["\'](.+?)["\']$', re.IGNORECASE),
        lambda m: f'response = requests.delete(BASE_URL + "{m.group(1)}", headers=headers)',
    ),
    (
        re.compile(r'^Assert status code is (\d+)$', re.IGNORECASE),
        lambda m: f'assert response.status_code == {m.group(1)}',
    ),
    (
        re.compile(r'^Assert response contains ["\'](.+?)["\']$', re.IGNORECASE),
        lambda m: f'assert "{m.group(1)}" in response.json()',
    ),
    (
        re.compile(r'^Assert response field ["\'](.+?)["\'] equals ["\'](.+?)["\']$', re.IGNORECASE),
        lambda m: f'assert response.json()["{m.group(1)}"] == "{m.group(2)}"',
    ),
    (
        re.compile(r'^Assert response is not empty$', re.IGNORECASE),
        lambda m: 'assert response.json() is not None',
    ),
    (
        re.compile(r'^Set header ["\'](.+?)["\'] to ["\'](.+?)["\']$', re.IGNORECASE),
        lambda m: f'headers["{m.group(1)}"] = "{m.group(2)}"',
    ),
    (
        re.compile(r'^Assert response time is less than (\d+)ms$', re.IGNORECASE),
        lambda m: f'assert response.elapsed.total_seconds() * 1000 < {m.group(1)}',
    ),
]


def _make_locator_patterns(locators: dict) -> list:
    """Build DSL patterns that resolve named locators to their stored selectors."""
    return [
        (
            re.compile(r'^Click on locator ["\'](.+?)["\']$', re.IGNORECASE),
            lambda m, locs=locators: f'page.click({repr(locs.get(m.group(1), m.group(1)))})',
        ),
        (
            re.compile(r'^Type ["\'](.+?)["\'] in locator ["\'](.+?)["\']$', re.IGNORECASE),
            lambda m, locs=locators: f'page.fill({repr(locs.get(m.group(2), m.group(2)))}, "{m.group(1)}")',
        ),
        (
            re.compile(r'^Assert locator ["\'](.+?)["\'] is visible$', re.IGNORECASE),
            lambda m, locs=locators: f'assert page.is_visible({repr(locs.get(m.group(1), m.group(1)))})',
        ),
        (
            re.compile(r'^Assert locator ["\'](.+?)["\'] contains ["\'](.+?)["\']$', re.IGNORECASE),
            lambda m, locs=locators: f'assert "{m.group(2)}" in page.inner_text({repr(locs.get(m.group(1), m.group(1)))})',
        ),
        (
            re.compile(r'^Hover over locator ["\'](.+?)["\']$', re.IGNORECASE),
            lambda m, locs=locators: f'page.hover({repr(locs.get(m.group(1), m.group(1)))})',
        ),
        (
            re.compile(r'^Wait for locator ["\'](.+?)["\']$', re.IGNORECASE),
            lambda m, locs=locators: f'page.wait_for_selector({repr(locs.get(m.group(1), m.group(1)))})',
        ),
        (
            re.compile(r'^Fill locator ["\'](.+?)["\'] with ["\'](.+?)["\']$', re.IGNORECASE),
            lambda m, locs=locators: f'page.fill({repr(locs.get(m.group(1), m.group(1)))}, "{m.group(2)}")',
        ),
    ]


def _match_line(line: str, suite_type: str, locator_patterns: list = None) -> Optional[str]:
    """Try locator patterns first, then web/API patterns."""
    patterns_to_try = list(locator_patterns or [])
    if suite_type in ("web", "mixed"):
        patterns_to_try.extend(WEB_PATTERNS)
    if suite_type in ("api", "mixed"):
        patterns_to_try.extend(API_PATTERNS)

    for pattern, generator in patterns_to_try:
        m = pattern.match(line.strip())
        if m:
            return generator(m)
    return None


def _sanitize_name(name: str) -> str:
    """Convert a test case name to a valid Python identifier."""
    sanitized = re.sub(r"[^a-zA-Z0-9_]", "_", name).strip("_").lower()
    if not sanitized or sanitized[0].isdigit():
        sanitized = "test_" + sanitized
    if not sanitized.startswith("test_"):
        sanitized = "test_" + sanitized
    return sanitized


def parse_dsl_to_pytest(
    dsl_content: str,
    test_name: str,
    suite_type: str,
    base_url: str = "",
    locators: dict = None,
) -> str:
    """
    Convert plain-English DSL steps into a complete Pytest file string.

    Raises ValueError with line number and content if a line cannot be matched.
    """
    lines = dsl_content.splitlines()
    code_lines: list[str] = []
    is_web = suite_type in ("web", "mixed")
    is_api = suite_type in ("api", "mixed")

    locator_patterns = _make_locator_patterns(locators or {})

    for lineno, raw_line in enumerate(lines, start=1):
        stripped = raw_line.strip()
        if not stripped or stripped.startswith("#"):
            continue

        generated = _match_line(stripped, suite_type, locator_patterns)
        if generated is None:
            raise ValueError(
                f"Line {lineno}: Unrecognized DSL step — '{stripped}'. "
                "Check the DSL keyword reference for supported phrases."
            )

        code_lines.append((stripped, generated))

    func_name = _sanitize_name(test_name)

    # --- Build imports ---
    imports = ["import pytest"]
    if is_web:
        imports.append("from playwright.sync_api import sync_playwright, Page")
    if is_api:
        imports.append("import requests")

    output_parts = ["\n".join(imports), ""]

    # --- API constant ---
    if is_api and base_url:
        output_parts.append(f'BASE_URL = "{base_url}"')
        output_parts.append("")

    # --- Web fixture ---
    if is_web:
        output_parts += [
            "@pytest.fixture",
            "def page(request):",
            "    with sync_playwright() as p:",
            "        browser = p.chromium.launch(headless=False, slow_mo=800, args=['--start-maximized'])",
            "        ctx = browser.new_context(no_viewport=True)",
            "        pg = ctx.new_page()",
            "        pg.bring_to_front()",
            "        yield pg",
            "        if hasattr(request.node, 'rep_call') and getattr(request.node.rep_call, 'failed', False):",
            "            try:",
            "                pg.screenshot(path='screenshot_failure.png')",
            "            except Exception:",
            "                pass",
            "        ctx.close()",
            "        browser.close()",
            "",
        ]

    # --- Test function signature ---
    if is_web:
        output_parts.append(f"def {func_name}(page: Page):")
    else:
        output_parts.append(f"def {func_name}():")

    if is_api:
        output_parts.append("    headers = {}")

    if not code_lines:
        output_parts.append("    pass")
    else:
        for original, generated in code_lines:
            output_parts.append(f"    # {original}")
            output_parts.append(f"    {generated}")

    return "\n".join(output_parts) + "\n"
