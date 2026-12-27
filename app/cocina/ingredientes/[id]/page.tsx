import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteIngredientAction } from "@/app/cocina/actions";
import ConfirmButton from "@/components/ConfirmButton";
import { WarningList } from "@/components/WarningBadges";
import { displayName, getIngredient, listDishes } from "@/lib/catalog";
import { getWarnContext } from "@/lib/context";
import { fmt } from "@/lib/i18n";
import { evaluateIngredient } from "@/lib/warnings";

export const dynamic = "force-dynamic";

const show = (v: number | null, unit: string) => (v === null ? "—" : `${Math.round(v * 10) / 10} ${unit}`);

export default async function IngredientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ing = /^\d+$/.test(id) ? getIngredient(Number(id)) : null;
  if (!ing) notFound();
  const { lang, t, profile, rules, tags } = await getWarnContext();
  const warnings = evaluateIngredient(ing, rules, tags, lang, t);
  const dishes = listDishes({ ingredientId: ing.id });
  const tagLabel = (c: string) => {
    const x = tags.find((y) => y.code === c);
    return x ? (lang === "en" ? x.name_en : x.name_es) : c;
  };

  return (
    <div className="space-y-5">
      <header>
        <Link href="/cocina/ingredientes" className="text-sm text-stone-500">← {t.ingredientsTitle}</Link>
        <h1 className="text-2xl font-bold">{displayName(ing, lang)}</h1>
        {lang === "es" && ing.name_en && <p className="text-sm text-stone-500">{ing.name_en}</p>}
        {ing.tags.length > 0 && (
          <p className="mt-1 flex flex-wrap gap-1">
            {ing.tags.map((c) => (
              <span key={c} className="rounded-full bg-stone-800 px-2 py-0.5 text-xs text-stone-300">{tagLabel(c)}</span>
            ))}
          </p>
        )}
      </header>

      <section className="rounded-2xl bg-stone-900 p-4">
        <p className="mb-2 text-sm text-stone-400">{t.per100g}</p>
        {ing.kcal === null && <p className="mb-2 rounded-lg border border-amber-700/50 bg-amber-950/40 p-2 text-sm text-amber-200">{t.pendingValuesLong}</p>}
        <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm tabular-nums">
          {[
            [t.energy, show(ing.kcal, "kcal")],
            [t.protein, show(ing.protein_g, "g")],
            [t.carbs, show(ing.carbs_g, "g")],
            [t.fat, show(ing.fat_g, "g")],
            [t.fiber, show(ing.fiber_g, "g")],
            [t.sodium, show(ing.sodium_mg, "mg")],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between border-b border-stone-800 py-1">
              <dt className="text-stone-400">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-xs text-stone-500">
          {t.source}: {ing.source || "—"}
          {ing.source_ref && <> · {ing.source_ref}</>}
          {ing.source_desc && <> · “{ing.source_desc}”</>}
          {ing.edited ? <> · {t.editedByUser}</> : null}
        </p>
      </section>

      {rules.length > 0 && warnings.length === 0 && (
        <p className="rounded-xl border border-emerald-800/60 bg-emerald-950/30 p-3 text-sm text-emerald-200">{fmt(t.noWarningsFor, { name: profile.name })}</p>
      )}
      <WarningList warnings={warnings} title={fmt(t.warningsFor, { name: profile.name })} estimateLabel={t.estimateTag} sourceLabel={t.source} />

      <section className="space-y-2">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">{fmt(t.usedIn, { n: dishes.length })}</h2>
        {dishes.length > 0 && (
          <ul className="divide-y divide-stone-800 overflow-hidden rounded-2xl bg-stone-900 text-sm">
            {dishes.map((d) => (
              <li key={d.id}>
                <Link href={`/cocina/plato/${d.id}`} className="block p-3">{displayName(d, lang)}</Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="flex items-start gap-3">
        <Link href={`/cocina/ingredientes/${ing.id}/editar`} className="rounded-xl border border-stone-700 px-4 py-2 text-sm font-medium">{t.edit}</Link>
        <ConfirmButton action={deleteIngredientAction.bind(null, ing.id)} label={t.delete} confirm={fmt(t.deleteConfirm, { name: displayName(ing, lang) })} />
      </div>
    </div>
  );
}
