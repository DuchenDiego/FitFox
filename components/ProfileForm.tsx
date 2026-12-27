"use client";

import { useActionState } from "react";
import { saveProfileAction, type FormState } from "@/app/perfil/actions";
import { useI18n } from "./I18nProvider";

export type ProfileFormInitial = { id?: number; name: string; kcal_target: string; protein_target: string; fiber_target: string; notes: string; conditions: string[] };

const input = "w-full rounded-xl border border-stone-700 bg-stone-900 px-3 py-2.5 outline-none focus:border-orange-500";

export default function ProfileForm({ initial, conditions }: { initial: ProfileFormInitial; conditions: { id: number; label: string }[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveProfileAction, {});
  const { t } = useI18n();
  const v = state.values ?? {};
  const sv = (k: "name" | "kcal_target" | "protein_target" | "fiber_target" | "notes") => (typeof v[k] === "string" ? (v[k] as string) : initial[k]);
  const checked = Array.isArray(v.conditions) ? v.conditions : initial.conditions;
  return (
    <form action={action} className="space-y-4">
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <label className="block">
        <span className="mb-1 block text-sm text-stone-400">{t.name}</span>
        <input name="name" defaultValue={sv("name")} required maxLength={60} className={input} />
      </label>
      <div className="grid grid-cols-3 gap-3">
        <label className="block">
          <span className="mb-1 block text-sm text-stone-400">kcal</span>
          <input name="kcal_target" defaultValue={sv("kcal_target")} inputMode="numeric" required className={input} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-stone-400">{t.protein} (g)</span>
          <input name="protein_target" defaultValue={sv("protein_target")} inputMode="numeric" required className={input} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-stone-400">{t.fiber} (g)</span>
          <input name="fiber_target" defaultValue={sv("fiber_target")} inputMode="numeric" required className={input} />
        </label>
      </div>
      <p className="text-xs text-stone-500">{t.targetsHint}</p>
      <fieldset>
        <legend className="mb-1 text-sm text-stone-400">{t.conditions}</legend>
        <div className="flex flex-wrap gap-2">
          {conditions.map((c) => (
            <label key={c.id} className="flex items-center gap-1.5 rounded-full bg-stone-900 px-3 py-1 text-sm">
              <input type="checkbox" name="conditions" value={c.id} defaultChecked={checked.includes(String(c.id))} />
              {c.label}
            </label>
          ))}
        </div>
        <input name="new_condition" placeholder={t.newConditionPlaceholder} className={`${input} mt-2`} />
      </fieldset>
      <label className="block">
        <span className="mb-1 block text-sm text-stone-400">{t.notes}</span>
        <textarea name="notes" defaultValue={sv("notes")} rows={3} className={input} />
      </label>
      {state.error && <p role="alert" className="text-sm text-red-400">{state.error}</p>}
      <button disabled={pending} className="w-full rounded-2xl bg-orange-500 py-4 text-lg font-semibold text-stone-950 disabled:opacity-50">
        {pending ? t.saving : t.save}
      </button>
    </form>
  );
}
