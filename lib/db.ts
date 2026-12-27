import "server-only";
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { seed } from "./seed";

// FITFOX_DATA_DIR lets the test runner use a throwaway folder instead of your real data/.
export const DATA_DIR = process.env.FITFOX_DATA_DIR ? path.resolve(process.env.FITFOX_DATA_DIR) : path.join(process.cwd(), "data");
export const UPLOAD_DIR = path.join(DATA_DIR, "uploads");
const DB_PATH = path.join(DATA_DIR, "food.db");

const SCHEMA = `
CREATE TABLE IF NOT EXISTS meals (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at  INTEGER NOT NULL,              -- epoch ms
  day         TEXT    NOT NULL,              -- YYYY-MM-DD, server local time
  source      TEXT    NOT NULL CHECK (source IN ('photo', 'manual')),
  image       TEXT,                          -- filename in data/uploads, null for manual
  notes       TEXT
);
CREATE INDEX IF NOT EXISTS meals_day ON meals(day);

CREATE TABLE IF NOT EXISTS entries (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  meal_id     INTEGER NOT NULL REFERENCES meals(id) ON DELETE CASCADE,
  name        TEXT    NOT NULL,
  grams       REAL    NOT NULL,
  kcal        REAL    NOT NULL,
  protein_g   REAL    NOT NULL,
  carbs_g     REAL    NOT NULL,
  fat_g       REAL    NOT NULL,
  confidence  REAL                            -- 0..1 from the model, null for manual
);
CREATE INDEX IF NOT EXISTS entries_meal ON entries(meal_id);

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
INSERT OR IGNORE INTO settings (key, value) VALUES ('kcal_target', '2000'), ('protein_target', '120');

-- ---------- Profiles and medical limits ----------
CREATE TABLE IF NOT EXISTS profiles (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  name            TEXT    NOT NULL UNIQUE COLLATE NOCASE,
  kcal_target     INTEGER NOT NULL DEFAULT 2000,
  protein_target  INTEGER NOT NULL DEFAULT 120,
  fiber_target    INTEGER NOT NULL DEFAULT 25,
  notes           TEXT    NOT NULL DEFAULT '',
  created_at      INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS conditions (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  code            TEXT    UNIQUE,
  name_es         TEXT    NOT NULL,
  name_en         TEXT    NOT NULL,
  description_es  TEXT    NOT NULL DEFAULT '',
  description_en  TEXT    NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS profile_conditions (
  profile_id    INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  condition_id  INTEGER NOT NULL REFERENCES conditions(id) ON DELETE CASCADE,
  PRIMARY KEY (profile_id, condition_id)
);

-- One rule = one consumption limit shown and enforced as a warning.
CREATE TABLE IF NOT EXISTS medical_limits (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_id     INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  condition_id   INTEGER REFERENCES conditions(id) ON DELETE SET NULL,
  kind           TEXT    NOT NULL CHECK (kind IN ('tag', 'fiber_min_daily', 'fiber_low_serving', 'fiber_high_serving')),
  tag            TEXT    REFERENCES tags(code) ON DELETE CASCADE,
  level          TEXT    NOT NULL CHECK (level IN ('avoid', 'limit', 'favor')),
  threshold      REAL,          -- g fiber per serving (fiber_low/high_serving)
  min_g_day      REAL,          -- g fiber per day (fiber_min_daily)
  max_g_serving  REAL,          -- g of tagged ingredients per serving (tag)
  message_es     TEXT    NOT NULL DEFAULT '',
  message_en     TEXT    NOT NULL DEFAULT '',
  source_title   TEXT    NOT NULL DEFAULT '',
  source_url     TEXT    NOT NULL DEFAULT '',
  is_estimate    INTEGER NOT NULL DEFAULT 0   -- 1 = figure not stated by the source (orientativo)
);
CREATE INDEX IF NOT EXISTS medical_limits_profile ON medical_limits(profile_id);

-- ---------- Cooking catalog ----------
CREATE TABLE IF NOT EXISTS cuisines (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  code            TEXT    NOT NULL UNIQUE,
  name_es         TEXT    NOT NULL,
  name_en         TEXT    NOT NULL,
  description_es  TEXT    NOT NULL DEFAULT '',
  description_en  TEXT    NOT NULL DEFAULT '',
  sort            INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS tags (
  code      TEXT PRIMARY KEY,
  name_es   TEXT NOT NULL,
  name_en   TEXT NOT NULL,
  keywords  TEXT NOT NULL DEFAULT ''   -- comma-separated words matched against free-text food names
);

-- Nutrients per 100 g edible portion. NULL = not stated by the source (never guessed).
CREATE TABLE IF NOT EXISTS ingredients (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  code         TEXT    UNIQUE,               -- seed key; NULL for user-created
  name_es      TEXT    NOT NULL,
  name_en      TEXT    NOT NULL DEFAULT '',
  kcal         REAL,
  protein_g    REAL,
  carbs_g      REAL,
  fat_g        REAL,
  fiber_g      REAL,
  sodium_mg    REAL,
  source       TEXT    NOT NULL DEFAULT '',
  source_ref   TEXT    NOT NULL DEFAULT '',
  source_desc  TEXT    NOT NULL DEFAULT '',
  edited       INTEGER NOT NULL DEFAULT 0    -- 1 once the user changes it: seed refreshes leave it alone
);

CREATE TABLE IF NOT EXISTS ingredient_tags (
  ingredient_id  INTEGER NOT NULL REFERENCES ingredients(id) ON DELETE CASCADE,
  tag            TEXT    NOT NULL REFERENCES tags(code) ON DELETE CASCADE,
  PRIMARY KEY (ingredient_id, tag)
);

CREATE TABLE IF NOT EXISTS dishes (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  code             TEXT    UNIQUE,
  cuisine_id       INTEGER NOT NULL REFERENCES cuisines(id) ON DELETE RESTRICT,
  name_es          TEXT    NOT NULL,
  name_en          TEXT    NOT NULL DEFAULT '',
  servings         REAL    NOT NULL CHECK (servings > 0),
  prep_minutes     INTEGER,
  instructions_es  TEXT    NOT NULL DEFAULT '',
  edited           INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS dishes_cuisine ON dishes(cuisine_id);

-- Raw grams for the whole recipe. Ingredients in use cannot be deleted.
CREATE TABLE IF NOT EXISTS dish_ingredients (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  dish_id        INTEGER NOT NULL REFERENCES dishes(id) ON DELETE CASCADE,
  ingredient_id  INTEGER NOT NULL REFERENCES ingredients(id) ON DELETE RESTRICT,
  grams          REAL    NOT NULL CHECK (grams > 0),
  sort           INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS dish_ingredients_dish ON dish_ingredients(dish_id);
CREATE INDEX IF NOT EXISTS dish_ingredients_ing ON dish_ingredients(ingredient_id);

CREATE TABLE IF NOT EXISTS dish_tags (
  dish_id  INTEGER NOT NULL REFERENCES dishes(id) ON DELETE CASCADE,
  tag      TEXT    NOT NULL REFERENCES tags(code) ON DELETE CASCADE,
  PRIMARY KEY (dish_id, tag)
);
`;

