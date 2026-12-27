export default function Field({
  label,
  name,
  defaultValue,
  required,
  numeric = true,
  suffix,
  autoFocus,
}: {
  label: string;
  name: string;
  defaultValue?: string;
  required?: boolean;
  numeric?: boolean;
  suffix?: string;
  autoFocus?: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm text-stone-400">{label}</span>
      <span className="flex items-center gap-2">
        <input
          name={name}
          defaultValue={defaultValue}
          required={required}
          autoFocus={autoFocus}
          type={numeric ? "number" : "text"}
          inputMode={numeric ? "decimal" : "text"}
          step={numeric ? "any" : undefined}
          min={numeric ? 0 : undefined}
          autoComplete="off"
          className="w-full rounded-xl border border-stone-700 bg-stone-900 px-3 py-3 text-lg outline-none focus:border-orange-500"
        />
        {suffix && <span className="w-8 text-stone-500">{suffix}</span>}
      </span>
    </label>
  );
}
