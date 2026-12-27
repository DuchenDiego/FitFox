"""Kitchen catalog, profiles, medical limits and warnings (Spanish UI). Uses the mock model."""
import os, re
from playwright.sync_api import sync_playwright, expect
from helpers import BASE, mock, big_jpeg, shot as _shot

shot = lambda p, n: _shot(p, f"kitchen-{n}")

with sync_playwright() as pw:
    b = pw.chromium.launch()
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, locale="es-BO")
    p = ctx.new_page()
    p.on("dialog", lambda d: d.accept())
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))

    # Make sure UI is Spanish (saved choice may be English from the other suite)
    p.goto(BASE + "/perfil")
    if p.get_by_role("radio", name="Español").get_attribute("aria-checked") != "true":
        p.get_by_role("radio", name="Español").click()
        expect(p.get_by_role("heading", name="Perfil", exact=True)).to_be_visible(timeout=10000)

    # 1. Nav + kitchen home
    p.goto(BASE + "/")
    for name in ["Hoy", "Cocina", "Historial", "Perfil"]:
        expect(p.locator("nav").get_by_role("link", name=name, exact=True)).to_be_visible()
    expect(p.get_by_role("link", name="👤 Brad")).to_be_visible()
    p.locator("nav").get_by_role("link", name="Cocina").click()
    expect(p.get_by_role("heading", name="Cocina", exact=True)).to_be_visible()
    expect(p.get_by_text("Comida internacional")).to_be_visible()
    expect(p.get_by_text("Comida boliviana")).to_be_visible()
    assert p.get_by_text("100 platos →").count() == 2
    shot(p, "1-cocina")

    # 2. Bolivian list: 100 dishes, filter without warnings
    p.get_by_text("Comida boliviana").click()
    expect(p.get_by_role("heading", name="Comida boliviana")).to_be_visible()
    rows = p.locator("main ul > li")
    assert rows.count() == 100, rows.count()
    warn_txt = p.get_by_text(re.compile(r"^\d+ con advertencias$")).inner_text()
    print("bolivia:", warn_txt)
    shot(p, "2-bolivia")
    p.get_by_role("link", name="Sin advertencias para Brad").click()
    p.wait_for_url(re.compile(r"f=ok"))
    ok_count = p.locator("main ul > li").count()
    print("bolivia without warnings:", ok_count)
    assert ok_count == 100 - int(warn_txt.split()[0])

    # 3. Search + dish detail with warnings + log a portion
    p.goto(BASE + "/cocina?q=silpancho")
    expect(p.get_by_text("1 resultado(s) para “silpancho”")).to_be_visible()
    p.get_by_role("link", name=re.compile("Silpancho")).click()
    p.wait_for_url(re.compile(r"/cocina/plato/\d+$"))
    expect(p.get_by_role("heading", name="Silpancho", exact=True)).to_be_visible()
    expect(p.get_by_text("Advertencias para Brad")).to_be_visible()
    body = p.inner_text("main")
    assert "Carne" in body and "Frito" in body, body[:1500]
    assert "≈ 125 g por porción (límite 150 g)" in body, body
    assert "NIDDK" in body and "orientativo" in body
    assert "PREPARACIÓN" in body and "Aplanar la carne" in body
    shot(p, "3-silpancho")
    kcal = int(re.search(r"Por porción\s*(\d+)", body).group(1))
    print("silpancho kcal/serving", kcal)
    p.get_by_role("button", name="Registrar hoy").click()
    expect(p.get_by_text("Se registró “Silpancho” para Brad.")).to_be_visible(timeout=10000)

    # 4. Andean values loaded (Peru table): salteña loggable; chairo has unknown-fiber ingredients
    p.goto(BASE + "/cocina?q=saltena de pollo")
    p.get_by_role("link", name=re.compile("Salteña de pollo")).click()
    p.wait_for_url(re.compile(r"/cocina/plato/\d+$"))
    expect(p.get_by_role("button", name="Registrar hoy")).to_be_enabled()
    expect(p.get_by_text("valores pendientes (tabla oficial)")).to_have_count(0)
    p.goto(BASE + "/cocina?q=chairo")
    p.get_by_role("link", name=re.compile("Chairo")).click()
    p.wait_for_url(re.compile(r"/cocina/plato/\d+$"))
    expect(p.get_by_text(re.compile("La fibra es un mínimo: la tabla oficial no da el dato de fibra de .*Chuño"))).to_be_visible()
    expect(p.get_by_text("Poca fibra")).to_have_count(0)
    p.get_by_role("link", name="Chuño (papa deshidratada negra)").click()
    p.wait_for_url(re.compile(r"/cocina/ingredientes/\d+$"))
    body = p.inner_text("main")
    assert "Tablas Peruanas de Composición de Alimentos 2017" in body and "Código U 20, pág. 68" in body and "333 kcal" in body, body[:800]
    shot(p, "4b-chuno")

    # 5. Today: entry from kitchen with warnings + fiber bar + medical box
    p.goto(BASE + "/")
    expect(p.get_by_role("link", name="Silpancho")).to_be_visible()
    expect(p.get_by_text(f"{kcal} kcal").first).to_be_visible()
    expect(p.get_by_text("Límites médicos · Brad")).to_be_visible()
    expect(p.get_by_text(re.compile(r"Fibra: [\d.]+ g de los 28 g mínimos diarios"))).to_be_visible()
    expect(p.get_by_text("1 ítem(s) registrados hoy tienen advertencias")).to_be_visible()
    shot(p, "4-hoy")

    # 6. Photo confirm screen warnings
    mock("/mode", "flagged")
    p.set_input_files("input[type=file]", big_jpeg(p))
    expect(p.get_by_text("Revisa las porciones")).to_be_visible(timeout=20000)
    ov = p.inner_text("div.fixed")
    assert "Queso: ≈ 100 g por porción, sobre el límite de 40 g" in ov, ov
    assert "Cafeína" in ov
    assert "Fib 12" in ov and "Poca fibra" not in ov
    shot(p, "5-confirm-warnings")
    p.get_by_label("Gramos de queso fresco").fill("30")
    expect(p.get_by_text("Queso: ≈ 30 g")).to_have_count(0)  # under the limit: no over-limit line
    p.get_by_role("button", name="Registrar 3 elementos").click()
    expect(p.get_by_text("Registrado (4)")).to_be_visible(timeout=10000)

    # 7. Ingredient: detail, warnings, delete blocked when used
    p.goto(BASE + "/cocina/ingredientes?q=queso fresco")
    p.get_by_role("link", name=re.compile("Queso fresco")).first.click()
    p.wait_for_url(re.compile(r"/cocina/ingredientes/\d+$"))
    expect(p.get_by_text("Por 100 g de porción comestible")).to_be_visible()
    expect(p.get_by_text(re.compile("USDA FoodData Central"))).to_be_visible()
    p.get_by_role("button", name="Eliminar").click()
    expect(p.get_by_text(re.compile(r"No se puede borrar: se usa en \d+ plato"))).to_be_visible()

    # 8. Create ingredient -> create dish with it -> edit -> delete both
    p.goto(BASE + "/cocina/ingredientes/nuevo")
    p.fill("input[name=name_es]", "Harina de prueba")
    p.get_by_role("button", name="Guardar").click()
    expect(p.get_by_text("La energía (kcal) es obligatoria.")).to_be_visible()
    assert p.input_value("input[name=name_es]") == "Harina de prueba"
    for k, v in {"kcal": "350", "protein_g": "10", "carbs_g": "70", "fat_g": "2", "fiber_g": "8"}.items():
        p.fill(f"input[name={k}]", v)
    p.get_by_label("Queso").check()
    p.get_by_role("button", name="Guardar").click()
    p.wait_for_url(re.compile(r"/cocina/ingredientes/\d+$"))
    expect(p.get_by_role("heading", name="Harina de prueba", exact=True)).to_be_visible(timeout=10000)
    expect(p.get_by_text("Ingresado por el usuario")).to_be_visible()
    ing_url = p.url

    p.goto(BASE + "/cocina/plato/nuevo?c=bolivia")
    p.fill("input[name=name_es]", "Plato de prueba")
    p.fill("input[name=servings]", "2")
    p.get_by_label("Ingrediente 1").fill("Harina de prueba")
    p.get_by_label("Gramos 1").fill("200")
    p.get_by_role("button", name="+ Agregar ingrediente").click()
    p.get_by_label("Ingrediente 2").fill("Azúcar")
    p.get_by_label("Gramos 2").fill("abc")
    expect(p.get_by_text("Por porción: 350 kcal")).to_be_visible()  # 350*200/100/2
    p.get_by_role("button", name="Guardar").click()
    expect(p.get_by_text("Fila 2: los gramos deben ser mayores que 0.")).to_be_visible()
    assert p.input_value("input[name=name_es]") == "Plato de prueba"
    p.get_by_label("Gramos 2").fill("20")
    p.get_by_role("button", name="Guardar").click()
    p.wait_for_url(re.compile(r"/cocina/plato/\d+$"))
    expect(p.get_by_role("heading", name="Plato de prueba", exact=True)).to_be_visible(timeout=10000)
    body = p.inner_text("main")
    # 350*2 + 387*0.2 (USDA sugar ~387) = 777 / 2 = ~388; fiber 16/2=8 -> high fiber; queso tag -> 100 g/serving > 40
    assert "Alto en fibra" in body and "Queso" in body and "≈ 100 g por porción, sobre el límite de 40 g" in body, body[:1200]
    print("test dish:", re.search(r"Por porción\s*(\d+)", body).group(1), "kcal")
    shot(p, "6-plato-prueba")
    p.get_by_role("link", name="Editar").click()
    p.fill("input[name=servings]", "4")
    p.get_by_role("button", name="Guardar").click()
    expect(p.get_by_text("4 porciones · ≈ 55 g por porción")).to_be_visible(timeout=10000)
    expect(p.get_by_text("≈ 50 g por porción, sobre el límite de 40 g")).to_be_visible()
    p.get_by_role("button", name="Eliminar").click()
    p.wait_for_url(BASE + "/cocina/bolivia")
    assert p.locator("main ul > li").count() == 100
    p.goto(ing_url)
    p.get_by_role("button", name="Eliminar").click()
    p.wait_for_url(BASE + "/cocina/ingredientes")

    # 9. Profile screen: highlighted medical limits, edit a limit
    p.goto(BASE + "/perfil")
    sec = p.locator("#limites")
    expect(sec.get_by_text("🩺 Límites de consumo médicos")).to_be_visible()
    assert sec.locator("li").count() == 13, sec.locator("li").count()
    expect(sec.get_by_text("Hemorroides:")).to_be_visible()
    expect(sec.get_by_text("Fibra ≥ 28 g al día")).to_be_visible()
    shot(p, "7-perfil")
    sec.locator("li", has_text="Queso").get_by_role("link", name="Editar").click()
    expect(p.get_by_role("heading", name="Editar límite")).to_be_visible()
    assert p.input_value("input[name=amount]") == "40"
    p.fill("input[name=amount]", "30")
    p.get_by_role("button", name="Guardar").click()
    p.wait_for_url(re.compile(r"/perfil(#limites)?$"))
    expect(p.locator("#limites").get_by_text("máx. 30 g/porción")).to_be_visible()
    # restore
    p.locator("#limites li", has_text="Queso").get_by_role("link", name="Editar").click()
    p.fill("input[name=amount]", "40"); p.get_by_role("button", name="Guardar").click()
    p.wait_for_url(re.compile(r"/perfil(#limites)?$"))

    # 10. New limit, then delete it
    p.goto(BASE + "/perfil/limites/nuevo")
    p.select_option("select[name=tag]", "azucar")
    p.get_by_role("button", name="Guardar").click()
    expect(p.get_by_text("Escribe el mensaje al menos en un idioma.")).to_be_visible()
    p.fill("textarea[name=message_es]", "Limitar azúcar añadida (prueba).")
    p.get_by_role("button", name="Guardar").click()
    p.wait_for_url(re.compile(r"/perfil(#limites)?$"))
    assert p.locator("#limites li").count() == 14
    p.locator("#limites li", has_text="Azúcar añadida").get_by_role("button", name="Eliminar").click()
    expect(p.locator("#limites li")).to_have_count(13, timeout=10000)

    # 11. Second profile: own empty log, no medical limits, separate export; then delete
    p.goto(BASE + "/perfil/nuevo")
    p.fill("input[name=name]", "brad")
    p.get_by_role("button", name="Guardar").click()
    expect(p.get_by_text("Ya existe un perfil con ese nombre.")).to_be_visible()
    p.fill("input[name=name]", "Ana")
    p.get_by_role("button", name="Guardar").click()
    p.wait_for_url(BASE + "/perfil")
    expect(p.locator("main p", has_text=re.compile("^Ana$"))).to_be_visible()
    expect(p.locator("#limites").get_by_text("Todavía no hay límites.")).to_be_visible()
    p.goto(BASE + "/")
    expect(p.get_by_role("link", name="👤 Ana")).to_be_visible()
    expect(p.get_by_text("Registrado (0)")).to_be_visible()
    expect(p.get_by_text("Límites médicos · Ana")).to_have_count(0)
    csv = ctx.request.get(BASE + "/api/export")
    assert csv.text().count("\n") == 1, csv.text()
    assert "food-log-Ana-" in csv.headers["content-disposition"]
    p.goto(BASE + "/cocina?q=silpancho")
    expect(p.get_by_text("⚠️ Carne")).to_have_count(0)
    # switch back with the selector
    p.goto(BASE + "/perfil")
    p.locator("select").select_option(label="Brad")
    expect(p.get_by_text("🩺 Límites de consumo médicos")).to_be_visible()
    expect(p.locator("#limites li")).to_have_count(13, timeout=10000)
    p.goto(BASE + "/"); expect(p.get_by_text("Registrado (4)")).to_be_visible()
    p.goto(BASE + "/perfil")
    p.locator("li", has_text="Ana").get_by_role("button", name="Eliminar").click()
    expect(p.locator("main ul").last.locator("li")).to_have_count(1, timeout=10000)
    # only profile cannot be deleted
    p.locator("li", has_text="Brad").get_by_role("button", name="Eliminar").click()
    expect(p.get_by_text("No puedes borrar el único perfil.")).to_be_visible()

    # 12. History shows fiber
    p.goto(BASE + "/history")
    expect(p.get_by_text(re.compile(r"Fib \d+"))).to_be_visible()
    shot(p, "8-history")

    assert not errors, errors
    print("V2 PASSED")
    b.close()
