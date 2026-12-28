"""Optional real-browser test (built frontend and test fixture backend must be running).
Run from backend with playwright installed. Set CHROMIUM_PATH to a system Chromium, or
install one with python -m playwright install chromium.
"""
import os
from playwright.sync_api import sync_playwright, expect
from tests.test_api import pdf

def main():
    with sync_playwright() as p:
        path = os.environ.get("CHROMIUM_PATH")
        browser = p.chromium.launch(executable_path=path or None, headless=True, args=["--no-sandbox"])
        page = browser.new_page(viewport={"width": 1440, "height": 900})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto("http://localhost:3000")
        expect(page.get_by_role("heading", name="Less searching. More understanding.")).to_be_visible()
        page.get_by_role("link", name="Chat with your PDFs").click()
        expect(page.get_by_role("button", name="Start session")).to_be_enabled()
        page.get_by_role("button", name="Start session").click()
        expect(page.get_by_text("Session active")).to_be_visible()
        page.locator('input[type=file]').set_input_files([
            {"name":"fruit.pdf","mimeType":"application/pdf","buffer":pdf("banana banana banana","apple apple apple apple")},
            {"name":"veg.pdf","mimeType":"application/pdf","buffer":pdf("carrot carrot carrot")}])
        expect(page.get_by_text("fruit.pdf", exact=True)).to_be_visible(timeout=30_000)
        expect(page.get_by_text("veg.pdf", exact=True)).to_be_visible()
        page.get_by_role("textbox", name="Ask a question").fill("apple apple apple apple")
        page.get_by_role("button", name="Send question").click()
        expect(page.get_by_text("Page 2", exact=True)).to_be_visible(timeout=30_000)
        page.get_by_text("Page 2", exact=True).click()
        expect(page.get_by_text("apple apple apple apple", exact=True).last).to_be_visible()
        if os.environ.get("SMOKE_SCREENSHOT"):
            page.screenshot(path=os.environ["SMOKE_SCREENSHOT"], full_page=True)
        page.reload()
        expect(page.get_by_text("fruit.pdf", exact=True)).to_be_visible(timeout=15_000)
        page.get_by_role("button", name="Remove fruit.pdf").click()
        expect(page.get_by_text("fruit.pdf", exact=True)).to_have_count(0)
        page.on("dialog", lambda dialog: dialog.accept())
        page.get_by_role("button", name="End session").click()
        expect(page.get_by_role("button", name="Start session")).to_be_visible()
        assert not errors, errors
        # Mobile layout smoke check.
        page.set_viewport_size({"width":390,"height":844})
        page.goto("http://localhost:3000")
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
        page.get_by_role("link",name="Try a sample").click()
        page.get_by_role("button",name="Load sample PDF to get started").click()
        expect(page.get_by_text("Project Cedar.pdf",exact=True)).to_be_visible(timeout=30_000)
        page.get_by_role("button",name="Try study guide sample").click()
        expect(page.get_by_text("Practice Study Guide.pdf",exact=True)).to_be_visible(timeout=30_000)
        with page.expect_file_chooser() as chooser_info:
            page.locator('input[type=file]').click()
        chooser_info.value.set_files([{"name":"mobile.pdf","mimeType":"application/pdf","buffer":pdf("mobile upload test")}])
        expect(page.get_by_text("mobile.pdf",exact=True)).to_be_visible(timeout=30_000)
        assert not errors, errors
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
        browser.close()
    print("Browser smoke passed: session, multiple files, page citation, restore, deletion, reset, mobile width, two samples, native picker.")

if __name__ == "__main__":
    main()
