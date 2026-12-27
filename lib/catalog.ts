import "server-only";
import { db } from "./db";
import type { Lang } from "./i18n";
import { matchesQuery } from "./text";

export type Tag = { code: string; name_es: string; name_en: string; keywords: string };
export type Cuisine = { id: number; code: string; name_es: string; name_en: string; description_es: string; description_en: string; sort: number; dish_count: number };

export const NUTRIENTS = ["kcal", "protein_g", "carbs_g", "fat_g", "fiber_g"] as const;
export type Nutrient = (typeof NUTRIENTS)[number];
export type Macros = Record<Nutrient, number>;

export type Ingredient = {
  id: number;
  code: string | null;
  name_es: string;
  name_en: string;
  kcal: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  fiber_g: number | null;
  sodium_mg: number | null;
  source: string;
  source_ref: string;
  source_desc: string;
  edited: number;
  tags: string[];
  used_in: number;
};

export type DishLine = { ingredient: Ingredient; grams: number };

export type Dish = {
  id: number;
  code: string | null;
  cuisine_id: number;
  cuisine_code: string;
  name_es: string;
  name_en: string;
  servings: number;
  prep_minutes: number | null;
  instructions_es: string;
  edited: number;
  dish_tags: string[];
  /** Dish tags plus tags inherited from its ingredients. */
  tags: string[];
  lines: DishLine[];
  total: Macros;
  perServing: Macros;
  servingGrams: number;
  /** Grams per serving of ingredients carrying each tag. */
  tagGramsPerServing: Record<string, number>;
  /** Ingredients without values (e.g. pending table data): macros are a lower bound. */
  incomplete: string[];
  /** Ingredients whose source gives no fiber value: fiber is a lower bound. */
  fiberUnknown: string[];
};

export const displayName = (x: { name_es: string; name_en: string }, lang: Lang) => (lang === "en" && x.name_en ? x.name_en : x.name_es);

export function listTags(): Tag[] {
  return db.prepare(`SELECT * FROM tags ORDER BY name_es`).all() as Tag[];
}

export function listCuisines(): Cuisine[] {
  return db
    .prepare(`SELECT c.*, (SELECT COUNT(*) FROM dishes d WHERE d.cuisine_id = c.id) AS dish_count FROM cuisines c ORDER BY sort, name_es`)
    .all() as Cuisine[];
}

export function getCuisineByCode(code: string): Cuisine | null {
  return listCuisines().find((c) => c.code === code) ?? null;
}

function ingredientTags(): Map<number, string[]> {
  const m = new Map<number, string[]>();
  for (const r of db.prepare(`SELECT ingredient_id, tag FROM ingredient_tags ORDER BY tag`).all() as { ingredient_id: number; tag: string }[]) {
    m.set(r.ingredient_id, [...(m.get(r.ingredient_id) ?? []), r.tag]);
  }
  return m;
}

type IngredientRow = Omit<Ingredient, "tags">;

export function listIngredients(query = ""): Ingredient[] {
  const tags = ingredientTags();
  const rows = db
    .prepare(`SELECT i.*, (SELECT COUNT(DISTINCT dish_id) FROM dish_ingredients di WHERE di.ingredient_id = i.id) AS used_in
                FROM ingredients i ORDER BY i.name_es COLLATE NOCASE`)
    .all() as IngredientRow[];
  return rows
    .map((r) => ({ ...r, tags: tags.get(r.id) ?? [] }))
    .filter((r) => matchesQuery(`${r.name_es} ${r.name_en}`, query));
}

export function getIngredient(id: number): Ingredient | null {
  return listIngredients().find((i) => i.id === id) ?? null;
}

/** Dishes, with macros computed from their ingredients. */
export function listDishes(opts: { cuisineId?: number; query?: string; ingredientId?: number } = {}): Dish[] {
  const ingById = new Map(listIngredients().map((i) => [i.id, i]));
  const where: string[] = [];
  const args: (number | string)[] = [];
  if (opts.cuisineId) {
    where.push(`d.cuisine_id = ?`);
    args.push(opts.cuisineId);
  }
  if (opts.ingredientId) {
    where.push(`d.id IN (SELECT dish_id FROM dish_ingredients WHERE ingredient_id = ?)`);
    args.push(opts.ingredientId);
  }
  const dishes = db
    .prepare(
      `SELECT d.*, c.code AS cuisine_code FROM dishes d JOIN cuisines c ON c.id = d.cuisine_id
        ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY d.name_es COLLATE NOCASE`,
    )
    .all(...args) as Omit<Dish, "dish_tags" | "tags" | "lines" | "total" | "perServing" | "servingGrams" | "tagGramsPerServing" | "incomplete" | "fiberUnknown">[];

  const lines = new Map<number, DishLine[]>();
  for (const r of db.prepare(`SELECT dish_id, ingredient_id, grams FROM dish_ingredients ORDER BY dish_id, sort, id`).all() as {
    dish_id: number;
    ingredient_id: number;
    grams: number;
  }[]) {
    const ing = ingById.get(r.ingredient_id);
    if (ing) lines.set(r.dish_id, [...(lines.get(r.dish_id) ?? []), { ingredient: ing, grams: r.grams }]);
  }
  const dtags = new Map<number, string[]>();
  for (const r of db.prepare(`SELECT dish_id, tag FROM dish_tags ORDER BY tag`).all() as { dish_id: number; tag: string }[]) {
    dtags.set(r.dish_id, [...(dtags.get(r.dish_id) ?? []), r.tag]);
  }

  const out = dishes.map((d) => {
    const ls = lines.get(d.id) ?? [];
    const total = { kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0 } as Macros;
    const tagGrams: Record<string, number> = {};
    const incomplete: string[] = [];
    const fiberUnknown: string[] = [];
    let grams = 0;
    for (const { ingredient: i, grams: g } of ls) {
      grams += g;
      if (i.kcal === null) incomplete.push(i.name_es);
      else if (i.fiber_g === null) fiberUnknown.push(i.name_es);
      for (const n of NUTRIENTS) total[n] += ((i[n] ?? 0) * g) / 100;
      for (const t of i.tags) tagGrams[t] = (tagGrams[t] ?? 0) + g / d.servings;
    }
    const perServing = Object.fromEntries(NUTRIENTS.map((n) => [n, total[n] / d.servings])) as Macros;
    const dish_tags = dtags.get(d.id) ?? [];
    const tags = [...new Set([...dish_tags, ...ls.flatMap((l) => l.ingredient.tags)])].sort();
    return { ...d, dish_tags, tags, lines: ls, total, perServing, servingGrams: grams / d.servings, tagGramsPerServing: tagGrams, incomplete, fiberUnknown };
  });
  return opts.query ? out.filter((d) => matchesQuery(`${d.name_es} ${d.name_en}`, opts.query!)) : out;
}

