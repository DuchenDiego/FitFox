import "server-only";
import fs from "node:fs";
import path from "node:path";
import { db, UPLOAD_DIR } from "./db";
import { localDay } from "./day";
import type { FiberTotal, Totals } from "./types";

export type EntryRow = {
  id: number;
  meal_id: number;
  name: string;
  grams: number;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number | null;
  confidence: number | null;
  dish_id: number | null;
  created_at: number;
  image: string | null;
  source: "photo" | "manual";
};

export type DayTotals = Totals & { day: string; count: number; fiber_g: number; fiber_missing: number };

export function getEntriesForDay(profileId: number, day: string): EntryRow[] {
  return db
    .prepare(
      `SELECT e.id, e.meal_id, e.name, e.grams, e.kcal, e.protein_g, e.carbs_g, e.fat_g, e.fiber_g, e.confidence, e.dish_id,
              m.created_at, m.image, m.source
         FROM entries e JOIN meals m ON m.id = e.meal_id
        WHERE m.profile_id = ? AND m.day = ?
        ORDER BY m.created_at DESC, e.id ASC`,
    )
    .all(profileId, day) as EntryRow[];
}

export function sumTotals(rows: Totals[]): Totals {
  return rows.reduce(
    (t, r) => ({
      kcal: t.kcal + r.kcal,
      protein_g: t.protein_g + r.protein_g,
      carbs_g: t.carbs_g + r.carbs_g,
      fat_g: t.fat_g + r.fat_g,
    }),
    { kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0 },
  );
}

export function sumFiber(rows: { fiber_g: number | null }[]): FiberTotal {
  const out: FiberTotal = { fiber_g: 0, missing: 0 };
  for (const r of rows) {
    if (r.fiber_g === null) out.missing++;
    else out.fiber_g += r.fiber_g;
  }
  return out;
}

export function getDailyTotalsSince(profileId: number, fromDay: string): DayTotals[] {
  return db
    .prepare(
      `SELECT m.day AS day, COUNT(e.id) AS count,
              SUM(e.kcal) AS kcal, SUM(e.protein_g) AS protein_g,
              SUM(e.carbs_g) AS carbs_g, SUM(e.fat_g) AS fat_g,
              COALESCE(SUM(e.fiber_g), 0) AS fiber_g, SUM(e.fiber_g IS NULL) AS fiber_missing
         FROM entries e JOIN meals m ON m.id = e.meal_id
        WHERE m.profile_id = ? AND m.day >= ?
        GROUP BY m.day`,
    )
    .all(profileId, fromDay) as DayTotals[];
}

export function getModelChoice(): string | null {
  const row = db.prepare(`SELECT value FROM settings WHERE key = 'model_choice'`).get() as { value: string } | undefined;
  return row?.value ?? null;
}

export function setModelChoice(id: string) {
  db.prepare(`INSERT INTO settings (key, value) VALUES ('model_choice', ?)
              ON CONFLICT(key) DO UPDATE SET value = excluded.value`).run(id);
}

export type NewEntry = {
  name: string;
  grams: number;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number | null;
  confidence: number | null;
  dish_id?: number | null;
};

export function insertMeal(meal: {
  profileId: number;
  source: "photo" | "manual";
  image: string | null;
  notes: string | null;
  model: string | null;
  items: NewEntry[];
}): number {
  const now = new Date();
  const insMeal = db.prepare(
    `INSERT INTO meals (created_at, day, source, image, notes, model, profile_id) VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );
  const insEntry = db.prepare(
    `INSERT INTO entries (meal_id, name, grams, kcal, protein_g, carbs_g, fat_g, fiber_g, confidence, dish_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  return db.transaction(() => {
    const mealId = Number(insMeal.run(now.getTime(), localDay(now), meal.source, meal.image, meal.notes, meal.model, meal.profileId).lastInsertRowid);
    for (const it of meal.items) {
      insEntry.run(mealId, it.name, it.grams, it.kcal, it.protein_g, it.carbs_g, it.fat_g, it.fiber_g, it.confidence, it.dish_id ?? null);
    }
    return mealId;
  })();
}

/** Delete one entry of this profile. If its meal is left empty, delete the meal and its photo too. */
export function deleteEntry(profileId: number, id: number) {
  const orphanImage = db.transaction((): string | null => {
    const row = db
      .prepare(`SELECT e.meal_id FROM entries e JOIN meals m ON m.id = e.meal_id WHERE e.id = ? AND m.profile_id = ?`)
      .get(id, profileId) as { meal_id: number } | undefined;
    if (!row) return null;
    db.prepare(`DELETE FROM entries WHERE id = ?`).run(id);
    const left = db.prepare(`SELECT COUNT(*) AS n FROM entries WHERE meal_id = ?`).get(row.meal_id) as { n: number };
    if (left.n > 0) return null;
    const meal = db.prepare(`SELECT image FROM meals WHERE id = ?`).get(row.meal_id) as { image: string | null };
    db.prepare(`DELETE FROM meals WHERE id = ?`).run(row.meal_id);
    return meal.image;
  })();
  if (orphanImage) removeUpload(orphanImage);
}

export function removeUpload(filename: string) {
  if (!/^[0-9a-f-]{36}\.jpg$/.test(filename)) return;
  fs.rm(path.join(UPLOAD_DIR, filename), { force: true }, () => {});
}

/** Deleting a profile cascades to its meals; remove their photos from disk as well. */
export function deleteProfileData(profileId: number) {
  const images = db.prepare(`SELECT image FROM meals WHERE profile_id = ? AND image IS NOT NULL`).all(profileId) as { image: string }[];
  db.prepare(`DELETE FROM profiles WHERE id = ?`).run(profileId);
  for (const r of images) removeUpload(r.image);
}

export function getAllEntriesForExport(profileId: number) {
  return db
    .prepare(
      `SELECT m.day, m.created_at, m.id AS meal_id, m.source, e.id AS entry_id, e.name, e.grams,
              e.kcal, e.protein_g, e.carbs_g, e.fat_g, e.fiber_g, e.confidence, m.model, m.notes
         FROM entries e JOIN meals m ON m.id = e.meal_id
        WHERE m.profile_id = ?
        ORDER BY m.created_at ASC, e.id ASC`,
    )
    .all(profileId) as {
    day: string;
    created_at: number;
    meal_id: number;
    source: string;
    entry_id: number;
    name: string;
    grams: number;
    kcal: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    fiber_g: number | null;
    confidence: number | null;
    model: string | null;
    notes: string | null;
  }[];
}
