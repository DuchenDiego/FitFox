"use server";

import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, UPLOAD_DIR } from "@/lib/db";
import { estimateFromImage, EstimateError } from "@/lib/estimate";
import { fmt, isLang, type Dict } from "@/lib/i18n";
import { getDict, setLang } from "@/lib/lang";
import { listModelOptions, pickActive, resolveModel } from "@/lib/providers";
import { getActiveProfile } from "@/lib/profile";
import { deleteEntry, getModelChoice, insertMeal, removeUpload, setModelChoice } from "@/lib/queries";
import { SaveMealInput, type Estimate } from "@/lib/types";

const MAX_UPLOAD = 8 * 1024 * 1024;

export type AnalyzeResult =
  | { ok: true; image: string; estimate: Estimate; model: string; modelLabel: string }
  | { ok: false; error: string };

/** Store the photo, ask the model, return the validated estimate. Nothing is logged yet. */
export async function analyzePhoto(formData: FormData): Promise<AnalyzeResult> {
  const { lang, t } = await getDict();
  const file = formData.get("photo");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: t.errNoPhoto };
  if (file.size > MAX_UPLOAD) return { ok: false, error: t.errTooLarge };

  const buf = Buffer.from(await file.arrayBuffer());
  // JPEG magic bytes. The client always re-encodes to JPEG before upload.
  if (buf[0] !== 0xff || buf[1] !== 0xd8) return { ok: false, error: t.errNotJpeg };

  const active = pickActive(await listModelOptions(t), getModelChoice());
  if (!active) return { ok: false, error: t.noModel };
  let target;
  try {
    target = await resolveModel(active.id, t);
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }

  const image = `${randomUUID()}.jpg`;
  await fs.writeFile(path.join(UPLOAD_DIR, image), buf);

  try {
    const estimate = await estimateFromImage(buf, target, lang, t);
    if (estimate.items.length === 0) {
      removeUpload(image);
      const said = estimate.notes ? fmt(t.errNoFoodSaid, { notes: estimate.notes }) : "";
      return { ok: false, error: fmt(t.errNoFood, { label: target.label }) + said };
    }
    return { ok: true, image, estimate, model: target.id, modelLabel: target.label };
  } catch (e) {
    removeUpload(image);
    const msg = e instanceof EstimateError ? e.message : t.errUnexpected;
    if (!(e instanceof EstimateError)) console.error(e);
    return { ok: false, error: msg };
  }
}

/** User backed out of the confirmation screen: drop the unsaved photo. */
export async function discardPhoto(image: string) {
  // Only remove photos that no saved meal points at.
  const used = db.prepare(`SELECT 1 FROM meals WHERE image = ?`).get(image);
  if (!used) removeUpload(image);
}

export async function saveMeal(input: SaveMealInput): Promise<{ ok: true } | { ok: false; error: string }> {
  const { t } = await getDict();
  const parsed = SaveMealInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: t.errInvalidMeal };
  const { image, notes, items, model } = parsed.data;
  try {
    await fs.access(path.join(UPLOAD_DIR, image));
  } catch {
    return { ok: false, error: t.errPhotoMissing };
  }
  const profile = await getActiveProfile();
  insertMeal({ profileId: profile.id, source: "photo", image, notes: notes || null, model, items });
  revalidatePath("/");
  revalidatePath("/history");
  return { ok: true };
}

export async function setModelChoiceAction(id: string): Promise<{ ok: boolean; error?: string }> {
  const { t } = await getDict();
  const opt = (await listModelOptions(t)).find((o) => o.id === id && o.model);
  if (!opt) return { ok: false, error: t.errUnknownModel };
  if (!opt.available) return { ok: false, error: opt.reason ?? t.errModelNotConfigured };
  setModelChoice(id);
  revalidatePath("/");
  return { ok: true };
}

export async function setLangAction(lang: string) {
  if (!isLang(lang)) return;
  setLang(lang);
  // Every page renders text, so refresh the whole tree.
  revalidatePath("/", "layout");
}

export async function deleteEntryAction(id: number) {
  const profile = await getActiveProfile();
  deleteEntry(profile.id, id);
  revalidatePath("/");
  revalidatePath("/history");
}

function manualEntrySchema(t: Dict) {
  const num = (label: string) =>
    z.coerce
      .number({ error: fmt(t.errNumber, { label }) })
      .finite()
      .nonnegative(fmt(t.errNegative, { label }));
  return z.object({
    name: z.string().trim().min(1, t.errNameRequired).max(200),
    grams: num(t.grams).positive(t.errGramsPositive),
    kcal: num("kcal"),
    protein_g: num(t.protein),
    carbs_g: num(t.carbs),
    fat_g: num(t.fat),
    fiber_g: num(t.fiber).nullable(),
  });
}

export type FormState = { error?: string; values?: Record<string, string> };

export async function addManualEntry(_prev: FormState, formData: FormData): Promise<FormState> {
  const { t } = await getDict();
  const raw = Object.fromEntries(
    ["name", "grams", "kcal", "protein_g", "carbs_g", "fat_g", "fiber_g"].map((k) => [k, String(formData.get(k) ?? "")]),
  );
  // Empty macro fields mean 0; empty name/grams/kcal are errors.
  const withDefaults = {
    ...raw,
    protein_g: raw.protein_g || "0",
    carbs_g: raw.carbs_g || "0",
    fat_g: raw.fat_g || "0",
    // Unlike the other macros, empty fiber means "unknown", not 0.
    fiber_g: raw.fiber_g === "" ? null : raw.fiber_g,
    kcal: raw.kcal === "" ? "x" : raw.kcal,
    grams: raw.grams === "" ? "x" : raw.grams,
  };
  const parsed = manualEntrySchema(t).safeParse(withDefaults);
  if (!parsed.success) return { error: parsed.error.issues[0].message, values: raw };

  const profile = await getActiveProfile();
  insertMeal({ profileId: profile.id, source: "manual", image: null, notes: null, model: null, items: [{ ...parsed.data, confidence: null }] });
  revalidatePath("/");
  revalidatePath("/history");
  redirect("/");
}
