import Link from "next/link";
import CaptureFlow from "@/components/CaptureFlow";
import DeleteEntryButton from "@/components/DeleteEntryButton";
import ModelPicker from "@/components/ModelPicker";
import ProgressBar from "@/components/ProgressBar";
import { WarningChips } from "@/components/WarningBadges";
import { listDishes } from "@/lib/catalog";
import { getWarnContext } from "@/lib/context";
import { localDay } from "@/lib/day";
import { fmt, locale } from "@/lib/i18n";
import { listModelOptions, pickActive } from "@/lib/providers";
import { getEntriesForDay, getModelChoice, sumFiber, sumTotals } from "@/lib/queries";
import { evaluateDailyFiber, evaluateFood } from "@/lib/warnings";

export const dynamic = "force-dynamic";

const fmt1 = (n: number) => (Math.round(n * 10) / 10).toString();

export default async function Home() {
  const today = localDay();
  const { lang, t: tr, profile, rules, tags } = await getWarnContext();
  const entries = getEntriesForDay(profile.id, today);
  const t = sumTotals(entries);
  const fiber = sumFiber(entries);
  const loc = locale(lang);
  const modelOptions = await listModelOptions(tr);
  const activeModel = pickActive(modelOptions, getModelChoice());
  const dateLabel = new Date().toLocaleDateString(loc, { weekday: "long", month: "short", day: "numeric" });

  const dishes = entries.some((e) => e.dish_id) ? new Map(listDishes().map((d) => [d.id, d])) : new Map();
  const entryWarnings = new Map(
    entries.map((e) => {
      const d = e.dish_id ? dishes.get(e.dish_id) : undefined;
      const portions = d && d.servingGrams > 0 ? e.grams / d.servingGrams : 1;
      const ws = evaluateFood(
        {
          name: e.name,
          grams: e.grams,
          fiber_g: e.fiber_g,
          dishTags: d?.tags,
          dishTagGrams: d ? Object.fromEntries(Object.entries(d.tagGramsPerServing).map(([k, g]) => [k, (g as number) * portions])) : undefined,
        },
        rules,
        tags,
        lang,
        tr,
      ).filter((w) => w.level !== "favor");
      return [e.id, ws];
    }),
  );
  const flagged = entries.filter((e) => entryWarnings.get(e.id)!.length > 0).length;
  const daily = evaluateDailyFiber(fiber.fiber_g, fiber.missing, rules, lang, tr);
  const fiberTarget = daily?.min ?? profile.fiber_target;

  return (
    <div className="space-y-6">
      <header className="flex items-end justify-between gap-3">
        <div>
          <p className="text-sm text-stone-500">{dateLabel}</p>
          <h1 className="text-2xl font-bold">{tr.todayTitle}</h1>
        </div>
        <Link href="/perfil" className="rounded-full bg-stone-900 px-3 py-1.5 text-sm" title={tr.activeProfile}>
          👤 {profile.name}
        </Link>
      </header>

      <section className="space-y-4 rounded-2xl bg-stone-900 p-4">
        <ProgressBar label={tr.calories} value={t.kcal} target={profile.kcal_target} unit="kcal" />
        <ProgressBar label={tr.protein} value={t.protein_g} target={profile.protein_target} unit="g" />
        <ProgressBar label={tr.fiber} value={fiber.fiber_g} target={fiberTarget} unit="g" mode="minimum" />
        {fiber.missing > 0 && <p className="-mt-2 text-xs text-stone-500">{fmt(tr.fiberMissing, { n: fiber.missing })}</p>}
        <dl className="grid grid-cols-3 gap-2 pt-1 text-center">
          {[
            [tr.protein, t.protein_g],
            [tr.carbs, t.carbs_g],
            [tr.fat, t.fat_g],
          ].map(([k, v]) => (
            <div key={k as string} className="rounded-xl bg-stone-800/60 py-2">
              <dt className="text-xs text-stone-400">{k}</dt>
              <dd className="text-lg font-semibold tabular-nums">{fmt1(v as number)} g</dd>
            </div>
          ))}
        </dl>
      </section>

      {(daily || flagged > 0) && (
        <section aria-label={tr.medicalLimitsTitle} className="space-y-2 rounded-2xl border border-orange-500/50 bg-orange-950/20 p-3 text-sm">
          <p className="font-semibold text-orange-300">🩺 {fmt(tr.todayMedicalTitle, { name: profile.name })}</p>
          {daily && (
            <p className={daily.met ? "text-emerald-300" : "text-amber-200"}>
              {daily.met
                ? fmt(tr.fiberMet, { eaten: fmt1(daily.eaten), min: daily.min })
                : fmt(tr.fiberShort, { eaten: fmt1(daily.eaten), min: daily.min, left: fmt1(daily.min - daily.eaten) })}
            </p>
          )}
          {flagged > 0 && <p className="text-amber-200">{fmt(tr.flaggedToday, { n: flagged })}</p>}
          <Link href="/perfil#limites" className="inline-block text-xs text-stone-400 underline">{tr.seeLimits}</Link>
        </section>
      )}

      <CaptureFlow
        noModel={!activeModel}
        picker={<ModelPicker options={modelOptions} activeId={activeModel?.id ?? null} />}
        rules={rules}
        tags={tags}
      />

      <div className="grid grid-cols-2 gap-2 text-sm">
        <Link href="/add" className="rounded-xl border border-stone-700 py-2.5 text-center font-medium">{tr.addManual}</Link>
        <Link href="/cocina" className="rounded-xl border border-stone-700 py-2.5 text-center font-medium">{tr.addFromKitchen}</Link>
      </div>

      <section>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">{fmt(tr.loggedCount, { n: entries.length })}</h2>
        {entries.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-stone-800 p-6 text-center text-stone-500">
            {tr.emptyLog}{" "}
            <Link href="/add" className="text-orange-400 underline">
              {tr.emptyLogLink}
            </Link>
            .
          </p>
        ) : (
          <ul className="divide-y divide-stone-800 overflow-hidden rounded-2xl bg-stone-900">
            {entries.map((e) => (
              <li key={e.id} className="flex items-center gap-3 p-3">
                {e.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/api/uploads/${e.image}`} alt="" loading="lazy" className="size-14 shrink-0 rounded-lg bg-stone-800 object-cover" />
                ) : (
                  <div className="grid size-14 shrink-0 place-items-center rounded-lg bg-stone-800 text-xs text-stone-500">
                    {e.dish_id ? tr.dishThumb : tr.manualThumb}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  {e.dish_id ? (
                    <Link href={`/cocina/plato/${e.dish_id}`} className="block truncate font-medium">{e.name}</Link>
                  ) : (
                    <p className="truncate font-medium">{e.name}</p>
                  )}
                  <p className="text-sm tabular-nums text-stone-400">
                    {Math.round(e.grams)} g · <span className="text-stone-200">{Math.round(e.kcal)} kcal</span>
                  </p>
                  <p className="text-xs tabular-nums text-stone-500">
                    {tr.abbrP} {fmt1(e.protein_g)} · {tr.abbrC} {fmt1(e.carbs_g)} · {tr.abbrF} {fmt1(e.fat_g)} · {tr.abbrFiber}{" "}
                    {e.fiber_g === null ? "—" : fmt1(e.fiber_g)}
                    {" · "}
                    {new Date(e.created_at).toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" })}
                  </p>
                  <div className="mt-1">
                    <WarningChips warnings={entryWarnings.get(e.id)!} />
                  </div>
                </div>
                <DeleteEntryButton id={e.id} name={e.name} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
