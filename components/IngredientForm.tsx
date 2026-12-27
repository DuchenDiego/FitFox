"use client";

import { useActionState } from "react";
import { saveIngredientAction, type FormState } from "@/app/cocina/actions";
import { useI18n } from "./I18nProvider";

export type IngredientFormInitial = Record<"name_es" | "name_en" | "kcal" | "protein_g" | "carbs_g" | "fat_g" | "fiber_g" | "sodium_mg" | "source" | "source_ref", string> & {
  id?: number;
  tags: string[];
};

const input = "w-full rounded-xl border border-stone-700 bg-stone-900 px-3 py-2.5 outline-none focus:border-orange-500";

export default function IngredientForm({ initial, tags }: { initial: IngredientFormInitial; tags: { code: string; label: string }[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveIngredientAction, {});
  const { t } = useI18n();
  const v = state.values ?? {};
  const sv = (k: Exclude<keyof IngredientFormInitial, "id" | "tags">) => (typeof v[k] === "string" ? (v[k] as string) : initial[k]);
  const checked = Array.isArray(v.tags) ? v.tags : initial.tags;
  const num = (k: "kcal" | "protein_g" | "carbs_g" | "fat_g" | "fiber_g" | "sodium_mg", label: string, unit: string) => (
    <label className="block">
      <span className="mb-1 block text-sm text-stone-400">{label} ({unit})</span>
      <input name={k} defaultValue={sv(k)} inputMode="decimal" className={input} />
    </label>
  );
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
      <p className="text-sm text-stone-400">{t.per100gHint}</p>
      <div className="grid grid-cols-2 gap-3">
        {num("kcal", t.energy, "kcal")}
        {num("protein_g", t.protein, "g")}
        {num("carbs_g", t.carbs, "g")}
        {num("fat_g", t.fat, "g")}
        {num("fiber_g", t.fiber, "g")}
        {num("sodium_mg", t.sodium, "mg")}
      </div>
      <label className="block">
        <span className="mb-1 block text-sm text-stone-400">{t.source}</span>
        <input name="source" defaultValue={sv("source")} placeholder={t.sourcePlaceholder} className={input} />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm text-stone-400">{t.sourceRef}</span>
        <input name="source_ref" defaultValue={sv("source_ref")} className={input} />
      </label>
      <fieldset>
        <legend className="mb-1 text-sm text-stone-400">{t.ingredientTags}</legend>
        <div className="flex flex-wrap gap-2">
          {tags.map((tg) => (
            <label key={tg.code} className="flex items-center gap-1.5 rounded-full bg-stone-900 px-3 py-1 text-sm">
              <input type="checkbox" name="tags" value={tg.code} defaultChecked={checked.includes(tg.code)} />
              {tg.label}
            </label>
          ))}
        </div>
        <p className="mt-1 text-xs text-stone-500">{t.ingredientTagsHint}</p>
      </fieldset>
      {state.error && <p role="alert" className="text-sm text-red-400">{state.error}</p>}
      <button disabled={pending} className="w-full rounded-2xl bg-orange-500 py-4 text-lg font-semibold text-stone-950 disabled:opacity-50">
        {pending ? t.saving : t.save}
      </button>
    </form>
  );
}
