"use client";

import { useActionState, useState } from "react";
import { saveLimitAction, type FormState } from "@/app/perfil/actions";
import { useI18n } from "./I18nProvider";

export type LimitFormInitial = Record<
  "profile_id" | "condition_id" | "kind" | "tag" | "level" | "amount" | "message_es" | "message_en" | "source_title" | "source_url" | "is_estimate",
  string
> & { id?: number };

const input = "w-full rounded-xl border border-stone-700 bg-stone-900 px-3 py-2.5 outline-none focus:border-orange-500";

export default function LimitForm({
  initial,
  profiles,
  conditions,
  tags,
}: {
  initial: LimitFormInitial;
  profiles: { id: number; name: string }[];
  conditions: { id: number; label: string }[];
  tags: { code: string; label: string }[];
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveLimitAction, {});
  const { t } = useI18n();
  const v = state.values ?? {};
  const sv = (k: Exclude<keyof LimitFormInitial, "id">) => (typeof v[k] === "string" ? (v[k] as string) : initial[k]);
  const [kind, setKind] = useState(initial.kind);
  const amountLabel = { tag: t.amountTag, fiber_min_daily: t.amountDaily, fiber_low_serving: t.amountLow, fiber_high_serving: t.amountHigh }[kind] ?? t.limitAmount;

  return (
    <form action={action} className="space-y-4">
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-1 block text-sm text-stone-400">{t.profileTitle}</span>
          <select name="profile_id" defaultValue={sv("profile_id")} className={input}>
            {profiles.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-sm text-stone-400">{t.condition}</span>
          <select name="condition_id" defaultValue={sv("condition_id")} className={input}>
            <option value="">{t.generalLimit}</option>
            {conditions.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </label>
      </div>
      <label className="block">
        <span className="mb-1 block text-sm text-stone-400">{t.limitKind}</span>
        <select name="kind" value={kind} onChange={(e) => setKind(e.target.value)} className={input}>
          <option value="tag">{t.kindTag}</option>
          <option value="fiber_min_daily">{t.kindFiberDaily}</option>
          <option value="fiber_low_serving">{t.kindFiberLow}</option>
          <option value="fiber_high_serving">{t.kindFiberHigh}</option>
        </select>
      </label>
      <div className="grid grid-cols-2 gap-3">
        {kind === "tag" && (
          <label className="block">
            <span className="mb-1 block text-sm text-stone-400">{t.foodGroup}</span>
            <select name="tag" defaultValue={sv("tag")} className={input}>
              {tags.map((tg) => <option key={tg.code} value={tg.code}>{tg.label}</option>)}
            </select>
          </label>
        )}
        <label className="block">
          <span className="mb-1 block text-sm text-stone-400">{t.level}</span>
          <select name="level" defaultValue={sv("level")} className={input}>
            <option value="avoid">{t.levelAvoid}</option>
            <option value="limit">{t.levelLimit}</option>
            <option value="favor">{t.levelFavor}</option>
          </select>
        </label>
        <label className={`block ${kind === "tag" ? "col-span-2" : ""}`}>
          <span className="mb-1 block text-sm text-stone-400">{amountLabel}</span>
          <input name="amount" defaultValue={sv("amount")} inputMode="decimal" className={input} />
        </label>
      </div>
      <label className="block">
        <span className="mb-1 block text-sm text-stone-400">{t.messageEs}</span>
        <textarea name="message_es" defaultValue={sv("message_es")} rows={3} className={input} />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm text-stone-400">{t.messageEn}</span>
        <textarea name="message_en" defaultValue={sv("message_en")} rows={3} className={input} />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm text-stone-400">{t.source}</span>
        <input name="source_title" defaultValue={sv("source_title")} className={input} />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm text-stone-400">{t.sourceUrl}</span>
        <input name="source_url" defaultValue={sv("source_url")} inputMode="url" placeholder="https://" className={input} />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="is_estimate" value="1" defaultChecked={sv("is_estimate") === "1"} />
        {t.isEstimateLabel}
      </label>
      {state.error && <p role="alert" className="text-sm text-red-400">{state.error}</p>}
      <button disabled={pending} className="w-full rounded-2xl bg-orange-500 py-4 text-lg font-semibold text-stone-950 disabled:opacity-50">
        {pending ? t.saving : t.save}
      </button>
    </form>
  );
}
