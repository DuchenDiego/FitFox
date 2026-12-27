/** Plain GET form: works without JS and keeps the query in the URL. */
export default function SearchBox({ action, q, placeholder, label }: { action: string; q: string; placeholder: string; label: string }) {
  return (
    <form action={action} role="search" className="flex gap-2">
      <input
        name="q"
        defaultValue={q}
        placeholder={placeholder}
        aria-label={label}
        className="min-w-0 flex-1 rounded-xl border border-stone-700 bg-stone-900 px-3 py-2.5 outline-none focus:border-orange-500"
      />
      <button className="rounded-xl bg-stone-800 px-4 text-sm font-medium">{label}</button>
    </form>
  );
}
