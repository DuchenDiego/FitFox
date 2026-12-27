"use client";

import { useTransition } from "react";
import { switchProfileAction } from "@/app/perfil/actions";
import { useI18n } from "./I18nProvider";

export default function ProfileSwitcher({ profiles, activeId }: { profiles: { id: number; name: string }[]; activeId: number }) {
  const [pending, start] = useTransition();
  const { t } = useI18n();
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="text-stone-400">{t.activeProfile}</span>
      <select
        value={activeId}
        disabled={pending}
        onChange={(e) => start(() => switchProfileAction(Number(e.target.value)))}
        className="rounded-lg border border-stone-700 bg-stone-900 px-2 py-1.5 font-medium text-stone-100"
      >
        {profiles.map((p) => (
          <option key={p.id} value={p.id}>{p.name}</option>
        ))}
      </select>
    </label>
  );
}
