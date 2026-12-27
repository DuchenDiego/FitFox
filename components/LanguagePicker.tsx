"use client";

import { useTransition } from "react";
import { setLangAction } from "@/app/actions";
import { LANGS, LANG_NAMES } from "@/lib/i18n";
import { useI18n } from "./I18nProvider";

export default function LanguagePicker() {
  const { lang, t } = useI18n();
  const [pending, start] = useTransition();
  return (
    <section className="space-y-2">
      <h2 className="text-sm text-stone-400">{t.language}</h2>
      <div role="radiogroup" aria-label={t.language} className="grid grid-cols-2 gap-2">
        {LANGS.map((l) => (
          <button
            key={l}
            type="button"
            role="radio"
            aria-checked={l === lang}
            lang={l}
            disabled={pending}
            onClick={() => l !== lang && start(() => setLangAction(l))}
            className={`rounded-xl border px-4 py-3 text-lg font-medium disabled:opacity-60 ${
              l === lang ? "border-orange-500 bg-orange-500/10 text-orange-300" : "border-stone-700 bg-stone-900 text-stone-300"
            }`}
          >
            {LANG_NAMES[l]}
          </button>
        ))}
      </div>
      <p className="text-xs text-stone-500">{t.languageHint}</p>
    </section>
  );
}