/** Additive migrations for databases created by older versions. */
function migrate(db: Database.Database) {
  const cols = (db.prepare(`PRAGMA table_info(meals)`).all() as { name: string }[]).map((c) => c.name);
  if (!cols.includes("model")) db.exec(`ALTER TABLE meals ADD COLUMN model TEXT`); // "provider:model", null for manual
  if (!cols.includes("profile_id")) db.exec(`ALTER TABLE meals ADD COLUMN profile_id INTEGER REFERENCES profiles(id) ON DELETE CASCADE`);
  const ecols = (db.prepare(`PRAGMA table_info(entries)`).all() as { name: string }[]).map((c) => c.name);
  if (!ecols.includes("fiber_g")) db.exec(`ALTER TABLE entries ADD COLUMN fiber_g REAL`); // null = unknown
  if (!ecols.includes("dish_id")) db.exec(`ALTER TABLE entries ADD COLUMN dish_id INTEGER REFERENCES dishes(id) ON DELETE SET NULL`);
  db.exec(`CREATE INDEX IF NOT EXISTS meals_profile_day ON meals(profile_id, day)`);
}

function open(): Database.Database {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const db = new Database(DB_PATH);
  // Several Next.js workers may open the file at once (e.g. during build) while the first one seeds.
  db.pragma("busy_timeout = 15000");
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(SCHEMA);
  migrate(db);
  seed(db);
  return db;
}

// Reuse one connection across dev hot reloads.
const g = globalThis as unknown as { __foodDb?: Database.Database };
export const db: Database.Database = g.__foodDb ?? (g.__foodDb = open());
