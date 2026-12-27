"use client";

import { useState, useTransition } from "react";

/** Asks for confirmation, then runs a server action that may return {error} or redirect. */
export default function ConfirmButton({
  action,
  label,
  confirm,
  pendingLabel,
  className,
}: {
  action: () => Promise<{ error?: string } | void>;
  label: string;
  confirm: string;
  pendingLabel?: string;
  className?: string;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!window.confirm(confirm)) return;
          setError(null);
          start(async () => {
            const res = await action();
            if (res && res.error) setError(res.error);
          });
        }}
        className={className ?? "rounded-xl border border-red-800 px-4 py-2 text-sm font-medium text-red-300 disabled:opacity-50"}
      >
        {pending ? (pendingLabel ?? label) : label}
      </button>
      {error && <span role="alert" className="mt-1 text-sm text-red-400">{error}</span>}
    </span>
  );
}
