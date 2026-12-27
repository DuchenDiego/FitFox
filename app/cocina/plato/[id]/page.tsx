import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteDishAction } from "@/app/cocina/actions";
import ConfirmButton from "@/components/ConfirmButton";
import LogDishForm from "@/components/LogDishForm";
import { WarningChips, WarningList } from "@/components/WarningBadges";
import { displayName, getDish, listCuisines } from "@/lib/catalog";
import { getWarnContext } from "@/lib/context";
import { fmt } from "@/lib/i18n";
import { evaluateDish, evaluateIngredient } from "@/lib/warnings";

export const dynamic = "force-dynamic";

const r1 = (n: number) => (Math.round(n * 10) / 10).toString();

export default async function DishPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const dish = /^\d+$/.test(id) ? getDish(Number(id)) : null;
  if (!dish) notFound();
  const { lang, t, profile, rules, tags } = await getWarnContext();
  const cuisine = listCuisines().find((c) => c.id === dish.cuisine_id)!;
  const warnings = evaluateDish(dish, rules, tags, lang, t);
  const tagLabel = (c: string) => {
    const x = tags.find((y) => y.code === c);
    return x ? (lang === "en" ? x.name_en : x.name_es) : c;
  };
  const ps = dish.perServing;

  return (
    <div className="space-y-5">
      <header>
        <Link href={`/cocina/${cuisine.code}`} className="text-sm text-stone-500">← {displayName(cuisine, lang)}</Link>
        <h1 className="text-2xl font-bold">{displayName(dish, lang)}</h1>
        <p className="text-sm text-stone-500">
          {fmt(t.dishMeta, { s: r1(dish.servings), g: Math.round(dish.servingGrams) })}
          {dish.prep_minutes ? ` · ${fmt(t.minutes, { n: dish.prep_minutes })}` : ""}
        </p>
        {dish.dish_tags.length > 0 && (
          <p className="mt-1 flex flex-wrap gap-1">
            {dish.dish_tags.map((c) => (
              <span key={c} className="rounded-full bg-stone-800 px-2 py-0.5 text-xs text-stone-300">{tagLabel(c)}</span>
            ))}
          </p>
        )}
      </header>

      <section className="rounded-2xl bg-stone-900 p-4">
        <p className="text-sm text-stone-400">{t.perServing}</p>
        <p className="text-3xl font-bold tabular-nums">
          {dish.incomplete.length ? "≥ " : ""}
          {Math.round(ps.kcal)} <span className="text-base font-normal text-stone-400">kcal</span>
        </p>
        <dl className="mt-3 grid grid-cols-4 gap-2 text-center">
          {[
            [t.protein, ps.protein_g],
            [t.carbs, ps.carbs_g],
            [t.fat, ps.fat_g],
            [t.fiber, ps.fiber_g],
          ].map(([k, v]) => (
            <div key={k as string} className="rounded-xl bg-stone-800/60 py-2">
              <dt className="text-[11px] text-stone-400">{k}</dt>
              <dd className="font-semibold tabular-nums">
                {k === t.fiber && dish.fiberUnknown.length ? "≥ " : ""}
                {r1(v as number)} g
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-xs text-stone-500">
          {fmt(t.wholeRecipe, { kcal: Math.round(dish.total.kcal), p: Math.round(dish.total.protein_g), c: Math.round(dish.total.carbs_g), f: Math.round(dish.total.fat_g) })}
        </p>
        {dish.fiberUnknown.length > 0 && (
          <p className="mt-2 text-xs text-stone-400">{fmt(t.fiberUnknownNote, { list: dish.fiberUnknown.join(", ") })}</p>
        )}
        {dish.incomplete.length > 0 && (
          <p className="mt-2 rounded-lg border border-amber-700/50 bg-amber-950/40 p-2 text-xs text-amber-200">
            {fmt(t.incompleteLong, { list: dish.incomplete.join(", ") })}
          </p>
        )}
      </section>

      <LogDishForm dishId={dish.id} disabled={dish.incomplete.length > 0} />

      {rules.length > 0 && warnings.length === 0 && (
        <p className="rounded-xl border border-emerald-800/60 bg-emerald-950/30 p-3 text-sm text-emerald-200">{fmt(t.noWarningsFor, { name: profile.name })}</p>
      )}
      <WarningList warnings={warnings} title={fmt(t.warningsFor, { name: profile.name })} estimateLabel={t.estimateTag} sourceLabel={t.source} />

      <section className="space-y-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">{fmt(t.ingredientsWhole, { n: dish.lines.length })}</h2>
        <ul className="divide-y divide-stone-800 overflow-hidden rounded-2xl bg-stone-900">
          {dish.lines.map((l, i) => {
            const iw = evaluateIngredient(l.ingredient, rules, tags, lang, t);
            return (
              <li key={i} className="p-3">
                <div className="flex items-baseline justify-between gap-2">
                  <Link href={`/cocina/ingredientes/${l.ingredient.id}`} className="underline decoration-stone-700 underline-offset-2">
                    {displayName(l.ingredient, lang)}
                  </Link>
                  <span className="shrink-0 text-sm tabular-nums text-stone-300">{r1(l.grams)} g</span>
                </div>
                <p className="text-xs tabular-nums text-stone-500">
                  {l.ingredient.kcal === null ? (
                    <span className="text-amber-400">{t.pendingValues}</span>
                  ) : (
                    <>
                      {Math.round((l.ingredient.kcal * l.grams) / 100)} kcal · {t.abbrFiber}{" "}
                      {l.ingredient.fiber_g === null ? "—" : `${r1((l.ingredient.fiber_g * l.grams) / 100)} g`}
                    </>
                  )}
                </p>
                {iw.length > 0 && <div className="mt-1"><WarningChips warnings={iw} /></div>}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">{t.preparation}</h2>
        <p className="whitespace-pre-line rounded-2xl bg-stone-900 p-4 leading-relaxed text-stone-200">{dish.instructions_es || "—"}</p>
        {lang === "en" && dish.instructions_es && <p className="text-xs text-stone-500">{t.instructionsSpanishOnly}</p>}
      </section>

      <p className="text-xs text-stone-500">{t.dishMacrosNote}</p>

      <div className="flex items-start gap-3">
        <Link href={`/cocina/plato/${dish.id}/editar`} className="rounded-xl border border-stone-700 px-4 py-2 text-sm font-medium">{t.edit}</Link>
        <ConfirmButton action={deleteDishAction.bind(null, dish.id)} label={t.delete} confirm={fmt(t.deleteConfirm, { name: displayName(dish, lang) })} />
      </div>
    </div>
  );
}
