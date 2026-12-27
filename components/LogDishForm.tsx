"use client";

import { useActionState } from "react";
import { logDishAction, type FormState } from "@/app/cocina/actions";
import { useI18n } from "./I18nProvider";

export default function LogDishForm({ dishId, disabled }: { dishId: number; disabled?: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(logDishAction, {});
  const { t } = useI18n();
  return (
    <form action={action} className="space-y-2 rounded-2xl bg-stone-900 p-3">
      <input type="hidden" name="dish_id" value={dishId} />
      <div className="flex items-center gap-2">
        <label className="flex items-center gap-2 text-sm text-stone-400">
          {t.portions}
          <input
            name="portions"
            defaultValue="1"
            inputMode="decimal"
            className="w-20 rounded-lg border border-stone-700 bg-stone-800 px-2 py-2 text-right text-stone-100 outline-none focus:border-orange-500"
          />
        </label>
        <button disabled={pending || disabled} className="ml-auto rounded-xl bg-orange-500 px-4 py-2.5 font-semibold text-stone-950 disabled:opacity-40">
          {pending ? t.saving : t.logPortion}
        </button>
      </div>
      {state.error && <p role="alert" className="text-sm text-red-400">{state.error}</p>}
      {state.ok && <p role="status" className="text-sm text-emerald-400">{state.ok}</p>}
    </form>
  );
}
