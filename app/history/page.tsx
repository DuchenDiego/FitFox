import { lastDays } from "@/lib/day";
import { fmt, locale } from "@/lib/i18n";
import { getDict } from "@/lib/lang";
import { getActiveProfile } from "@/lib/profile";
import { getDailyTotalsSince } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function HistoryPage() {
  const { lang, t } = await getDict();
  const days = lastDays(30);
  const s = await getActiveProfile();
  const byDay = new Map(getDailyTotalsSince(s.id, days[days.length - 1]).map((d) => [d.day, d]));
  const maxKcal = Math.max(s.kcal_target, ...[...byDay.values()].map((d) => d.kcal));
  const targetPct = (s.kcal_target / maxKcal) * 100;
  const logged = [...byDay.values()];
  const avg = logged.length ? logged.reduce((a, d) => a + d.kcal, 0) / logged.length : 0;

  return (
    <div className="space-y-6">
      <header className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{t.historyTitle}</h1>
          <p className="text-sm text-stone-500">
            {s.name} · {fmt(t.historySub, { n: logged.length, avg: Math.round(avg) })}
          </p>
        </div>
        <a href="/api/export" download className="shrink-0 rounded-xl border border-stone-700 px-3 py-2 text-sm font-medium">
          {t.exportCsv}
        </a>
      </header>

      <ul className="overflow-hidden rounded-2xl bg-stone-900">
        {days.map((day) => {
          const d = byDay.get(day);
          const kcal = d?.kcal ?? 0;
          const pct = (kcal / maxKcal) * 100;
          const over = kcal > s.kcal_target;
          const label = new Date(`${day}T12:00:00`).toLocaleDateString(locale(lang), { weekday: "short", month: "short", day: "numeric" });
          return (
            <li key={day} className={`border-b border-stone-800 px-3 py-2.5 last:border-0 ${d ? "" : "opacity-40"}`}>
              <div className="flex items-baseline justify-between text-sm">
                <span className="text-stone-300">{label}</span>
                <span className="tabular-nums">
                  <span className="font-semibold">{Math.round(kcal)}</span>
                  <span className="text-stone-500"> kcal</span>
                  {d && (
                    <span className="ml-2 text-xs text-stone-500">
                      {t.abbrP} {Math.round(d.protein_g)} · {t.abbrC} {Math.round(d.carbs_g)} · {t.abbrF} {Math.round(d.fat_g)} ·{" "}
                      <span className={d.fiber_g >= s.fiber_target ? "text-emerald-400" : ""}>
                        {t.abbrFiber} {Math.round(d.fiber_g)}
                        {d.fiber_missing > 0 ? "+?" : ""}
                      </span>
                    </span>
                  )}
                </span>
              </div>
              <div className="relative mt-1.5 h-1.5 rounded-full bg-stone-800">
                <div className={`h-full rounded-full ${over ? "bg-red-500" : "bg-orange-500"}`} style={{ width: `${pct}%` }} />
                <div className="absolute -top-0.5 h-2.5 w-px bg-stone-400" style={{ left: `${targetPct}%` }} title={t.target} />
              </div>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-stone-500">{fmt(t.tickNote, { kcal: s.kcal_target })}</p>
    </div>
  );
}
