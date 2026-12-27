"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { analyzePhoto, discardPhoto, saveMeal } from "@/app/actions";
import { fmt } from "@/lib/i18n";
import { resizeImage } from "@/lib/resize";
import type { Estimate } from "@/lib/types";
import { evaluateFood, type LimitRule, type TagInfo } from "@/lib/warnings";
import { useI18n } from "./I18nProvider";
import { WarningChips } from "./WarningBadges";

type Draft = {
  key: number;
  name: string;
  gramsText: string;
  // The model's original estimate; edits rescale from this, linearly.
  baseGrams: number;
  baseKcal: number;
  baseProtein: number;
  baseCarbs: number;
  baseFat: number;
  baseFiber: number | null;
  confidence: number;
};

type State =
  | { step: "idle" }
  | { step: "working"; label: string }
  | { step: "confirm"; image: string; notes: string; items: Draft[]; model: string; modelLabel: string }
  | { step: "error"; message: string };

const r0 = (n: number) => Math.round(n);
const r1 = (n: number) => Math.round(n * 10) / 10;

function parseGrams(text: string): number | null {
  const n = Number(text.replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
}

function scaled(d: Draft) {
  const g = parseGrams(d.gramsText);
  const f = g === null ? 0 : g / d.baseGrams;
  return {
    grams: g,
    kcal: r0(d.baseKcal * f),
    protein_g: r1(d.baseProtein * f),
    carbs_g: r1(d.baseCarbs * f),
    fat_g: r1(d.baseFat * f),
    fiber_g: d.baseFiber === null ? null : r1(d.baseFiber * f),
  };
}

function toDrafts(e: Estimate): Draft[] {
  return e.items.map((it, i) => ({
    key: i,
    name: it.name,
    gramsText: String(r0(it.grams)),
    baseGrams: it.grams,
    baseKcal: it.kcal,
    baseProtein: it.protein_g,
    baseCarbs: it.carbs_g,
    baseFat: it.fat_g,
    baseFiber: it.fiber_g,
    confidence: it.confidence,
  }));
}

export default function CaptureFlow({
  picker,
  noModel,
  rules = [],
  tags = [],
}: {
  picker?: ReactNode;
  noModel?: boolean;
  rules?: LimitRule[];
  tags?: TagInfo[];
}) {
  const [state, setState] = useState<State>({ step: "idle" });
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const { t, lang } = useI18n();

  // While confirming, hide the bottom nav and stop the page behind from scrolling.
  const confirming = state.step === "confirm";
  useEffect(() => {
    if (!confirming) return;
    document.body.dataset.overlay = "1";
    return () => {
      delete document.body.dataset.overlay;
    };
  }, [confirming]);

  async function onFile(file: File | undefined) {
    if (!file) return;
    try {
      setState({ step: "working", label: t.preparing });
      const jpeg = await resizeImage(file, 1024, 0.8);
      setState({ step: "working", label: t.estimating });
      const fd = new FormData();
      fd.append("photo", jpeg, "photo.jpg");
      const res = await analyzePhoto(fd);
      if (!res.ok) setState({ step: "error", message: res.error });
      else
        setState({
          step: "confirm",
          image: res.image,
          notes: res.estimate.notes,
          items: toDrafts(res.estimate),
          model: res.model,
          modelLabel: res.modelLabel,
        });
    } catch (e) {
      setState({ step: "error", message: (e as Error).message || t.uploadFailed });
    } finally {
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function update(key: number, patch: Partial<Draft>) {
    setState((s) => (s.step === "confirm" ? { ...s, items: s.items.map((d) => (d.key === key ? { ...d, ...patch } : d)) } : s));
  }
  function remove(key: number) {
    setState((s) => (s.step === "confirm" ? { ...s, items: s.items.filter((d) => d.key !== key) } : s));
  }
  function cancel() {
    if (state.step === "confirm") void discardPhoto(state.image);
    setSaveError(null);
    setState({ step: "idle" });
  }

  const camera = (
    <input
      ref={inputRef}
      type="file"
      accept="image/*"
      capture="environment"
      className="hidden"
      onChange={(e) => onFile(e.target.files?.[0])}
    />
  );

  if (state.step === "confirm") {
    const rows = state.items.map((d) => ({ d, s: scaled(d) }));
    const invalid = rows.some(({ d, s }) => s.grams === null || d.name.trim() === "");
    const total = rows.reduce(
      (t, { s }) => ({ kcal: t.kcal + s.kcal, p: t.p + s.protein_g, c: t.c + s.carbs_g, f: t.f + s.fat_g }),
      { kcal: 0, p: 0, c: 0, f: 0 },
    );

    const save = () => {
      setSaveError(null);
      startSaving(async () => {
        const res = await saveMeal({
          image: state.image,
          notes: state.notes,
          model: state.model,
          items: rows.map(({ d, s }) => ({
            name: d.name.trim(),
            grams: s.grams!,
            kcal: s.kcal,
            protein_g: s.protein_g,
            carbs_g: s.carbs_g,
            fat_g: s.fat_g,
            fiber_g: s.fiber_g,
            confidence: d.confidence,
          })),
        });
        if (res.ok) setState({ step: "idle" });
        else setSaveError(res.error);
      });
    };

    return (
      <div className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-stone-950">
        <div className="mx-auto max-w-md space-y-4 px-4 pb-10 pt-[max(1rem,env(safe-area-inset-top))]">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold">{t.checkPortions}</h2>
            <button onClick={cancel} className="rounded-lg px-3 py-2 text-sm text-stone-400 hover:bg-stone-800">
              {t.discard}
            </button>
          </div>

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/uploads/${state.image}`} alt={t.yourMeal} className="max-h-64 w-full rounded-2xl object-cover" />

          <p className="rounded-xl border border-amber-700/50 bg-amber-950/40 p-3 text-sm text-amber-200">
            {t.gramsWarning}
          </p>

          <p className="text-sm text-stone-400">
            {t.estimatedBy} <span className="text-stone-200">{state.modelLabel}</span>
            {state.notes && <span className="italic"> — {state.notes}</span>}
          </p>

          <ul className="space-y-3">
            {rows.map(({ d, s }) => (
              <li key={d.key} className="rounded-2xl bg-stone-900 p-3">
                <div className="flex items-start gap-2">
                  <input
                    value={d.name}
                    onChange={(e) => update(d.key, { name: e.target.value })}
                    aria-label={t.foodName}
                    className="min-w-0 flex-1 rounded-lg bg-transparent px-1 py-1 font-medium outline-none focus:bg-stone-800"
                  />
                  <button
                    onClick={() => remove(d.key)}
                    className="rounded-lg px-2 py-1 text-sm text-stone-500 hover:bg-stone-800 hover:text-red-400"
                    aria-label={fmt(t.removeAria, { name: d.name })}
                  >
                    {t.remove}
                  </button>
                </div>
                <div className="mt-2 flex items-center gap-3">
                  <label className="flex items-center gap-2">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={d.gramsText}
                      onChange={(e) => update(d.key, { gramsText: e.target.value })}
                      onFocus={(e) => e.target.select()}
                      aria-label={fmt(t.gramsOf, { name: d.name })}
                      className={`w-24 rounded-lg border bg-stone-800 px-3 py-2 text-right text-lg tabular-nums outline-none focus:border-orange-500 ${
                        s.grams === null ? "border-red-500" : "border-stone-700"
                      }`}
                    />
                    <span className="text-stone-400">g</span>
                  </label>
                  <div className="ml-auto text-right">
                    <p className="text-lg font-semibold tabular-nums">{s.kcal} kcal</p>
                    <p className="text-xs tabular-nums text-stone-400">
                      {t.abbrP} {s.protein_g} · {t.abbrC} {s.carbs_g} · {t.abbrF} {s.fat_g} · {t.abbrFiber} {s.fiber_g ?? "—"}
                    </p>
                  </div>
                </div>
                {(() => {
                  const ws = evaluateFood({ name: d.name, grams: s.grams ?? 0, fiber_g: s.fiber_g }, rules, tags, lang, t);
                  return ws.length ? (
                    <div className="mt-2 space-y-1">
                      <WarningChips warnings={ws} max={4} />
                      {ws.filter((w) => w.over).map((w) => (
                        <p key={w.ruleId} className="text-xs text-amber-300">
                          {w.label}: {w.detail}
                        </p>
                      ))}
                    </div>
                  ) : null;
                })()}
                <p className={`mt-1 text-xs ${d.confidence < 0.5 ? "text-amber-400" : "text-stone-500"}`}>
                  {fmt(t.modelGuessed, { g: r0(d.baseGrams), c: Math.round(d.confidence * 100) })}
                  {d.confidence < 0.5 && t.lowConfidence}
                </p>
              </li>
            ))}
          </ul>

          {state.items.length === 0 && <p className="text-center text-stone-500">{t.allRemoved}</p>}

          <div className="sticky bottom-0 -mx-4 space-y-2 border-t border-stone-800 bg-stone-950 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
            <p className="flex justify-between text-sm tabular-nums">
              <span className="text-stone-400">{t.mealTotal}</span>
              <span>
                <span className="font-semibold">{r0(total.kcal)} kcal</span>
                <span className="text-stone-400">
                  {" "}
                  · {t.abbrP} {r1(total.p)} · {t.abbrC} {r1(total.c)} · {t.abbrF} {r1(total.f)}
                </span>
              </span>
            </p>
            {saveError && <p className="text-sm text-red-400">{saveError}</p>}
            <button
              onClick={save}
              disabled={saving || invalid || state.items.length === 0}
              className="w-full rounded-2xl bg-orange-500 py-4 text-lg font-semibold text-stone-950 disabled:opacity-40"
            >
              {saving ? t.saving : state.items.length === 1 ? t.logOne : fmt(t.logMany, { n: state.items.length })}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <section className="space-y-2">
      {camera}
      <button
        onClick={() => inputRef.current?.click()}
        disabled={state.step === "working" || noModel}
        className="flex w-full flex-col items-center justify-center gap-2 rounded-3xl bg-orange-500 py-10 text-stone-950 shadow-lg shadow-orange-950/40 active:scale-[0.98] disabled:opacity-60"
      >
        <svg viewBox="0 0 24 24" className="size-12" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <path d="M3 8.5A2.5 2.5 0 0 1 5.5 6h1.8l1.2-1.8A1.5 1.5 0 0 1 9.75 3.5h4.5a1.5 1.5 0 0 1 1.25.7L16.7 6h1.8A2.5 2.5 0 0 1 21 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z" />
          <circle cx="12" cy="13" r="3.75" />
        </svg>
        <span className="text-lg font-semibold">{state.step === "working" ? state.label : t.photograph}</span>
      </button>
      {noModel && (
        <p className="text-center text-sm text-amber-300">{t.noModel}</p>
      )}
      {picker}
      {state.step === "error" && (
        <div className="rounded-xl border border-red-800 bg-red-950/50 p-3 text-sm text-red-200">
          <p className="font-medium">{t.couldntEstimate}</p>
          <p className="mt-1 break-words text-red-300">{state.message}</p>
          <p className="mt-2">
            {t.tryAnother}{" "}
            <Link href="/add" className="underline">
              {t.enterManually}
            </Link>
            .
          </p>
        </div>
      )}
    </section>
  );
}
