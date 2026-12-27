import Link from "next/link";
import SearchBox from "@/components/SearchBox";
import { WarningChips } from "@/components/WarningBadges";
import { displayName, listIngredients } from "@/lib/catalog";
import { getWarnContext } from "@/lib/context";
import { fmt } from "@/lib/i18n";
import { evaluateIngredient } from "@/lib/warnings";

export const dynamic = "force-dynamic";

export default async function IngredientsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const { lang, t, rules, tags } = await getWarnContext();
  const items = listIngredients(q);
  return (
    <div className="space-y-5">
      <header className="flex items-end justify-between gap-3">
        <div>
          <Link href="/cocina" className="text-sm text-stone-500">← {t.kitchenTitle}</Link>
          <h1 className="text-2xl font-bold">{t.ingredientsTitle}</h1>
          <p className="text-sm text-stone-500">{fmt(t.ingredientsSub, { n: items.length })}</p>
        </div>
        <Link href="/cocina/ingredientes/nuevo" className="shrink-0 rounded-xl bg-orange-500 px-3 py-2 text-sm font-semibold text-stone-950">
          {t.newIngredient}
        </Link>
      </header>
      <SearchBox action="/cocina/ingredientes" q={q} placeholder={t.searchIngredients} label={t.search} />
      <ul className="divide-y divide-stone-800 overflow-hidden rounded-2xl bg-stone-900">
        {items.map((i) => (
          <li key={i.id}>
            <Link href={`/cocina/ingredientes/${i.id}`} className="block space-y-1 p-3 active:bg-stone-800">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-medium">{displayName(i, lang)}</span>
                <span className="shrink-0 text-sm tabular-nums">
                  {i.kcal === null ? <span className="text-amber-400">{t.pendingShort}</span> : <>{Math.round(i.kcal)} <span className="text-stone-500">kcal/100 g</span></>}
                </span>
              </div>
              <WarningChips warnings={evaluateIngredient(i, rules, tags, lang, t)} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
