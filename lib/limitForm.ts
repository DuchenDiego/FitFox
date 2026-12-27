import "server-only";
import { displayName, listTags } from "./catalog";
import type { Lang } from "./i18n";
import { listConditions, listProfiles } from "./profile";

export function limitFormOptions(lang: Lang) {
  return {
    profiles: listProfiles().map((p) => ({ id: p.id, name: p.name })),
    conditions: listConditions().map((c) => ({ id: c.id, label: displayName(c, lang) })),
    tags: listTags().map((t) => ({ code: t.code, label: lang === "en" ? t.name_en : t.name_es })),
  };
}
