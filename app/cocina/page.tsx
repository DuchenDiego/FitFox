import Link from "next/link";
import DishList from "@/components/DishList";
import SearchBox from "@/components/SearchBox";
import { displayName, listCuisines, listDishes, listIngredients } from "@/lib/catalog";
import { getWarnContext } from "@/lib/context";
import { fmt } from "@/lib/i18n";
import { evaluateDish } from "@/lib/warnings";

export const dynamic = "force-dynamic";

export default async function CocinaPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const { lang, t, profile, rules, tags } = await getWarnContext();
  const cuisines = listCuisines();
  const results = q ? listDishes({ query: q }) : [];
  const warnings = new Map(results.map((d) => [d.id, evaluateDish(d, rules, tags, lang, t)]));
  const ingCount = listIngredients().length;

  return (
    <div className="space-y-6">
      <header className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{t.kitchenTitle}</h1>
          <p className="text-sm text-stone-500">{fmt(t.kitchenSub, { name: profile.name })}</p>
        </div>
        <Link href="/cocina/plato/nuevo" className="shrink-0 rounded-xl bg-orange-500 px-3 py-2 text-sm font-semibold text-stone-950">
          {t.newDish}
        </Link>
      </header>

      <SearchBox action="/cocina" q={q} placeholder={t.searchDishes} label={t.search} />

      {q ? (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">{fmt(t.resultsFor, { n: results.length, q })}</h2>
          <DishList dishes={results} warnings={warnings} lang={lang} t={t} />
        </section>
      ) : (
        <section className="grid gap-3">
          {cuisines.map((c) => (
            <Link key={c.id} href={`/cocina/${c.code}`} className="rounded-2xl bg-stone-900 p-4 active:bg-stone-800">
              <p className="text-lg font-semibold">{displayName(c, lang)}</p>
              <p className="text-sm text-stone-400">{lang === "en" ? c.description_en : c.description_es}</p>
              <p className="mt-2 text-sm text-orange-400">{fmt(t.dishCount, { n: c.dish_count })} →</p>
            </Link>
          ))}
          <Link href="/cocina/ingredientes" className="rounded-2xl border border-stone-800 p-4 active:bg-stone-900">
            <p className="font-semibold">{t.ingredientsTitle}</p>
            <p className="text-sm text-stone-400">{fmt(t.ingredientsSub, { n: ingCount })}</p>
          </Link>
        </section>
      )}

      <p className="text-xs text-stone-500">{t.catalogSourcesNote}</p>
    </div>
  );
}
