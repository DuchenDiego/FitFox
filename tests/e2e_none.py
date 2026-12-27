"""Nothing configured + a database from the first version (must migrate and keep its entry)."""
from playwright.sync_api import sync_playwright, expect
from helpers import BASE, shot
with sync_playwright() as pw:
    b=pw.chromium.launch(); p=b.new_context(viewport={"width":390,"height":844},device_scale_factor=2,is_mobile=True).new_page()
    p.goto(BASE + "/")
    expect(p.get_by_text("old apple")).to_be_visible()
    expect(p.get_by_text("No vision model configured")).to_be_visible()
    assert p.get_by_role("button", name="Photograph a meal").is_disabled()
    p.get_by_text("Why are some options greyed out?").click()
    for t in ["Set OPENAI_API_KEY in .env", "Set GEMINI_API_KEY in .env", "Set OPENROUTER_API_KEY in .env", "Ollama not reachable at http://127.0.0.1:4999"]:
        expect(p.get_by_text(t)).to_be_visible()
    expect(p.get_by_role("link", name="👤 Brad")).to_be_visible()
    shot(p, "none-configured")
    print("NONE-CONFIGURED PASSED"); b.close()
