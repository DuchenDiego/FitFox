export default function ProgressBar({
  label,
  value,
  target,
  unit,
  mode = "maximum",
}: {
  label: string;
  value: number;
  target: number;
  unit: string;
  /** maximum: going over is bad (red). minimum: reaching it is good (green). */
  mode?: "maximum" | "minimum";
}) {
  const pct = target > 0 ? Math.min(100, (value / target) * 100) : 0;
  const over = mode === "maximum" && target > 0 && value > target;
  const met = mode === "minimum" && target > 0 && value >= target;
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between text-sm">
        <span className="text-stone-400">{label}</span>
        <span className="tabular-nums">
          <span className={`text-base font-semibold ${over ? "text-red-400" : "text-stone-100"}`}>{Math.round(value)}</span>
          <span className="text-stone-500">
            {mode === "minimum" ? " / ≥ " : " / "}
            {target} {unit}
          </span>
        </span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-stone-800">
        <div className={`h-full rounded-full ${over ? "bg-red-500" : met ? "bg-emerald-500" : mode === "minimum" ? "bg-sky-500" : "bg-orange-500"}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
