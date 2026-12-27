import Link from "next/link";
import { notFound } from "next/navigation";
import DishList from "@/components/DishList";
import SearchBox from "@/components/SearchBox";
import { displayName, getCuisineByCode, listDishes } from "@/lib/catalog";
import { getWarnContext } from "@/lib/context";
import { fmt } from "@/lib/i18n";
import { evaluateDish } from "@/lib/warnings";

export const dynamic = "force-dynamic";

export default async function CuisinePage({
  params,
  searchParams,
}: {
  params: Promise<{ cuisine: string }>;
  searchParams: Promise<{ q?: string; f?: string }>;
}) {
  const { cuisine: code } = await params;
  const { q = "", f = "" } = await searchParams;
  const cuisine = getCuisineByCode(code);
  if (!cuisine) notFound();
  const { lang, t, profile, rules, tags } = await getWarnContext();
  let dishes = listDishes({ cuisineId: cuisine.id, query: q });
  const warnings = new Map(dishes.map((d) => [d.id, evaluateDish(d, rules, tags, lang, t)]));
  const warnCount = dishes.filter((d) => warnings.get(d.id)!.some((w) => w.level !== "favor")).length;
  if (f === "ok") dishes = dishes.filter((d) => !warnings.get(d.id)!.some((w) => w.level !== "favor"));

  return (
    <div className="space-y-5">
      <header>
        <Link href="/cocina" className="text-sm text-stone-500">← {t.kitchenTitle}</Link>
        <h1 className="text-2xl font-bold">{displayName(cuisine, lang)}</h1>
        <p className="text-sm text-stone-500">{fmt(t.dishCount, { n: cuisine.dish_count })}</p>
      </header>
      <SearchBox action={`/cocina/${code}`} q={q} placeholder={t.searchDishes} label={t.search} />
      {rules.length > 0 && (
        <div className="flex gap-2 text-sm">
          <Link href={`/cocina/${code}${q ? `?q=${encodeURIComponent(q)}` : ""}`} className={`rounded-full px-3 py-1 ${f !== "ok" ? "bg-stone-700" : "bg-stone-900"}`}>
            {t.filterAll}
          </Link>
          <Link href={`/cocina/${code}?f=ok${q ? `&q=${encodeURIComponent(q)}` : ""}`} className={`rounded-full px-3 py-1 ${f === "ok" ? "bg-stone-700" : "bg-stone-900"}`}>
            {fmt(t.filterNoWarnings, { name: profile.name })}
          </Link>
          <span className="ml-auto self-center text-xs text-amber-300">{fmt(t.withWarnings, { n: warnCount })}</span>
        </div>
      )}
      <DishList dishes={dishes} warnings={warnings} lang={lang} t={t} />
    </div>
  );
}
