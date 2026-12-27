"""Photo logging, model dropdown, manual entry, targets, history, export, language. Uses the mock model."""
import json, os
from playwright.sync_api import sync_playwright, expect
from helpers import BASE, UP, op, mock, big_jpeg, shot as _shot

def uploads(): return sorted(f for f in os.listdir(UP) if f.endswith(".jpg"))
shot = lambda p, n: _shot(p, f"app-{n}")

with sync_playwright() as pw:
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
    p = ctx.new_page()
    p.on("dialog", lambda d: d.accept())
    p.goto(BASE)
    big = big_jpeg(p)
    print("input jpeg bytes", os.path.getsize(big))
    shot(p, "1-empty")

    # 1. retry path -> confirm screen
    mock("/mode", "retry")
    p.set_input_files("input[type=file]", big)
    expect(p.get_by_text("Check the portions")).to_be_visible(timeout=20000)
    log = json.loads(mock("/log"))
    print("calls", len(log)); [print(" ", l) for l in log]
    assert len(log) == 2 and log[1]["retryMsg"] and log[0]["rf"] == {"type": "json_object"}
    assert max(log[0]["dims"].values()) == 1024, log[0]["dims"]
    assert log[0]["auth"] == "Bearer test-key" and log[0]["model"] == "mock-vision"
    assert len(uploads()) == 1
    shot(p, "2-confirm")

    # 2. edit grams -> linear rescale
    g = p.get_by_label("Grams of white rice")
    g.fill("100")
    expect(p.get_by_text("130 kcal", exact=True)).to_be_visible()
    expect(p.get_by_text("P 2.7 · C 28 · F 0.3")).to_be_visible()
    g.fill("0"); expect(p.get_by_role("button", name="Log 2 items")).to_be_disabled()
    g.fill("100")
    p.get_by_role("button", name="Log 2 items").click()
    expect(p.get_by_text("Logged (2)")).to_be_visible(timeout=10000)
    expect(p.get_by_text("100 g · 130 kcal")).to_be_visible()
    shot(p, "3-home-logged")
    assert "430" in p.inner_text("section >> nth=0"), p.inner_text("section >> nth=0")

    # 3. always-bad -> error, photo removed
    mock("/mode", "bad")
    p.set_input_files("input[type=file]", big)
    expect(p.get_by_text("unusable response twice")).to_be_visible(timeout=20000)
    assert len(json.loads(mock("/log"))) == 2
    assert len(uploads()) == 1, uploads()
    shot(p, "4-error")

    # 4. empty -> no food
    mock("/mode", "empty")
    p.set_input_files("input[type=file]", big)
    expect(p.get_by_text("No food detected")).to_be_visible(timeout=20000)
    assert len(uploads()) == 1

    # 5. discard
    mock("/mode", "ok")
    p.set_input_files("input[type=file]", big)
    expect(p.get_by_text("Check the portions")).to_be_visible(timeout=20000)
    assert len(uploads()) == 2
    p.get_by_role("button", name="Discard").click()
    p.wait_for_timeout(500)
    assert len(uploads()) == 1, uploads()

    # 6. manual entry, incl. validation error
    p.goto(BASE + "/add")
    p.fill("input[name=name]", 'Protein bar, "choc"')
    p.fill("input[name=grams]", "60"); p.fill("input[name=kcal]", "210"); p.fill("input[name=protein_g]", "20")
    p.get_by_role("button", name="Log it").click()
    p.wait_for_url(BASE + "/")
    expect(p.get_by_text("Logged (3)")).to_be_visible()

    # 7. settings
    p.goto(BASE + "/settings")
    p.wait_for_url(BASE + "/perfil")
    p.goto(BASE + "/perfil/1/editar")
    p.fill("input[name=kcal_target]", "100")
    p.get_by_role("button", name="Save", exact=True).click()
    expect(p.get_by_text("Targets: kcal 500")).to_be_visible()
    p.fill("input[name=kcal_target]", "1800"); p.fill("input[name=protein_target]", "150")
    p.get_by_role("button", name="Save", exact=True).click()
    p.wait_for_url(BASE + "/perfil")
    p.goto(BASE + "/")
    expect(p.get_by_text("/ 1800 kcal")).to_be_visible()
    expect(p.get_by_text("/ 150 g")).to_be_visible()

    # 8. history
    p.goto(BASE + "/history")
    rows = p.locator("main ul > li")
    print("history rows", rows.count()); assert rows.count() == 30
    print("today row:", rows.first.inner_text().replace("\n", " "))
    shot(p, "5-history")

    # 9. export
    csv = op.open(BASE + "/api/export").read().decode()
    print(csv)

    # 10. delete: both photo items -> meal + image removed
    p.goto(BASE + "/")
    p.get_by_role("button", name="Delete white rice").click()
    expect(p.get_by_text("Logged (2)")).to_be_visible()
    assert len(uploads()) == 1
    p.get_by_role("button", name="Delete chicken thigh").click()
    expect(p.get_by_text("Logged (1)")).to_be_visible()
    p.wait_for_timeout(300)
    assert uploads() == [], uploads()
    # traversal attempt
    try: op.open(BASE + "/api/uploads/..%2Ffood.db"); print("TRAVERSAL OK?!")
    except Exception as e: print("traversal ->", e)

    # 11. model dropdown
    p.goto(BASE + "/")
    sel = p.locator("select")
    opts = sel.locator("option").evaluate_all("els => els.map(e => [e.value, e.textContent, e.disabled, e.parentElement.label])")
    for o in opts: print("  option", o)
    vals = {o[0]: o for o in opts}
    assert "openai:mock-vision" in vals and "openai:mock-big" in vals
    assert "ollama:llava-mock:latest" in vals and not vals["ollama:llava-mock:latest"][2]
    assert "ollama:textonly:latest" not in vals, "non-vision Ollama model must be hidden"
    assert vals["gemini:gemini-2.5-flash"][2] and vals["openrouter:"][2], "unconfigured providers must be disabled"
    assert sel.input_value() == "openai:mock-vision"
    p.get_by_text("Why are some options greyed out?").click()
    expect(p.get_by_text("Set GEMINI_API_KEY in .env")).to_be_visible()
    expect(p.get_by_text("Set OPENROUTER_API_KEY in .env")).to_be_visible()
    shot(p, "6-picker")

    sel.select_option("ollama:llava-mock:latest")
    expect(p.get_by_text("free and private")).to_be_visible()
    p.wait_for_timeout(500)
    p.reload()
    assert p.locator("select").input_value() == "ollama:llava-mock:latest", "choice must persist"

    # 12. photo goes to the Ollama-style provider; it rejects response_format -> fallback without it
    mock("/mode", "ok"); mock("/rfreject", "1")
    p.set_input_files("input[type=file]", big)
    expect(p.get_by_text("Check the portions")).to_be_visible(timeout=20000)
    expect(p.get_by_text("Ollama (local) · llava-mock:latest")).to_be_visible()
    log = json.loads(mock("/log"))
    for l in log: print("  ", l)
    assert [l["port"] for l in log] == [4011, 4011]
    assert log[0]["rf"] == {"type": "json_object"} and log[1]["rf"] is None
    assert all(l["auth"] is None for l in log) and all(l["model"] == "llava-mock:latest" for l in log)
    shot(p, "7-confirm-ollama")
    p.get_by_role("button", name="Log 2 items").click()
    expect(p.get_by_text("Logged (3)")).to_be_visible(timeout=10000)
    mock("/rfreject", "0")

    # 13. switch back to OpenAI's second model and confirm it's routed there with the key
    p.locator("select").select_option("openai:mock-big")
    p.wait_for_timeout(500)
    mock("/mode", "ok")
    p.set_input_files("input[type=file]", big)
    expect(p.get_by_text("OpenAI · mock-big")).to_be_visible(timeout=20000)
    log = json.loads(mock("/log"))
    assert [l["port"] for l in log] == [4010] and log[0]["auth"] == "Bearer test-key" and log[0]["model"] == "mock-big", log
    p.get_by_role("button", name="Discard").click()

    csv = op.open(BASE + "/api/export").read().decode()
    print(csv)
    assert ",ollama:llava-mock:latest," in csv and csv.splitlines()[0].endswith(",fat_g,fiber_g,confidence,model,meal_notes")

    # 14. language: detection from the browser, then saved choice, model prompt, errors
    es_ctx = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, locale="es-PE")
    q = es_ctx.new_page(); q.on("dialog", lambda d: d.accept())
    q.goto(BASE + "/")
    expect(q.get_by_role("heading", name="Hoy")).to_be_visible()
    expect(q.get_by_text("Fotografiar una comida")).to_be_visible()
    assert q.locator("html").get_attribute("lang") == "es"
    expect(q.get_by_role("link", name="Historial")).to_be_visible()
    # English browser still English while nothing is saved
    p.goto(BASE + "/"); expect(p.get_by_role("heading", name="Today")).to_be_visible()

    # Save Spanish from the English browser; it should then override the header
    p.goto(BASE + "/settings")
    p.get_by_role("radio", name="Español").click()
    expect(p.get_by_role("heading", name="Perfil", exact=True)).to_be_visible(timeout=10000)
    expect(p.get_by_role("radio", name="Español")).to_have_attribute("aria-checked", "true")
    p.goto(BASE + "/")
    expect(p.get_by_role("heading", name="Hoy")).to_be_visible()
    expect(p.get_by_text("Modelo de visión")).to_be_visible()

    mock("/mode", "ok")
    p.set_input_files("input[type=file]", big)
    expect(p.get_by_text("Revisa las porciones")).to_be_visible(timeout=20000)
    log = json.loads(mock("/log")); assert log[0]["spanish"] is True, log
    expect(p.get_by_role("button", name="Registrar 2 elementos")).to_be_visible()
    expect(p.get_by_text("El modelo estimó 200 g · confianza 80%")).to_be_visible()
    expect(p.get_by_text("P 36 · C 0 · G 17 · Fib —", exact=True)).to_be_visible()
    shot(p, "9-confirm-es")
    p.get_by_role("button", name="Descartar").click()

    mock("/mode", "bad")
    p.set_input_files("input[type=file]", big)
    expect(p.get_by_text("devolvió dos veces una respuesta inutilizable")).to_be_visible(timeout=20000)
    expect(p.get_by_text("No se pudo obtener una estimación.")).to_be_visible()

    p.goto(BASE + "/add")
    p.fill("input[name=name]", "Plátano"); p.fill("input[name=grams]", "0"); p.fill("input[name=kcal]", "90")
    p.get_by_role("button", name="Registrar").click()
    expect(p.get_by_text("Los gramos deben ser más de 0")).to_be_visible()

    p.goto(BASE + "/history")
    expect(p.get_by_role("heading", name="Historial")).to_be_visible()
    expect(p.get_by_text("Exportar CSV")).to_be_visible()
    shot(p, "10-history-es")

    # Back to English
    p.goto(BASE + "/settings")
    p.get_by_role("radio", name="English").click()
    expect(p.get_by_role("heading", name="Profile", exact=True)).to_be_visible(timeout=10000)
    mock("/mode", "ok")
    p.goto(BASE + "/")
    p.set_input_files("input[type=file]", big)
    expect(p.get_by_text("Check the portions")).to_be_visible(timeout=20000)
    assert json.loads(mock("/log"))[0]["spanish"] is False
    p.get_by_role("button", name="Discard").click()
    print("I18N PASSED")
    print("ALL PASSED")
    b.close()
