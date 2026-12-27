"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { deleteDish, deleteIngredient, getDish, saveDish, saveIngredient } from "@/lib/catalog";
import { db } from "@/lib/db";
import { fmt } from "@/lib/i18n";
import { getDict } from "@/lib/lang";
import { getActiveProfile } from "@/lib/profile";
import { insertMeal } from "@/lib/queries";

export type FormState = { error?: string; values?: Record<string, string | string[]>; ok?: string };

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
/** "" -> null, else a finite non-negative number, else NaN (invalid). */
function optNum(v: string): number | null {
  if (v === "") return null;
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : NaN;
}

function refresh() {
  revalidatePath("/cocina", "layout");
}

// ---------- Ingredients ----------

export async function saveIngredientAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const { t } = await getDict();
  const id = str(fd, "id") ? Number(str(fd, "id")) : null;
  const values = Object.fromEntries(
    ["name_es", "name_en", "kcal", "protein_g", "carbs_g", "fat_g", "fiber_g", "sodium_mg", "source", "source_ref"].map((k) => [k, str(fd, k)]),
  );
  const tags = fd.getAll("tags").map(String);
  const back = { values: { ...values, tags } };
  if (!values.name_es) return { error: t.errNameRequired, ...back };
  const nums = Object.fromEntries(["kcal", "protein_g", "carbs_g", "fat_g", "fiber_g", "sodium_mg"].map((k) => [k, optNum(values[k])])) as Record<string, number | null>;
  const bad = Object.entries(nums).find(([, v]) => Number.isNaN(v));
  if (bad) return { error: fmt(t.errNumber, { label: bad[0] }), ...back };
  if (nums.kcal === null) return { error: t.errKcalRequired, ...back };

  const newId = saveIngredient(id, {
    name_es: values.name_es,
    name_en: values.name_en,
    kcal: nums.kcal,
    protein_g: nums.protein_g,
    carbs_g: nums.carbs_g,
    fat_g: nums.fat_g,
    fiber_g: nums.fiber_g,
    sodium_mg: nums.sodium_mg,
    source: values.source || t.userSource,
    source_ref: values.source_ref,
    tags,
  });
  refresh();
  redirect(`/cocina/ingredientes/${newId}`);
}

export async function deleteIngredientAction(id: number): Promise<{ error?: string }> {
  const { t } = await getDict();
  const used = deleteIngredient(id);
  if (used > 0) return { error: fmt(t.errIngredientInUse, { n: used }) };
  refresh();
  redirect("/cocina/ingredientes");
}

// ---------- Dishes ----------

export async function saveDishAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const { t } = await getDict();
  const id = str(fd, "id") ? Number(str(fd, "id")) : null;
  const values = Object.fromEntries(
    ["cuisine_id", "name_es", "name_en", "servings", "prep_minutes", "instructions_es"].map((k) => [k, str(fd, k)]),
  );
  const ingIds = fd.getAll("line_ingredient").map(String);
  const grams = fd.getAll("line_grams").map(String);
  const tags = fd.getAll("tags").map(String);
  const back = { values: { ...values, tags, line_ingredient: ingIds, line_grams: grams } };

  if (!values.name_es) return { error: t.errNameRequired, ...back };
  const cuisineId = Number(values.cuisine_id);
  if (!db.prepare(`SELECT 1 FROM cuisines WHERE id = ?`).get(cuisineId)) return { error: t.errCuisine, ...back };
  const servings = optNum(values.servings);
  if (!servings || Number.isNaN(servings) || servings <= 0) return { error: t.errServings, ...back };
  const prep = optNum(values.prep_minutes);
  if (Number.isNaN(prep)) return { error: fmt(t.errNumber, { label: t.prepMinutes }), ...back };

  const lines: { ingredient_id: number; grams: number }[] = [];
  for (let i = 0; i < ingIds.length; i++) {
    if (!ingIds[i] && !grams[i]) continue; // empty row
    const ingId = Number(ingIds[i]);
    const g = optNum(grams[i] ?? "");
    if (!ingId || !db.prepare(`SELECT 1 FROM ingredients WHERE id = ?`).get(ingId)) return { error: fmt(t.errLineIngredient, { n: i + 1 }), ...back };
    if (!g || Number.isNaN(g) || g <= 0) return { error: fmt(t.errLineGrams, { n: i + 1 }), ...back };
    lines.push({ ingredient_id: ingId, grams: g });
  }
  if (lines.length === 0) return { error: t.errNoLines, ...back };

  const newId = saveDish(id, {
    cuisine_id: cuisineId,
    name_es: values.name_es,
    name_en: values.name_en,
    servings,
    prep_minutes: prep === null ? null : Math.round(prep),
    instructions_es: values.instructions_es,
    tags,
    lines,
  });
  refresh();
  redirect(`/cocina/plato/${newId}`);
}

export async function deleteDishAction(id: number): Promise<{ error?: string }> {
  const dish = getDish(id);
  deleteDish(id);
  refresh();
  redirect(dish ? `/cocina/${dish.cuisine_code}` : "/cocina");
}

const LogInput = z.object({ dish_id: z.coerce.number().int().positive(), portions: z.coerce.number().positive().max(20) });

/** Log N servings of a dish in the active profile's diary. */
export async function logDishAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const { lang, t } = await getDict();
  const parsed = LogInput.safeParse({ dish_id: str(fd, "dish_id"), portions: str(fd, "portions").replace(",", ".") });
  if (!parsed.success) return { error: t.errPortions };
  const dish = getDish(parsed.data.dish_id);
  if (!dish) return { error: t.errDishGone };
  // Missing ingredient values would make the numbers too low: refuse rather than log a wrong figure.
  if (dish.incomplete.length) return { error: fmt(t.errDishIncomplete, { list: dish.incomplete.join(", ") }) };

  const n = parsed.data.portions;
  const r1 = (x: number) => Math.round(x * 10) / 10;
  const name = (lang === "en" && dish.name_en) || dish.name_es;
  const profile = await getActiveProfile();
  insertMeal({
    profileId: profile.id,
    source: "manual",
    image: null,
    notes: null,
    model: null,
    items: [
      {
        name: n === 1 ? name : `${name} ×${n}`,
        grams: Math.round(dish.servingGrams * n),
        kcal: Math.round(dish.perServing.kcal * n),
        protein_g: r1(dish.perServing.protein_g * n),
        carbs_g: r1(dish.perServing.carbs_g * n),
        fat_g: r1(dish.perServing.fat_g * n),
        // Unknown fiber in an ingredient: store "unknown" rather than an understated figure.
        fiber_g: dish.fiberUnknown.length ? null : r1(dish.perServing.fiber_g * n),
        confidence: null,
        dish_id: dish.id,
      },
    ],
  });
  revalidatePath("/");
  revalidatePath("/history");
  return { ok: fmt(t.loggedDish, { name, profile: profile.name }) };
}
