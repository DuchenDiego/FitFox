/**
 * Pure warning evaluator, shared by server pages and client components.
 * Given a profile's medical limits, says which apply to an ingredient, a dish,
 * a free-text food (photo or manual entry) or a whole day.
 */
import { fmt, type Dict, type Lang } from "./i18n";
import { hasKeyword, norm } from "./text";

export type LimitRule = {
  id: number;
  kind: "tag" | "fiber_min_daily" | "fiber_low_serving" | "fiber_high_serving";
  tag: string | null;
  level: "avoid" | "limit" | "favor";
  threshold: number | null;
  min_g_day: number | null;
  max_g_serving: number | null;
  message_es: string;
  message_en: string;
  source_title: string;
  source_url: string;
  is_estimate: number;
};

export type TagInfo = { code: string; name_es: string; name_en: string; keywords: string };

export type Warning = {
  ruleId: number;
  level: "avoid" | "limit" | "favor";
  label: string; // short badge text
  message: string; // the rule's message
  detail?: string; // computed fact, e.g. "≈ 120 g per serving, limit 50 g"
  over?: boolean; // a numeric portion limit is exceeded
  estimate: boolean;
  source_title: string;
  source_url: string;
};

const LEVEL_ORDER = { avoid: 0, limit: 1, favor: 2 } as const;

function base(rule: LimitRule, lang: Lang, label: string): Warning {
  return {
    ruleId: rule.id,
    level: rule.level,
    label,
    message: lang === "en" ? rule.message_en || rule.message_es : rule.message_es || rule.message_en,
    estimate: !!rule.is_estimate,
    source_title: rule.source_title,
    source_url: rule.source_url,
  };
}

const tagName = (tags: TagInfo[], code: string, lang: Lang) => {
  const t = tags.find((x) => x.code === code);
  return t ? (lang === "en" ? t.name_en : t.name_es) : code;
};

const sortW = (ws: Warning[]) => ws.sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] || Number(!!b.over) - Number(!!a.over));

/** Tags implied by a free-text food name, from each tag's keyword list. */
export function tagsFromText(name: string, tags: TagInfo[]): string[] {
  const n = norm(name);
  return tags.filter((t) => t.keywords.split(",").some((k) => hasKeyword(n, k))).map((t) => t.code);
}

type Target = {
  tags: string[];
  /** Grams of tagged food in the portion, by tag (dishes) or the whole portion (free text). */
  tagGrams?: Record<string, number>;
  /** Fiber in the portion; null = unknown (no fiber rule fires). Undefined = not applicable (ingredients). */
  fiber?: number | null;
};

export function evaluate(target: Target, rules: LimitRule[], tags: TagInfo[], lang: Lang, t: Dict): Warning[] {
  const out: Warning[] = [];
  for (const r of rules) {
    if (r.kind === "tag" && r.tag && target.tags.includes(r.tag)) {
      const w = base(r, lang, tagName(tags, r.tag, lang));
      const g = target.tagGrams?.[r.tag];
      if (g !== undefined && r.max_g_serving) {
        w.over = g > r.max_g_serving;
        w.detail = fmt(w.over ? t.wOverLimit : t.wUnderLimit, { g: Math.round(g), max: r.max_g_serving });
      }
      out.push(w);
    } else if (r.kind === "fiber_low_serving" && typeof target.fiber === "number" && r.threshold !== null && target.fiber < r.threshold) {
      out.push({ ...base(r, lang, t.wLowFiber), detail: fmt(t.wFiberServing, { g: target.fiber.toFixed(1) }) });
    } else if (r.kind === "fiber_high_serving" && typeof target.fiber === "number" && r.threshold !== null && target.fiber >= r.threshold) {
      out.push({ ...base(r, lang, t.wHighFiber), detail: fmt(t.wFiberServing, { g: target.fiber.toFixed(1) }) });
    }
  }
  return sortW(out);
}

/** Ingredient: tag rules only (fiber rules are about servings, not 100 g). */
export function evaluateIngredient(ing: { tags: string[] }, rules: LimitRule[], tags: TagInfo[], lang: Lang, t: Dict) {
  return evaluate({ tags: ing.tags }, rules, tags, lang, t);
}

export function evaluateDish(
  dish: { tags: string[]; tagGramsPerServing: Record<string, number>; perServing: { fiber_g: number }; incomplete: string[]; fiberUnknown: string[] },
  rules: LimitRule[],
  tags: TagInfo[],
  lang: Lang,
  t: Dict,
) {
  // With missing ingredient values the fiber figure is a lower bound: it can prove "high", never "low".
  const lowerBound = dish.incomplete.length + dish.fiberUnknown.length > 0;
  const high = rules.find((r) => r.kind === "fiber_high_serving")?.threshold ?? Infinity;
  const fiber = lowerBound && dish.perServing.fiber_g < high ? null : dish.perServing.fiber_g;
  return evaluate({ tags: dish.tags, tagGrams: dish.tagGramsPerServing, fiber }, rules, tags, lang, t);
}

/** A logged or estimated food: tags from its name (or its dish), grams = the portion. */
export function evaluateFood(
  food: { name: string; grams: number; fiber_g: number | null; dishTags?: string[]; dishTagGrams?: Record<string, number> },
  rules: LimitRule[],
  tags: TagInfo[],
  lang: Lang,
  t: Dict,
) {
  const ts = food.dishTags ?? tagsFromText(food.name, tags);
  // For a free-text item we only know the whole portion's weight; use it as an upper bound only
  // when the item is essentially that food (single tag), otherwise skip the numeric check.
  const tagGrams = food.dishTagGrams ?? (ts.length === 1 ? { [ts[0]]: food.grams } : undefined);
  // Per-serving fiber rules describe dishes. A single loose item (a coffee, a piece of chicken) is judged
  // by the daily fiber total instead, so only dishes get the low/high-fiber verdicts.
  const fiber = food.dishTags ? food.fiber_g : undefined;
  return evaluate({ tags: ts, tagGrams, fiber }, rules, tags, lang, t);
}

export type DailyFiber = { rule: Warning; min: number; eaten: number; missing: number; met: boolean } | null;

export function evaluateDailyFiber(eaten: number, missing: number, rules: LimitRule[], lang: Lang, t: Dict): DailyFiber {
  const r = rules.find((x) => x.kind === "fiber_min_daily" && x.min_g_day);
  if (!r) return null;
  return { rule: base(r, lang, t.wDailyFiber), min: r.min_g_day!, eaten, missing, met: eaten >= r.min_g_day! };
}
