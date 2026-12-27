import type { Warning } from "@/lib/warnings";

const STYLE = {
  avoid: "border-red-700/60 bg-red-950/50 text-red-200",
  limit: "border-amber-700/60 bg-amber-950/40 text-amber-200",
  favor: "border-emerald-700/60 bg-emerald-950/40 text-emerald-200",
} as const;

const ICON = { avoid: "⛔", limit: "⚠️", favor: "✓" } as const;

/** Compact chips for lists. */
export function WarningChips({ warnings, max = 3 }: { warnings: Warning[]; max?: number }) {
  if (!warnings.length) return null;
  const shown = warnings.slice(0, max);
  return (
    <span className="flex flex-wrap gap-1">
      {shown.map((w) => (
        <span key={w.ruleId} className={`rounded-full border px-2 py-0.5 text-[11px] leading-4 ${STYLE[w.level]} ${w.over ? "font-semibold" : ""}`} title={w.message}>
          {ICON[w.level]} {w.label}
        </span>
      ))}
      {warnings.length > max && <span className="px-1 text-[11px] text-stone-500">+{warnings.length - max}</span>}
    </span>
  );
}

/** Full explanations with sources, for detail screens. */
export function WarningList({
  warnings,
  title,
  estimateLabel,
  sourceLabel,
}: {
  warnings: Warning[];
  title: string;
  estimateLabel: string;
  sourceLabel: string;
}) {
  if (!warnings.length) return null;
  return (
    <section className="space-y-2" aria-label={title}>
      <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">{title}</h2>
      <ul className="space-y-2">
        {warnings.map((w) => (
          <li key={w.ruleId} className={`rounded-xl border p-3 text-sm ${STYLE[w.level]}`}>
            <p className="font-semibold">
              {ICON[w.level]} {w.label}
              {w.detail && <span className="font-normal opacity-90"> · {w.detail}</span>}
            </p>
            <p className="mt-1 opacity-90">{w.message}</p>
            <p className="mt-1 text-xs opacity-70">
              {w.estimate && <span className="mr-1 rounded bg-black/30 px-1">{estimateLabel}</span>}
              {sourceLabel}:{" "}
              {w.source_url ? (
                <a href={w.source_url} target="_blank" rel="noreferrer" className="underline">
                  {w.source_title || w.source_url}
                </a>
              ) : (
                w.source_title || "—"
              )}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
