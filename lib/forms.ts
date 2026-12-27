import "server-only";
import { displayName, listCuisines, listIngredients, listTags } from "./catalog";
import type { Lang } from "./i18n";

/** Option lists for the dish and ingredient forms. Duplicate names get their id appended. */
export function dishFormOptions(lang: Lang) {
  const ings = listIngredients();
  const count = new Map<string, number>();
  for (const i of ings) count.set(displayName(i, lang), (count.get(displayName(i, lang)) ?? 0) + 1);
  return {
    cuisines: listCuisines().map((c) => ({ id: c.id, label: displayName(c, lang) })),
    ingredients: ings.map((i) => {
      const n = displayName(i, lang);
      return { id: i.id, label: count.get(n)! > 1 ? `${n} #${i.id}` : n, kcal: i.kcal, fiber_g: i.fiber_g };
    }),
    tags: listTags().map((t) => ({ code: t.code, label: lang === "en" ? t.name_en : t.name_es })),
  };
}
