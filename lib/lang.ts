import "server-only";
import { headers } from "next/headers";
import { db } from "./db";
import { DICTS, isLang, langFromAcceptLanguage, type Dict, type Lang } from "./i18n";

/** The saved language, or the browser's preference if none is saved yet. */
export async function getLang(): Promise<Lang> {
  const row = db.prepare(`SELECT value FROM settings WHERE key = 'lang'`).get() as { value: string } | undefined;
  if (isLang(row?.value)) return row.value;
  return langFromAcceptLanguage((await headers()).get("accept-language"));
}

export async function getDict(): Promise<{ lang: Lang; t: Dict }> {
  const lang = await getLang();
  return { lang, t: DICTS[lang] };
}

export function setLang(lang: Lang) {
  db.prepare(`INSERT INTO settings (key, value) VALUES ('lang', ?)
              ON CONFLICT(key) DO UPDATE SET value = excluded.value`).run(lang);
}
