"""Send the photos in testPhotos/ to every REAL vision model configured in your .env.

Runs against your normal FitFox server (it must be running). Nothing is logged: each estimate
is discarded on the confirm screen, and your selected model is restored at the end.
Costs: OpenAI charges per photo; Gemini/OpenRouter free tiers are rate-limited.

  python tests/real_models.py                       # all available models
  python tests/real_models.py --provider gemini     # only one provider (openai|gemini|openrouter|ollama)
  python tests/real_models.py --url http://192.168.1.23:3000 --photos path/to/folder
"""
import argparse, glob, os, sys, time
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
ap = argparse.ArgumentParser()
ap.add_argument("--url", default=os.environ.get("FITFOX_URL", "http://localhost:3000"))
ap.add_argument("--provider", choices=["openai", "gemini", "openrouter", "ollama"])
ap.add_argument("--photos", default=os.path.join(HERE, "..", "testPhotos"))
ap.add_argument("--timeout", type=int, default=240, help="seconds to wait per photo")
a = ap.parse_args()

photos = sorted(p for ext in ("jpg", "jpeg", "png", "webp") for p in glob.glob(os.path.join(a.photos, f"*.{ext}")))
if not photos:
    sys.exit(f"No photos in {a.photos}")
out = os.path.join(HERE, "output", "real")
os.makedirs(out, exist_ok=True)

results = []
with sync_playwright() as pw:
    b = pw.chromium.launch()
    # Selectors below do not depend on the UI language.
    ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, locale="en-US")
    p = ctx.new_page()
    p.goto(a.url + "/")
    sel = p.locator("select").first
    original = sel.input_value()
    options = [o for o in sel.locator("option").evaluate_all("els => els.map(e => ({id: e.value, label: e.textContent, disabled: e.disabled}))")
               if o["id"] and not o["disabled"] and (not a.provider or o["id"].startswith(a.provider + ":"))]
    if not options:
        sys.exit("No usable model for that choice. Check the keys in .env and restart the server.")
    print("Models:", ", ".join(o["label"] for o in options))

    for o in options:
        p.goto(a.url + "/")
        p.locator("select").first.select_option(o["id"])
        p.wait_for_timeout(800)
        for photo in photos:
            p.goto(a.url + "/")
            t0 = time.time()
            p.set_input_files("input[type=file]", photo)
            ok = p.locator("div.fixed.inset-0")  # confirm overlay
            err = p.locator(".border-red-800")
            while time.time() - t0 < a.timeout and not (ok.is_visible() or err.is_visible()):
                p.wait_for_timeout(500)
            secs = round(time.time() - t0, 1)
            name = os.path.basename(photo)
            tag = f"{o['id'].replace(':', '_').replace('/', '_')}__{os.path.splitext(name)[0][-12:]}"
            if ok.is_visible():
                items = p.locator("div.fixed.inset-0 ul > li").evaluate_all(
                    "els => els.map(e => e.querySelector('input').value + ' — ' + e.querySelector('input[inputmode=decimal]').value + ' g, ' + e.querySelector('.text-lg.font-semibold').textContent)")
                p.screenshot(path=os.path.join(out, tag + ".png"))
                p.locator("div.fixed.inset-0 button").first.click()  # Discard: nothing is saved
                results.append((o["label"], name, secs, "OK", items))
            elif err.is_visible():
                results.append((o["label"], name, secs, "ERROR", [err.inner_text().replace("\n", " ")[:300]]))
            else:
                results.append((o["label"], name, secs, "TIMEOUT", []))
            r = results[-1]
            print(f"\n[{r[3]}] {r[0]} · {r[1]} · {r[2]} s")
            for line in r[4]:
                print("   ", line)
            sys.stdout.flush()

    p.goto(a.url + "/")
    if original:
        p.locator("select").first.select_option(original)
        p.wait_for_timeout(800)
    b.close()

print("\nSummary")
for label in dict.fromkeys(r[0] for r in results):
    rs = [r for r in results if r[0] == label]
    good = [r for r in rs if r[3] == "OK"]
    avg = sum(r[2] for r in good) / len(good) if good else 0
    print(f"  {label}: {len(good)}/{len(rs)} OK" + (f", avg {avg:.1f} s" if good else ""))
print(f"Screenshots: {out}")
sys.exit(0 if all(r[3] == "OK" for r in results) else 1)
