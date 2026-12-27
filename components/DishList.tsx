import Link from "next/link";
import type { Dish } from "@/lib/catalog";
import { displayName } from "@/lib/catalog";
import type { Dict, Lang } from "@/lib/i18n";
import type { Warning } from "@/lib/warnings";
import { WarningChips } from "./WarningBadges";

export default function DishList({ dishes, warnings, lang, t }: { dishes: Dish[]; warnings: Map<number, Warning[]>; lang: Lang; t: Dict }) {
  if (!dishes.length) return <p className="rounded-2xl border border-dashed border-stone-800 p-6 text-center text-stone-500">{t.noDishes}</p>;
  return (
    <ul className="divide-y divide-stone-800 overflow-hidden rounded-2xl bg-stone-900">
      {dishes.map((d) => {
        const ws = (warnings.get(d.id) ?? []).filter((w) => w.level !== "favor" || w.label === t.wHighFiber);
        return (
          <li key={d.id}>
            <Link href={`/cocina/plato/${d.id}`} className="block space-y-1 p-3 active:bg-stone-800">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-medium">{displayName(d, lang)}</span>
                <span className="shrink-0 text-sm tabular-nums">
                  {d.incomplete.length ? "≥ " : ""}
                  <span className="font-semibold">{Math.round(d.perServing.kcal)}</span>
                  <span className="text-stone-500"> kcal</span>
                </span>
              </div>
              <p className="text-xs tabular-nums text-stone-500">
                {t.perServing} · {t.abbrP} {Math.round(d.perServing.protein_g)} · {t.abbrC} {Math.round(d.perServing.carbs_g)} · {t.abbrF}{" "}
                {Math.round(d.perServing.fat_g)} · {t.abbrFiber} {d.fiberUnknown.length ? "≥ " : ""}{d.perServing.fiber_g.toFixed(1)}
                {d.incomplete.length > 0 && <span className="text-amber-400"> · {t.incompleteShort}</span>}
              </p>
              <WarningChips warnings={ws} />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
