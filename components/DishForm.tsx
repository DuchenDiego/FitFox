"use client";

import { useActionState, useMemo, useState } from "react";
import { saveDishAction, type FormState } from "@/app/cocina/actions";
import { useI18n } from "./I18nProvider";

type Opt = { id: number; label: string; kcal: number | null; fiber_g: number | null };
type Line = { key: number; text: string; grams: string };

export type DishFormInitial = {
  id?: number;
  cuisine_id: number;
  name_es: string;
  name_en: string;
  servings: string;
  prep_minutes: string;
  instructions_es: string;
  tags: string[];
  lines: { ingredient_id: number; grams: string }[];
};

const input = "w-full rounded-xl border border-stone-700 bg-stone-900 px-3 py-2.5 outline-none focus:border-orange-500";

export default function DishForm({
  initial,
  cuisines,
  ingredients,
  tags,
}: {
  initial: DishFormInitial;
  cuisines: { id: number; label: string }[];
  ingredients: Opt[];
  tags: { code: string; label: string }[];
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveDishAction, {});
  const { t } = useI18n();
  // React resets uncontrolled fields after an action; re-seed them from what was submitted.
  const v = state.values ?? {};
  const sv = (k: keyof DishFormInitial) => (typeof v[k] === "string" ? (v[k] as string) : String(initial[k] ?? ""));
  const checkedTags = Array.isArray(v.tags) ? v.tags : initial.tags;
  const byLabel = useMemo(() => new Map(ingredients.map((o) => [o.label, o])), [ingredients]);
  const byId = useMemo(() => new Map(ingredients.map((o) => [o.id, o])), [ingredients]);
  const [lines, setLines] = useState<Line[]>(() =>
    (initial.lines.length ? initial.lines : [{ ingredient_id: 0, grams: "" }]).map((l, i) => ({
      key: i,
      text: byId.get(l.ingredient_id)?.label ?? "",
      grams: l.grams,
    })),
  );
  const [servings, setServings] = useState(initial.servings);
  const set = (key: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  // Live preview, same formula as the server (values per 100 g × grams / servings).
  const preview = useMemo(() => {
    let kcal = 0, fiber = 0, missing = false;
    for (const l of lines) {
      const o = byLabel.get(l.text);
      const g = Number(l.grams.replace(",", "."));
      if (!o || !(g > 0)) continue;
      if (o.kcal === null) missing = true;
      kcal += ((o.kcal ?? 0) * g) / 100;
      fiber += ((o.fiber_g ?? 0) * g) / 100;
    }
    const s = Number(servings.replace(",", "."));
    return s > 0 ? { kcal: kcal / s, fiber: fiber / s, missing } : null;
  }, [lines, servings, byLabel]);

  return (
    <form action={action} className="space-y-4">
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <label className="block">
        <span className="mb-1 block text-sm text-stone-400">{t.nameEs}</span>
        <input name="name_es" defaultValue={sv("name_es")} required className={input} />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm text-stone-400">{t.nameEn}</span>
        <input name="name_en" defaultValue={sv("name_en")} className={input} />
      </label>
      <div className="grid grid-cols-3 gap-3">
        <label className="col-span-3 block">
          <span className="mb-1 block text-sm text-stone-400">{t.cuisine}</span>
          <select name="cuisine_id" defaultValue={sv("cuisine_id")} className={input}>
            {cuisines.map((c) => (
              <option key={c.id} value={c.id}>{c.label}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-stone-400">{t.servings}</span>
          <input name="servings" value={servings} onChange={(e) => setServings(e.target.value)} inputMode="decimal" required className={input} />
        </label>
        <label className="col-span-2 block">
          <span className="mb-1 block text-sm text-stone-400">{t.prepMinutes}</span>
          <input name="prep_minutes" defaultValue={sv("prep_minutes")} inputMode="numeric" className={input} />
        </label>
      </div>

      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm text-stone-400">{t.ingredientsWholeRecipe}</legend>
        <datalist id="ingredient-options">
          {ingredients.map((o) => (
            <option key={o.id} value={o.label} />
          ))}
        </datalist>
        {lines.map((l, i) => {
          const o = byLabel.get(l.text);
          const unknown = l.text !== "" && !o;
          return (
            <div key={l.key} className="flex items-center gap-2">
              <input type="hidden" name="line_ingredient" value={o?.id ?? ""} />
              <input
                list="ingredient-options"
                value={l.text}
                onChange={(e) => set(l.key, { text: e.target.value })}
                placeholder={t.ingredientPlaceholder}
                aria-label={`${t.ingredient} ${i + 1}`}
                className={`${input} ${unknown ? "border-red-500" : ""}`}
              />
              <input
                name="line_grams"
                value={l.grams}
                onChange={(e) => set(l.key, { grams: e.target.value })}
                inputMode="decimal"
                placeholder="g"
                aria-label={`${t.grams} ${i + 1}`}
                className={`${input} w-24 text-right`}
              />
              <button type="button" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} className="px-2 text-stone-500" aria-label={t.remove}>
                ✕
              </button>
            </div>
          );
        })}
        <button
          type="button"
          onClick={() => setLines((ls) => [...ls, { key: Math.max(0, ...ls.map((x) => x.key)) + 1, text: "", grams: "" }])}
          className="rounded-xl border border-stone-700 px-3 py-2 text-sm"
        >
          + {t.addIngredient}
        </button>
        <p className="text-xs text-stone-500">{t.ingredientMissingHint}</p>
      </fieldset>

      {preview && (
        <p className="rounded-xl bg-stone-900 p-3 text-sm tabular-nums">
          {t.perServing}: <span className="font-semibold">{preview.missing ? "≥ " : ""}{Math.round(preview.kcal)} kcal</span> · {t.fiber} {preview.fiber.toFixed(1)} g
        </p>
      )}

      <fieldset>
        <legend className="mb-1 text-sm text-stone-400">{t.dishTags}</legend>
        <div className="flex flex-wrap gap-2">
          {tags.map((tg) => (
            <label key={tg.code} className="flex items-center gap-1.5 rounded-full bg-stone-900 px-3 py-1 text-sm">
              <input type="checkbox" name="tags" value={tg.code} defaultChecked={checkedTags.includes(tg.code)} />
              {tg.label}
            </label>
          ))}
        </div>
        <p className="mt-1 text-xs text-stone-500">{t.dishTagsHint}</p>
      </fieldset>

      <label className="block">
        <span className="mb-1 block text-sm text-stone-400">{t.preparation}</span>
        <textarea name="instructions_es" defaultValue={sv("instructions_es")} rows={5} className={input} />
      </label>

      {state.error && <p role="alert" className="text-sm text-red-400">{state.error}</p>}
      <button disabled={pending} className="w-full rounded-2xl bg-orange-500 py-4 text-lg font-semibold text-stone-950 disabled:opacity-50">
        {pending ? t.saving : t.save}
      </button>
    </form>
  );
}
