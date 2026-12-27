"use client";

import { useActionState } from "react";
import { addManualEntry, type FormState } from "@/app/actions";
import Field from "./Field";
import { useI18n } from "./I18nProvider";

export default function ManualForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(addManualEntry, {});
  const v = state.values ?? {};
  const { t } = useI18n();
  return (
    <form action={action} className="space-y-4">
      <Field label={t.name} name="name" numeric={false} required defaultValue={v.name} autoFocus />
      <div className="grid grid-cols-2 gap-3">
        <Field label={t.amount} name="grams" suffix="g" required defaultValue={v.grams} />
        <Field label={t.energy} name="kcal" suffix="kcal" required defaultValue={v.kcal} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t.protein} name="protein_g" suffix="g" defaultValue={v.protein_g} />
        <Field label={t.carbs} name="carbs_g" suffix="g" defaultValue={v.carbs_g} />
        <Field label={t.fat} name="fat_g" suffix="g" defaultValue={v.fat_g} />
        <Field label={t.fiber} name="fiber_g" suffix="g" defaultValue={v.fiber_g} />
      </div>
      <p className="text-xs text-stone-500">{t.manualHint}</p>
      {state.error && <p className="text-sm text-red-400">{state.error}</p>}
      <button
        disabled={pending}
        className="w-full rounded-2xl bg-orange-500 py-4 text-lg font-semibold text-stone-950 disabled:opacity-50"
      >
        {pending ? t.saving : t.logIt}
      </button>
    </form>
  );
}
