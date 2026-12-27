import Link from "next/link";
import { deleteLimitAction, deleteProfileAction } from "@/app/perfil/actions";
import ConfirmButton from "@/components/ConfirmButton";
import LanguagePicker from "@/components/LanguagePicker";
import ProfileSwitcher from "@/components/ProfileSwitcher";
import { displayName } from "@/lib/catalog";
import { getWarnContext } from "@/lib/context";
import { fmt } from "@/lib/i18n";
import { getProfileConditions, listConditions, listProfiles } from "@/lib/profile";

export const dynamic = "force-dynamic";

const LEVEL_STYLE = {
  avoid: "border-red-700/60 bg-red-950/40",
  limit: "border-amber-700/60 bg-amber-950/30",
  favor: "border-emerald-700/60 bg-emerald-950/30",
} as const;

export default async function PerfilPage() {
  const { lang, t, profile, rules, tags } = await getWarnContext();
  const profiles = listProfiles();
  const conditions = getProfileConditions(profile.id);
  const allConditions = listConditions();
  const tagLabel = (c: string | null) => {
    const x = tags.find((y) => y.code === c);
    return x ? (lang === "en" ? x.name_en : x.name_es) : (c ?? "");
  };
  const condName = (id: number | null) => {
    const c = allConditions.find((x) => x.id === id);
    return c ? displayName(c, lang) : t.generalLimit;
  };
  const levelLabel = { avoid: t.levelAvoid, limit: t.levelLimit, favor: t.levelFavor };
  const ruleTitle = (r: (typeof rules)[number]) =>
    r.kind === "tag"
      ? tagLabel(r.tag)
      : r.kind === "fiber_min_daily"
        ? fmt(t.ruleFiberDaily, { g: r.min_g_day ?? "?" })
        : r.kind === "fiber_low_serving"
          ? fmt(t.ruleFiberLow, { g: r.threshold ?? "?" })
          : fmt(t.ruleFiberHigh, { g: r.threshold ?? "?" });

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold">{t.profileTitle}</h1>
        <ProfileSwitcher profiles={profiles} activeId={profile.id} />
      </header>

      <section className="space-y-3 rounded-2xl bg-stone-900 p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xl font-semibold">{profile.name}</p>
            <p className="text-sm tabular-nums text-stone-400">
              {fmt(t.profileTargets, { kcal: profile.kcal_target, p: profile.protein_target, f: profile.fiber_target })}
            </p>
            {profile.notes && <p className="mt-1 text-sm text-stone-400">{profile.notes}</p>}
          </div>
          <Link href={`/perfil/${profile.id}/editar`} className="shrink-0 rounded-xl border border-stone-700 px-3 py-1.5 text-sm">{t.edit}</Link>
        </div>
        <p className="flex flex-wrap gap-1 text-sm">
          <span className="text-stone-400">{t.conditions}:</span>
          {conditions.length ? conditions.map((c) => <span key={c.id} className="rounded-full bg-stone-800 px-2 py-0.5">{displayName(c, lang)}</span>) : <span className="text-stone-500">{t.none}</span>}
        </p>
      </section>

      <section id="limites" className="space-y-3 rounded-2xl border-2 border-orange-500/70 bg-orange-950/20 p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-orange-300">🩺 {t.medicalLimitsTitle}</h2>
            <p className="text-sm text-stone-400">{fmt(t.medicalLimitsSub, { name: profile.name })}</p>
          </div>
          <Link href={`/perfil/limites/nuevo?p=${profile.id}`} className="shrink-0 rounded-xl bg-orange-500 px-3 py-1.5 text-sm font-semibold text-stone-950">
            + {t.add}
          </Link>
        </div>

        {conditions.map((c) =>
          (lang === "en" ? c.description_en : c.description_es) ? (
            <p key={c.id} className="rounded-xl bg-stone-900/70 p-3 text-sm text-stone-300">
              <span className="font-semibold">{displayName(c, lang)}:</span> {lang === "en" ? c.description_en : c.description_es}
            </p>
          ) : null,
        )}

        {rules.length === 0 ? (
          <p className="text-sm text-stone-500">{t.noLimits}</p>
        ) : (
          <ul className="space-y-2">
            {rules.map((r) => (
              <li key={r.id} className={`rounded-xl border p-3 text-sm ${LEVEL_STYLE[r.level]}`}>
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold">
                    {ruleTitle(r)}
                    <span className="ml-2 rounded bg-black/30 px-1.5 py-0.5 text-xs font-normal">{levelLabel[r.level]}</span>
                    {r.kind === "tag" && r.max_g_serving !== null && (
                      <span className="ml-1 rounded bg-black/30 px-1.5 py-0.5 text-xs font-normal">{fmt(t.maxPerServing, { g: r.max_g_serving })}</span>
                    )}
                  </p>
                  <span className="shrink-0 text-xs text-stone-400">{condName(r.condition_id)}</span>
                </div>
                <p className="mt-1 text-stone-300">{lang === "en" ? r.message_en || r.message_es : r.message_es || r.message_en}</p>
                <p className="mt-1 text-xs text-stone-500">
                  {r.is_estimate ? <span className="mr-1 rounded bg-black/30 px-1 text-amber-300">{t.estimateTag}</span> : null}
                  {t.source}:{" "}
                  {r.source_url ? (
                    <a href={r.source_url} target="_blank" rel="noreferrer" className="underline">{r.source_title || r.source_url}</a>
                  ) : (
                    r.source_title || "—"
                  )}
                </p>
                <div className="mt-2 flex items-start gap-2">
                  <Link href={`/perfil/limites/${r.id}`} className="rounded-lg border border-stone-700 px-3 py-1 text-xs">{t.edit}</Link>
                  <ConfirmButton
                    action={deleteLimitAction.bind(null, r.id)}
                    label={t.delete}
                    confirm={fmt(t.deleteConfirm, { name: ruleTitle(r) })}
                    className="rounded-lg border border-red-800 px-3 py-1 text-xs text-red-300"
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-stone-400">{t.medicalDisclaimer}</p>
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">{fmt(t.allProfiles, { n: profiles.length })}</h2>
          <Link href="/perfil/nuevo" className="rounded-xl border border-stone-700 px-3 py-1.5 text-sm">+ {t.newProfile}</Link>
        </div>
        <ul className="divide-y divide-stone-800 overflow-hidden rounded-2xl bg-stone-900">
          {profiles.map((p) => (
            <li key={p.id} className="flex items-center gap-2 p-3">
              <span className="flex-1 font-medium">
                {p.name}
                {p.id === profile.id && <span className="ml-2 text-xs text-orange-400">{t.activeTag}</span>}
              </span>
              <Link href={`/perfil/${p.id}/editar`} className="rounded-lg px-2 py-1 text-sm text-stone-400">{t.edit}</Link>
              <ConfirmButton
                action={deleteProfileAction.bind(null, p.id)}
                label={t.delete}
                confirm={fmt(t.deleteProfileConfirm, { name: p.name })}
                className="rounded-lg px-2 py-1 text-sm text-red-400"
              />
            </li>
          ))}
        </ul>
        <p className="text-xs text-stone-500">{t.profilesNote}</p>
      </section>

      <LanguagePicker />

      <section className="rounded-2xl bg-stone-900 p-4 text-sm">
        <h2 className="font-semibold">{t.yourData}</h2>
        <p className="mt-1 text-stone-400">
          {t.dataLivesIn} <code className="text-stone-300">data/food.db</code> {t.dataAnd} <code className="text-stone-300">data/uploads/</code> {t.dataOnMachine}
        </p>
        <a href="/api/export" download className="mt-3 inline-block rounded-xl border border-stone-700 px-4 py-2 font-medium">
          {fmt(t.exportProfile, { name: profile.name })}
        </a>
      </section>
    </div>
  );
}
