# FitFox

A self-hosted photo calorie logger. Take a photo of a meal on your phone, a vision model estimates each item, you fix the grams, it's logged. Several profiles (no passwords), a cooking catalog of 200 dishes, and medical consumption limits with warnings. No accounts, no cloud storage, no telemetry. Your data is a SQLite file and a folder of JPEGs on your own machine.

The only thing that leaves your machine is the resized meal photo, sent to the vision model you pick. If you pick a local Ollama model, nothing leaves your machine at all.

## What it does

- **Today**: total kcal, protein, carbs, fat and fiber, progress bars against the active profile's kcal, protein and minimum-fiber targets, a medical-limits box (daily fiber, today's flagged items), and the list of today's entries with thumbnails and delete buttons.
- **Model dropdown**: under the camera button, choose which vision model handles the next photo: OpenAI, Google Gemini, OpenRouter, or a local Ollama model. The choice is remembered. Each meal records which model estimated it (also in the CSV).
- **Photo logging**: the camera button opens the phone camera. The photo is shrunk in the browser (long edge 1024 px, JPEG quality 0.8, which also strips EXIF/GPS), stored in `data/uploads/`, and sent to the model. The model has to return strict JSON. That JSON is validated with zod. If it's malformed, the app retries once and tells the model what was wrong. If the retry also fails you get an error. The app never makes up numbers.
- **Confirm screen**: every detected item, with editable grams, name, and a remove button. Changing grams rescales that item's kcal and macros linearly from the model's estimate. Saving writes one `meals` row plus one `entries` row per item.
- **Manual entry**: name, grams, kcal, protein, carbs, fat, fiber (empty fiber = unknown). For labels, or when the photo route fails.
- **History**: the last 30 days, one row per day with totals and a small bar against your kcal target. The bars are plain divs, no chart library.
- **CSV export**: every entry of the active profile (History or Profile page).
- **Kitchen** (`/cocina`): see [Kitchen catalog](#kitchen-catalog).
- **Profiles + medical limits** (`/perfil`): see [Profiles and medical limits](#profiles-and-medical-limits).
- **English / Spanish**: the whole interface, and the food names and notes the model writes. See [Language](#language).
- **PWA manifest + icons** so you can add it to your home screen.

**Out of scope, on purpose:** auth/passwords, HealthKit / Google Fit, push notifications, streaks, barcode scanning, live external food-database lookups, native apps, and **offline use**. There's no service worker. The app needs to reach your server, and the server needs to reach the model API. "Add to Home Screen" gives you an app-like launcher, not an offline app.

## Read this before trusting the numbers

Portion estimates from a photo are rough. A vision model can't see how deep the bowl is, how much oil went into the pan, or whether that's 120 g or 200 g of rice. Errors of 30–50% on a single item are normal, and they usually show up on the calorie-dense stuff: oils, sauces, nuts, cheese. The model is decent at *what* is on the plate and mediocre at *how much*. The edit-grams step isn't optional if you care about the numbers. Weigh the food, or at least sanity-check every gram value before you hit Log. Items under 50% confidence are flagged in amber for a reason. Without that step, treat this as a food diary with very approximate calories attached.

## Requirements

- Node.js 20 or newer (tested on Node 24).
- A C/C++ toolchain only if `better-sqlite3` has no prebuilt binary for your platform. Mainstream OS/Node combos download a prebuilt one.
- At least one vision model: an OpenAI, Gemini or OpenRouter API key, or [Ollama](https://ollama.com) running locally with a vision model pulled. See [Choosing a vision model](#choosing-a-vision-model).

## Setup

```bash
npm install
cp .env.example .env      # then edit .env
npm run build
npm start                 # serves on http://0.0.0.0:3000
```

`data/food.db` and `data/uploads/` are created on first start, and the schema is created if it's missing. Back up the `data/` folder and you've backed up everything.

### Environment variables

All configuration lives in `.env` (git-ignored; only `.env.example` belongs in the repo, never a real key). API keys are never entered in the UI or stored in the database. Restart the server after changing `.env`.

| Variable | Meaning |
|---|---|
| `OPENAI_API_KEY` | Enables OpenAI. |
| `OPENAI_MODELS` | Comma-separated list for the dropdown. Default `gpt-4o-mini,gpt-4o`. (The older single `MODEL` variable still works.) |
| `OPENAI_BASE_URL` | Default `https://api.openai.com/v1`. |
| `GEMINI_API_KEY` | Enables Google Gemini (key from aistudio.google.com). |
| `GEMINI_MODELS` | Default `gemini-2.5-flash`. Google renames models often; if it errors, put a current Flash model here. |
| `OPENROUTER_API_KEY` | Enables OpenRouter. |
| `OPENROUTER_MODELS` | Required for OpenRouter, no default. Vision-capable model IDs, e.g. ones ending in `:free`. |
| `OLLAMA_BASE_URL` | Default `http://localhost:11434/v1`. |
| `OLLAMA_MODELS` | Optional. If unset, every installed Ollama model with vision capability is offered. |
| `TZ` | "Today" and history days use the **server's** timezone. Set this (e.g. `TZ=Europe/Berlin`) if that isn't yours. |

## Choosing a vision model

The model does all the recognizing and estimating; the app handles the photo, validation, your corrections and storage. Every provider gets the same prompt, the same strict JSON validation and the same single retry. If a provider rejects JSON mode, the app retries without it and still validates the reply.

| Option | Cost | Privacy | Accuracy | Notes |
|---|---|---|---|---|
| **OpenAI** | Pay-per-use. With `gpt-4o-mini` and 1024 px photos, usually well under a cent per photo. | Photo goes to OpenAI. | Good | ChatGPT Plus does **not** cover API use; add credit on platform.openai.com. Check OpenAI's pricing page, prices change. |
| **Google Gemini** | Free tier, rate-limited. | On the free tier Google may use your inputs to improve its products. | Good | Simplest free option. |
| **OpenRouter** | `:free` models cost nothing, rate-limited. | Depends on the upstream provider; free endpoints may log or train on inputs. | Varies by model | Free model IDs change often, so you list them yourself in `OPENROUTER_MODELS`. Pick one that accepts images. |
| **Ollama (local)** | Free. | Nothing leaves your machine. | Noticeably worse at portion sizes | Needs a decent computer. Slow on CPU-only machines (the app waits up to 3 minutes). |

### Setting up Ollama

1. Install it from [ollama.com](https://ollama.com) on the machine that runs FitFox.
2. Pull a vision model. `ollama pull gemma3:4b` (3.4 GB download, about 4 GB of RAM while running) is the realistic choice for an ordinary machine. Bigger vision models (7B and up) need a GPU or 16 GB+ of RAM to be usable.
3. Make sure Ollama is running (`ollama list` should answer), then reload FitFox. The model shows up in the dropdown automatically.
4. If Ollama runs on a different machine than FitFox, start it there with `OLLAMA_HOST=0.0.0.0` and set `OLLAMA_BASE_URL=http://<that-machine-ip>:11434/v1` in FitFox's `.env`.

Small local models can make format mistakes (e.g. "confidence": "high" instead of a number). The app retries once and otherwise shows an error; it never fills in numbers.

**What a real test showed** (`gemma3:4b`, CPU only, 16 cores, 7 GB RAM, four real meal photos):

- **Format:** all four replies were valid JSON on the first try, with no retries and JSON mode accepted.
- **Speed:** 80–100 s per photo without a GPU. A GPU makes this a few seconds.
- **Accuracy:** good enough to start from, never good enough to trust blindly:
  - **Misidentified foods:** a savoury baked pastry was logged as a "croissant", and a tortilla wrap with sausage and cheese as a "burrito" with assumed rice and beans.
  - **Double counting:** chicken noodle soup came back as "chicken in broth with noodles" *plus* a separate "noodles" item.
  - **Implausible numbers:** one item said 200 kcal for 30 g of sauce, and its macros didn't add up to its calories.

That's the confirm screen's job: rename, fix grams, and remove duplicates before you hit Log. If you have the hardware, a bigger model does better. Otherwise Gemini's free tier or OpenAI will be noticeably more accurate.

## Language

FitFox speaks English and Spanish. The first time you open it, it follows your browser or phone language (Spanish if the phone is set to any Spanish variant, otherwise English). To switch, go to **Profile → Language** and tap *English* or *Español*. The choice is saved and applies on every device that uses this server.

The language also goes to the model: it's told to write the food names and notes in that language (e.g. "muslo de pollo", "Se asumió leche entera."). The JSON format and the numbers are identical either way. Some details:

- Entries keep the language they were logged in. Switching later doesn't rename old entries.
- Technical details inside error messages (e.g. the raw HTTP error body from a provider) stay as the provider sent them.
- The CSV export always uses English column names, so spreadsheets and scripts can rely on them.

## Kitchen catalog

`/cocina` has two regions, **International** and **Bolivian**, with 100 dishes each: ingredients (raw grams for the whole recipe), servings, prep time, preparation steps (Spanish) and macros per serving. Search, filter "no warnings for <profile>", log N servings to today, and full create/edit/delete for dishes and ingredients (an ingredient used by a dish can't be deleted).

Where the numbers come from:

- **Ingredient values** (per 100 g): USDA FoodData Central, SR Legacy (April 2018 CSV). Each ingredient shows its FDC/NDB id and the exact USDA description. The 13 Andean ingredients (chuño, tunta, charque, llama, ají amarillo/panca, oca, papaliza, mote, maíz morado, tarwi, cañahua, chicha) come from the *Tablas Peruanas de Composición de Alimentos 2017* (INS/CENAN; the Bolivian table isn't officially online), with their code and page, transcribed in `scripts/seed/peru_values.py`. The PDF is kept in `fuentes/`. Where the table prints "•" (not reported) the value stays empty, never guessed; dishes using those ingredients show fiber as a minimum ("≥") and logged servings store fiber as unknown. Llama meat/charqui get fiber 0 because dietary fiber only exists in plant foods (noted in the app).
- **Dish macros** = Σ(ingredient value × grams / 100) / servings, computed live, so editing an ingredient updates every dish.
- **Recipe quantities** are standard home recipes, not certified. Frying oil is the absorbed amount; cooking losses aren't modelled.

Regenerate the seed (needs the USDA CSV indexed to SQLite; see `scripts/seed/usda_lookup.py`):

```bash
python3 scripts/seed/build_seed.py <usda.db>   # fails if any Peru-table value is missing
```

The catalog version is date + content hash; a new `seed/catalog.json` refreshes the values of seeded ingredients you haven't edited, on the next start. Your dishes, edits and log stay as they are.

## Profiles and medical limits

`/perfil` manages profiles (no passwords; the active one is a cookie). Each profile has its own targets (kcal, protein, minimum fiber), log, history and CSV export. The highlighted **Límites de consumo médicos** section lists the profile's conditions and rules, each with a level (avoid / limit / recommended), an optional portion limit, a message and its source. Rules are fully editable.

Warnings appear on dish lists and dish pages, ingredient pages, the photo confirm screen (per item; free-text names are matched to food groups by keywords), and Today (daily fiber vs. minimum, flagged items).

Seeded: profile **Brad**, condition **hemorroides**:

| Rule | Source |
|---|---|
| Fiber ≥ 28 g/day (14 g per 1,000 kcal) | NIDDK |
| Limit low-fiber foods: processed meat, cheese, meat, fried/fast food, chips, ice cream | NIDDK |
| Limit alcohol and caffeine | NHS |
| Spicy food: mixed evidence, avoid during flares if it bothers you | Altomare et al. 2006 (RCT) |
| Low-fiber dish < 2 g/serving; high-fiber ≥ 5 g/serving | thresholds orientative |

The gram figures 50 g (processed meat), 40 g (cheese) and 150 g (meat) per serving are **orientative**: the sources say "limit", not a number. They're marked in the UI. This is general dietary guidance, not medical advice.

## Using it from your phone on the LAN

1. Start the production server on the machine that will host it: `npm run build && npm start`. `npm start` binds to `0.0.0.0:3000`, so other devices can reach it.
2. Find that machine's LAN IP:
   - Windows: `ipconfig` → "IPv4 Address" (e.g. `192.168.1.23`)
   - macOS: `ipconfig getifaddr en0`
   - Linux: `hostname -I`
3. On the phone, on the same Wi-Fi, open `http://192.168.1.23:3000`.
4. If it doesn't load, allow inbound TCP 3000 in the host's firewall. Windows will usually prompt the first time Node listens; if you dismissed that prompt, add an inbound rule for port 3000 on Private networks.
5. Add to home screen: Safari → Share → *Add to Home Screen*. Chrome on Android → ⋮ → *Add to Home screen*.

Notes:

- **Plain HTTP is fine for the camera.** The capture button is a file input with `capture="environment"`, not `getUserMedia`, so it works without HTTPS.
- Android Chrome only offers a full "Install app" on HTTPS. Over plain LAN HTTP you get a home-screen shortcut instead. If you want the full install, put it behind HTTPS (e.g. Caddy with a local cert, or Tailscale Serve). On iOS, Add to Home Screen works over HTTP and opens standalone.
- There's no auth. Anyone who can reach port 3000 can see and edit your log. Keep it on your home network or behind a VPN like Tailscale. Don't port-forward it to the internet.
- The dev server also works on the LAN (`npm run dev:lan`), but Next.js may block cross-origin dev assets from your phone's origin. If the page loads unstyled or non-interactive, add your IP to `allowedDevOrigins` in `next.config.ts`, or just use the production server.

## Tests

End-to-end tests drive the app in a headless phone-sized Chromium (Playwright for Python).

```bash
pip install -r tests/requirements.txt
python -m playwright install chromium
```

**Automatic suites (no API keys, no cost):** `npm run test:e2e` (or `bash tests/run-e2e.sh`; on Windows run it from Git Bash). It builds the app, starts a fake vision model (`tests/mock-model.mjs`) and a test server on port 3100, and runs three suites, each on a fresh temporary data folder: your `data/` and the keys in your `.env` are not used. Covers the photo flow (retry, errors, JSON-mode fallback, resizing), the model dropdown routing for OpenAI/Ollama, manual entry, targets, history, CSV, English/Spanish, the kitchen ABM, profiles, medical limits and warnings, the nothing-configured state and migration from a first-version database. Screenshots go to `tests/output/`.

**Real models:** with your normal server running and keys in `.env`, `npm run test:real` (or `python tests/real_models.py [--provider openai|gemini|openrouter|ollama] [--url http://host:3000]`) sends every photo in `testPhotos/` to every available model and prints items, grams, kcal, time and errors. Estimates are discarded, so nothing is logged; your selected model is restored. OpenAI charges per photo.

## Project layout

```
app/
  page.tsx                Today screen
  actions.ts              Meal server actions (analyze, save, delete, manual entry, model choice, language)
  add/  history/
  cocina/                 Kitchen: cuisines, dishes, ingredients (+ actions.ts)
  perfil/                 Profiles, medical limits (+ actions.ts)
  settings/               Redirects to /perfil
  api/uploads/[file]/     Serves stored photos (UUID filenames only)
  api/export/             CSV export
  manifest.ts             PWA manifest
components/CaptureFlow.tsx  Camera → resize → analyze → confirm/edit → save
components/ModelPicker.tsx  Vision model dropdown
lib/
  db.ts                   better-sqlite3 connection + schema + migrations
  seed.ts                 Loads seed/*.json on first boot; refreshes unedited ingredients on a new catalog
  catalog.ts              Dishes/ingredients queries; dish macros computed from ingredients
  profile.ts              Profiles, conditions, limits, active profile (cookie)
  warnings.ts             Pure warning evaluator (dishes, ingredients, photo items, daily fiber)
  providers.ts            OpenAI / Gemini / OpenRouter / Ollama presets, Ollama auto-detect
  i18n.ts                 English + Spanish UI strings, language detection
  lang.ts                 Reads/saves the chosen language
  estimate.ts             Model prompt, call, zod validation, single retry
  queries.ts              SQL
  resize.ts               Client-side downscale to 1024 px JPEG
scripts/make-icons.mjs    Regenerates public/*.png icons (no dependencies)
scripts/seed/             Recipe sources + build_seed.py → seed/catalog.json, seed/profiles.json
data/                     Created at runtime: food.db, uploads/  (git-ignored)
```

## Schema

- `meals(id, created_at, day, source['photo'|'manual'], image, notes, model, profile_id → profiles ON DELETE CASCADE)`
- `entries(id, meal_id → meals ON DELETE CASCADE, name, grams, kcal, protein_g, carbs_g, fat_g, fiber_g (null = unknown), confidence, dish_id → dishes)`
- `settings(key, value)`: `model_choice`, `lang`, `catalog_generated` (old `kcal_target`/`protein_target` are copied into the first profile)
- `profiles(id, name, kcal_target, protein_target, fiber_target, notes)`; `conditions`; `profile_conditions`
- `medical_limits(profile_id, condition_id, kind['tag'|'fiber_min_daily'|'fiber_low_serving'|'fiber_high_serving'], tag, level['avoid'|'limit'|'favor'], threshold, min_g_day, max_g_serving, message_es/en, source_title, source_url, is_estimate)`
- `cuisines`; `tags(code, names, keywords)`; `ingredients` (per 100 g, NULL = not given by the source, `source`, `source_ref`, `edited`); `ingredient_tags`
- `dishes(cuisine_id, names, servings, prep_minutes, instructions_es)`; `dish_ingredients(dish_id, ingredient_id ON DELETE RESTRICT, grams)`; `dish_tags`

Older databases are migrated in place on start: new columns are added, existing meals go to the first profile.

Deleting the last entry of a meal also deletes the meal row and its photo.
