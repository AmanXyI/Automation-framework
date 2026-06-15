"""Unit tests for the DSL parser."""
import pytest
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from services.dsl_parser import parse_dsl_to_pytest


class TestWebKeywords:
    def test_open_browser_goto(self):
        dsl = 'Open browser and go to "https://example.com"'
        code = parse_dsl_to_pytest(dsl, "my test", "web")
        assert 'page.goto("https://example.com")' in code

    def test_goto_shorthand(self):
        dsl = 'Go to "https://example.com/login"'
        code = parse_dsl_to_pytest(dsl, "goto test", "web")
        assert 'page.goto("https://example.com/login")' in code

    def test_click_button(self):
        dsl = 'Click on button "Submit"'
        code = parse_dsl_to_pytest(dsl, "click test", "web")
        assert 'page.click("text=Submit")' in code

    def test_click_selector(self):
        dsl = 'Click on "#login-btn"'
        code = parse_dsl_to_pytest(dsl, "selector click", "web")
        assert 'page.click("#login-btn")' in code

    def test_type_in_field(self):
        dsl = 'Type "hello world" in field "Username"'
        code = parse_dsl_to_pytest(dsl, "type test", "web")
        assert "page.fill(\"[placeholder='Username']\", \"hello world\")" in code

    def test_fill_selector(self):
        dsl = 'Fill "#email" with "user@test.com"'
        code = parse_dsl_to_pytest(dsl, "fill test", "web")
        assert 'page.fill("#email", "user@test.com")' in code

    def test_assert_page_contains(self):
        dsl = 'Assert page contains "Welcome"'
        code = parse_dsl_to_pytest(dsl, "assert test", "web")
        assert 'assert "Welcome" in page.content()' in code

    def test_assert_page_title(self):
        dsl = 'Assert page title is "My App"'
        code = parse_dsl_to_pytest(dsl, "title test", "web")
        assert 'assert page.title() == "My App"' in code

    def test_assert_element_visible(self):
        dsl = 'Assert element ".hero" is visible'
        code = parse_dsl_to_pytest(dsl, "visible test", "web")
        assert 'assert page.is_visible(".hero")' in code

    def test_assert_element_contains(self):
        dsl = 'Assert element "h1" contains "Dashboard"'
        code = parse_dsl_to_pytest(dsl, "contains test", "web")
        assert 'assert "Dashboard" in page.inner_text("h1")' in code

    def test_assert_url_contains(self):
        dsl = 'Assert url contains "/dashboard"'
        code = parse_dsl_to_pytest(dsl, "url test", "web")
        assert 'assert "/dashboard" in page.url' in code

    def test_wait_for_selector(self):
        dsl = 'Wait for ".spinner"'
        code = parse_dsl_to_pytest(dsl, "wait test", "web")
        assert 'page.wait_for_selector(".spinner")' in code

    def test_wait_n_seconds(self):
        dsl = "Wait 2 seconds"
        code = parse_dsl_to_pytest(dsl, "wait seconds test", "web")
        assert "page.wait_for_timeout(2000)" in code

    def test_wait_fractional_seconds(self):
        dsl = "Wait 1.5 seconds"
        code = parse_dsl_to_pytest(dsl, "wait float test", "web")
        assert "page.wait_for_timeout(1500)" in code

    def test_take_screenshot(self):
        dsl = "Take screenshot"
        code = parse_dsl_to_pytest(dsl, "screenshot test", "web")
        assert 'page.screenshot(path="screenshot.png")' in code

    def test_select_dropdown(self):
        dsl = 'Select "Option A" from dropdown "#my-select"'
        code = parse_dsl_to_pytest(dsl, "select test", "web")
        assert 'page.select_option("#my-select", "Option A")' in code

    def test_press_key(self):
        dsl = 'Press key "Enter"'
        code = parse_dsl_to_pytest(dsl, "key test", "web")
        assert 'page.keyboard.press("Enter")' in code

    def test_scroll_to_bottom(self):
        dsl = "Scroll to bottom"
        code = parse_dsl_to_pytest(dsl, "scroll test", "web")
        assert 'page.evaluate("window.scrollTo(0, document.body.scrollHeight)")' in code

    def test_hover_over(self):
        dsl = 'Hover over ".menu-item"'
        code = parse_dsl_to_pytest(dsl, "hover test", "web")
        assert 'page.hover(".menu-item")' in code


