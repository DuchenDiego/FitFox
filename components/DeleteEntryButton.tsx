"use client";

import { useTransition } from "react";
import { deleteEntryAction } from "@/app/actions";
import { fmt } from "@/lib/i18n";
import { useI18n } from "./I18nProvider";

export default function DeleteEntryButton({ id, name }: { id: number; name: string }) {
  const [pending, start] = useTransition();
  const { t } = useI18n();
  return (
    <button
      type="button"
      aria-label={fmt(t.deleteAria, { name })}
      disabled={pending}
      onClick={() => {
        if (confirm(fmt(t.deleteConfirm, { name }))) start(() => deleteEntryAction(id));
      }}
      className="shrink-0 rounded-lg px-3 py-2 text-sm text-stone-500 hover:bg-stone-800 hover:text-red-400 disabled:opacity-40"
    >
      {pending ? "…" : t.delete}
    </button>
  );
}
