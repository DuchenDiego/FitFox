"use client";

import { useState, useTransition } from "react";
import { setModelChoiceAction } from "@/app/actions";
import type { ModelOption } from "@/lib/providers";
import { useI18n } from "./I18nProvider";

export default function ModelPicker({ options, activeId }: { options: ModelOption[]; activeId: string | null }) {
  const [value, setValue] = useState(activeId ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const { t } = useI18n();

  const groups = new Map<string, ModelOption[]>();
  for (const o of options) groups.set(o.providerLabel, [...(groups.get(o.providerLabel) ?? []), o]);

  const active = options.find((o) => o.id === value);
  const unavailable = [...groups.entries()]
    .map(([label, opts]) => ({ label, reason: opts.find((o) => !o.available)?.reason }))
    .filter((g) => g.reason && !groups.get(g.label)!.some((o) => o.available));

  function choose(id: string) {
    const prev = value;
    setValue(id);
    setError(null);
    start(async () => {
      const res = await setModelChoiceAction(id);
      if (!res.ok) {
        setValue(prev);
        setError(res.error ?? t.switchFailed);
      }
    });
  }

  return (
    <div className="space-y-1.5">
      <label className="flex items-center gap-2 text-sm">
        <span className="shrink-0 text-stone-400">{t.visionModel}</span>
        <select
          value={value}
          disabled={pending}
          onChange={(e) => choose(e.target.value)}
          className="min-w-0 flex-1 rounded-xl border border-stone-700 bg-stone-900 px-3 py-2.5 text-stone-100 outline-none focus:border-orange-500 disabled:opacity-60"
        >
          {!active && <option value="">{t.noneConfigured}</option>}
          {[...groups.entries()].map(([label, opts]) => (
            <optgroup key={label} label={label}>
              {opts.map((o) =>
                o.model ? (
                  <option key={o.id} value={o.id} disabled={!o.available}>
                    {/* Provider in the label so the closed select still says where the photo goes. */}
                    {o.providerLabel} · {o.model}
                    {o.available ? "" : t.notSetUpSuffix}
                  </option>
                ) : (
                  <option key={o.id} value={o.id} disabled>
                    {t.notSetUp}
                  </option>
                ),
              )}
            </optgroup>
          ))}
        </select>
      </label>
      {active?.note && <p className="text-xs text-stone-500">{active.note}</p>}
      {error && <p className="text-xs text-red-400">{error}</p>}
      {unavailable.length > 0 && (
        <details className="text-xs text-stone-500">
          <summary className="cursor-pointer select-none">{t.whyGreyed}</summary>
          <ul className="mt-1 space-y-0.5 pl-4">
            {unavailable.map((u) => (
              <li key={u.label} className="list-disc">
                <span className="text-stone-400">{u.label}:</span> {u.reason}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
