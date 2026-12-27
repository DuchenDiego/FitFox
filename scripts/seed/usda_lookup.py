"""Search helper over a local SQLite index of USDA SR Legacy (built from the official CSV).
Usage: python3 usda_lookup.py <usda.db> "pattern%" [...]   (SQL LIKE patterns)"""
import sqlite3, sys
db = sqlite3.connect(sys.argv[1])
for pat in sys.argv[2:]:
    print(f"== {pat}")
    for r in db.execute("select fdc_id, descr, kcal, protein, fat, carbs, fiber from f where descr like ? order by length(descr) limit 6", (pat,)):
        print("  ", r)
