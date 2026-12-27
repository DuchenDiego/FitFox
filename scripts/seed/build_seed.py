"""Build seed/catalog.json from the recipe sources and official composition tables.

Inputs
  - USDA SR Legacy index (SQLite built from the official CSV download; see README_SEED.md)
  - peru_values.py: values typed from the Tablas Peruanas de Composición de Alimentos 2017
  - ingredients_src.py, dishes_intl.py, dishes_bolivia.py, medical_src.py

Usage
  python3 build_seed.py <usda.db> [--allow-missing-peru]

Without --allow-missing-peru the build fails if any Peru-table value is missing, so the
committed seed never contains invented numbers.
"""
import hashlib, json, os, sqlite3, sys
from datetime import date

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from ingredients_src import I  # noqa: E402
import dishes_intl, dishes_bolivia, medical_src  # noqa: E402
try:
    from peru_values import P  # noqa: E402
except ImportError:
    P = {}

OUT = os.path.join(HERE, "..", "..", "seed")
NUTRIENTS = ["kcal", "protein_g", "carbs_g", "fat_g", "fiber_g", "sodium_mg"]


def usda(db, pattern):
    r = db.execute(
        "select fdc_id, ndb, descr, kcal, protein, carbs, fat, fiber, sodium from f where descr like ? order by length(descr) limit 1",
        (pattern,),
    ).fetchone()
    if not r:
        raise SystemExit(f"USDA pattern not found: {pattern}")
    fdc, ndb, descr, *vals = r
    return fdc, ndb, descr, dict(zip(NUTRIENTS, vals))


def main():
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    db = sqlite3.connect(sys.argv[1])
    allow_missing = "--allow-missing-peru" in sys.argv

    ingredients, missing = [], []
    for key, (es, en, src, ref, tags) in I.items():
        item = {"code": key, "name_es": es, "name_en": en, "tags": tags}
        if src == "usda":
            fdc, ndb, descr, vals = usda(db, ref)
            item.update(vals)
            item.update(source="USDA FoodData Central – SR Legacy (2018)", source_ref=f"FDC {fdc} / NDB {ndb}", source_desc=descr)
        else:
            v = P.get(key)
            if not v:
                missing.append(key)
                item.update({n: None for n in NUTRIENTS})
                item.update(source="PENDIENTE – Tablas Peruanas de Composición de Alimentos 2017", source_ref="", source_desc=ref)
            else:
                item.update({n: v.get(n) for n in NUTRIENTS})
                item.update(
                    source="Tablas Peruanas de Composición de Alimentos 2017 (INS/CENAN)",
                    source_ref=f"Código {v['code']}, pág. {v['page']}" + (f" ({v['note']})" if v.get("note") else ""),
                    source_desc=v["name"],
                )
        # A missing sodium/fiber value in a table is stored as null, never guessed.
        ingredients.append(item)

    if missing and not allow_missing:
        raise SystemExit(f"Missing Peru-table values for: {', '.join(missing)}")

    keys = set(I)
    dishes = []
    for cuisine, mod in (("internacional", dishes_intl), ("bolivia", dishes_bolivia)):
        if len(mod.D) != 100:
            raise SystemExit(f"{cuisine}: expected 100 dishes, got {len(mod.D)}")
        for code, es, en, servings, minutes, ings, steps, tags in mod.D:
            rows = []
            for part in ings.split(";"):
                k, g = part.split()
                if k not in keys:
                    raise SystemExit(f"{code}: unknown ingredient {k}")
                rows.append({"ingredient": k, "grams": float(g)})
            dishes.append({
                "code": code, "cuisine": cuisine, "name_es": es, "name_en": en,
                "servings": servings, "prep_minutes": minutes,
                "instructions_es": steps, "tags": [t for t in tags.split(",") if t],
                "ingredients": rows,
            })

    codes = [d["code"] for d in dishes]
    dup = {c for c in codes if codes.count(c) > 1}
    if dup:
        raise SystemExit(f"Duplicate dish codes: {dup}")

    # Version = date + content hash, so any data change triggers a refresh of existing databases.
    digest = hashlib.sha256(json.dumps([ingredients, dishes], ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:10]
    catalog = {
        "version": 1,
        "generated": f"{date.today().isoformat()}-{digest}",
        "sources": medical_src.CATALOG_SOURCES,
        "tags": medical_src.TAGS,
        "cuisines": medical_src.CUISINES,
        "ingredients": ingredients,
        "dishes": dishes,
    }
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, "catalog.json"), "w", encoding="utf-8") as f:
        json.dump(catalog, f, ensure_ascii=False, indent=1)
    with open(os.path.join(OUT, "profiles.json"), "w", encoding="utf-8") as f:
        json.dump({"version": 1, "conditions": medical_src.CONDITIONS, "profiles": medical_src.PROFILES}, f, ensure_ascii=False, indent=1)

    print(f"ingredients: {len(ingredients)} ({len(missing)} pending Peru values)")
    print(f"dishes: {len(dishes)}")


if __name__ == "__main__":
    main()