export function getDish(id: number): Dish | null {
  const row = db.prepare(`SELECT cuisine_id FROM dishes WHERE id = ?`).get(id) as { cuisine_id: number } | undefined;
  if (!row) return null;
  return listDishes({ cuisineId: row.cuisine_id }).find((d) => d.id === id) ?? null;
}

// ---------- Writes ----------

export type IngredientInput = {
  name_es: string;
  name_en: string;
  kcal: number | null;
  protein_g: number | null;
  carbs_g: number | null;
  fat_g: number | null;
  fiber_g: number | null;
  sodium_mg: number | null;
  source: string;
  source_ref: string;
  tags: string[];
};

function setIngredientTags(id: number, tags: string[]) {
  db.prepare(`DELETE FROM ingredient_tags WHERE ingredient_id = ?`).run(id);
  const ins = db.prepare(`INSERT OR IGNORE INTO ingredient_tags (ingredient_id, tag) SELECT ?, code FROM tags WHERE code = ?`);
  for (const t of tags) ins.run(id, t);
}

export function saveIngredient(id: number | null, x: IngredientInput): number {
  return db.transaction(() => {
    const { tags, ...v } = x;
    let ingId = id;
    if (ingId === null) {
      ingId = Number(
        db
          .prepare(`INSERT INTO ingredients (name_es, name_en, kcal, protein_g, carbs_g, fat_g, fiber_g, sodium_mg, source, source_ref, edited)
                    VALUES (@name_es, @name_en, @kcal, @protein_g, @carbs_g, @fat_g, @fiber_g, @sodium_mg, @source, @source_ref, 1)`)
          .run(v).lastInsertRowid,
      );
    } else {
      db.prepare(`UPDATE ingredients SET name_es=@name_es, name_en=@name_en, kcal=@kcal, protein_g=@protein_g, carbs_g=@carbs_g, fat_g=@fat_g,
                    fiber_g=@fiber_g, sodium_mg=@sodium_mg, source=@source, source_ref=@source_ref, edited=1 WHERE id=@id`).run({ ...v, id: ingId });
    }
    setIngredientTags(ingId, tags);
    return ingId;
  })();
}

/** Returns the number of dishes using it; deletes only when that is 0. */
export function deleteIngredient(id: number): number {
  const used = (db.prepare(`SELECT COUNT(DISTINCT dish_id) AS n FROM dish_ingredients WHERE ingredient_id = ?`).get(id) as { n: number }).n;
  if (used === 0) db.prepare(`DELETE FROM ingredients WHERE id = ?`).run(id);
  return used;
}

export type DishInput = {
  cuisine_id: number;
  name_es: string;
  name_en: string;
  servings: number;
  prep_minutes: number | null;
  instructions_es: string;
  tags: string[];
  lines: { ingredient_id: number; grams: number }[];
};

export function saveDish(id: number | null, x: DishInput): number {
  return db.transaction(() => {
    const v = { cuisine_id: x.cuisine_id, name_es: x.name_es, name_en: x.name_en, servings: x.servings, prep_minutes: x.prep_minutes, instructions_es: x.instructions_es };
    let dishId = id;
    if (dishId === null) {
      dishId = Number(
        db.prepare(`INSERT INTO dishes (cuisine_id, name_es, name_en, servings, prep_minutes, instructions_es, edited)
                    VALUES (@cuisine_id, @name_es, @name_en, @servings, @prep_minutes, @instructions_es, 1)`).run(v).lastInsertRowid,
      );
    } else {
      db.prepare(`UPDATE dishes SET cuisine_id=@cuisine_id, name_es=@name_es, name_en=@name_en, servings=@servings, prep_minutes=@prep_minutes,
                    instructions_es=@instructions_es, edited=1 WHERE id=@id`).run({ ...v, id: dishId });
      db.prepare(`DELETE FROM dish_ingredients WHERE dish_id = ?`).run(dishId);
      db.prepare(`DELETE FROM dish_tags WHERE dish_id = ?`).run(dishId);
    }
    const insLine = db.prepare(`INSERT INTO dish_ingredients (dish_id, ingredient_id, grams, sort) VALUES (?, ?, ?, ?)`);
    x.lines.forEach((l, i) => insLine.run(dishId, l.ingredient_id, l.grams, i));
    const insTag = db.prepare(`INSERT OR IGNORE INTO dish_tags (dish_id, tag) SELECT ?, code FROM tags WHERE code = ?`);
    for (const t of x.tags) insTag.run(dishId, t);
    return dishId;
  })();
}

export function deleteDish(id: number) {
  db.prepare(`DELETE FROM dishes WHERE id = ?`).run(id);
}
