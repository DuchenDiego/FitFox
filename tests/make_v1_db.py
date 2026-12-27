"""Create a database in the format of FitFox's first version, with one entry, to test migration."""
import datetime, os, sqlite3, sys, time

path = os.path.join(sys.argv[1], "food.db")
os.makedirs(os.path.join(sys.argv[1], "uploads"), exist_ok=True)
c = sqlite3.connect(path)
c.executescript("""
CREATE TABLE meals (id INTEGER PRIMARY KEY AUTOINCREMENT, created_at INTEGER NOT NULL, day TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('photo','manual')), image TEXT, notes TEXT);
CREATE TABLE entries (id INTEGER PRIMARY KEY AUTOINCREMENT, meal_id INTEGER NOT NULL REFERENCES meals(id) ON DELETE CASCADE,
  name TEXT NOT NULL, grams REAL NOT NULL, kcal REAL NOT NULL, protein_g REAL NOT NULL, carbs_g REAL NOT NULL, fat_g REAL NOT NULL, confidence REAL);
CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
INSERT INTO settings VALUES ('kcal_target','2000'),('protein_target','120');
""")
c.execute("INSERT INTO meals (created_at, day, source) VALUES (?, ?, 'manual')", (int(time.time() * 1000), datetime.date.today().isoformat()))
c.execute("INSERT INTO entries (meal_id, name, grams, kcal, protein_g, carbs_g, fat_g) VALUES (1, 'old apple', 150, 78, 0.4, 21, 0.3)")
c.commit()