class TestApiKeywords:
    def test_get_request(self):
        dsl = 'Send GET request to "/api/users"'
        code = parse_dsl_to_pytest(dsl, "get test", "api", "https://api.example.com")
        assert 'requests.get(BASE_URL + "/api/users"' in code

    def test_post_request(self):
        dsl = 'Send POST request to "/api/login" with body \'{"user": "a"}\''
        code = parse_dsl_to_pytest(dsl, "post test", "api")
        assert 'requests.post(BASE_URL + "/api/login"' in code

    def test_put_request(self):
        dsl = 'Send PUT request to "/api/users/1" with body \'{"name": "new"}\''
        code = parse_dsl_to_pytest(dsl, "put test", "api")
        assert 'requests.put(BASE_URL + "/api/users/1"' in code

    def test_delete_request(self):
        dsl = 'Send DELETE request to "/api/users/1"'
        code = parse_dsl_to_pytest(dsl, "delete test", "api")
        assert 'requests.delete(BASE_URL + "/api/users/1"' in code

    def test_assert_status_code(self):
        dsl = "Assert status code is 200"
        code = parse_dsl_to_pytest(dsl, "status test", "api")
        assert "assert response.status_code == 200" in code

    def test_assert_response_contains(self):
        dsl = 'Assert response contains "id"'
        code = parse_dsl_to_pytest(dsl, "resp contains test", "api")
        assert 'assert "id" in response.json()' in code

    def test_assert_response_field(self):
        dsl = 'Assert response field "status" equals "active"'
        code = parse_dsl_to_pytest(dsl, "field test", "api")
        assert 'assert response.json()["status"] == "active"' in code

    def test_assert_response_not_empty(self):
        dsl = "Assert response is not empty"
        code = parse_dsl_to_pytest(dsl, "not empty test", "api")
        assert "assert response.json() is not None" in code

    def test_set_header(self):
        dsl = 'Set header "Authorization" to "Bearer token123"'
        code = parse_dsl_to_pytest(dsl, "header test", "api")
        assert 'headers["Authorization"] = "Bearer token123"' in code

    def test_assert_response_time(self):
        dsl = "Assert response time is less than 500ms"
        code = parse_dsl_to_pytest(dsl, "perf test", "api")
        assert "response.elapsed.total_seconds() * 1000 < 500" in code


class TestParserStructure:
    def test_imports_web(self):
        dsl = 'Go to "https://example.com"'
        code = parse_dsl_to_pytest(dsl, "import test", "web")
        assert "import pytest" in code
        assert "from playwright.sync_api import" in code

    def test_imports_api(self):
        dsl = 'Send GET request to "/health"'
        code = parse_dsl_to_pytest(dsl, "import test", "api")
        assert "import pytest" in code
        assert "import requests" in code

    def test_function_name_sanitized(self):
        dsl = 'Go to "https://example.com"'
        code = parse_dsl_to_pytest(dsl, "My Cool Test! 123", "web")
        assert "def test_my_cool_test__123(" in code

    def test_function_has_page_fixture(self):
        dsl = 'Go to "https://example.com"'
        code = parse_dsl_to_pytest(dsl, "page fixture test", "web")
        assert "(page" in code

    def test_skips_blank_lines(self):
        dsl = '\nGo to "https://example.com"\n\n'
        code = parse_dsl_to_pytest(dsl, "blank line test", "web")
        assert 'page.goto("https://example.com")' in code

    def test_skips_comment_lines(self):
        dsl = '# This is a comment\nGo to "https://example.com"'
        code = parse_dsl_to_pytest(dsl, "comment test", "web")
        assert 'page.goto("https://example.com")' in code

    def test_inline_comments_in_output(self):
        dsl = 'Go to "https://example.com"'
        code = parse_dsl_to_pytest(dsl, "comment output test", "web")
        assert '# Go to "https://example.com"' in code

    def test_base_url_in_api(self):
        dsl = 'Send GET request to "/ping"'
        code = parse_dsl_to_pytest(dsl, "base url test", "api", "https://api.myapp.com")
        assert 'BASE_URL = "https://api.myapp.com"' in code

    def test_unrecognized_line_raises_value_error(self):
        dsl = "Do something completely wrong"
        with pytest.raises(ValueError) as exc_info:
            parse_dsl_to_pytest(dsl, "error test", "web")
        assert "Line 1" in str(exc_info.value)
        assert "Do something completely wrong" in str(exc_info.value)

    def test_multiline_web_test(self):
        dsl = (
            'Open browser and go to "https://example.com"\n'
            'Click on button "Login"\n'
            'Type "admin" in field "Username"\n'
            'Assert page contains "Welcome"'
        )
        code = parse_dsl_to_pytest(dsl, "full web test", "web")
        assert 'page.goto("https://example.com")' in code
        assert 'page.click("text=Login")' in code
        assert "page.fill" in code
        assert 'assert "Welcome" in page.content()' in code
