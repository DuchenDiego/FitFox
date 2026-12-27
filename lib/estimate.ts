import "server-only";
import { DICTS, fmt, type Dict, type Lang } from "./i18n";
import type { ResolvedModel } from "./providers";
import { Estimate } from "./types";

const BASE_PROMPT = `You estimate the nutritional content of food from a single photo.

Return ONE JSON object and nothing else: no markdown, no code fences, no commentary.
It must match exactly this shape:
{
  "items": [
    { "name": string, "grams": number, "kcal": number, "protein_g": number, "carbs_g": number, "fat_g": number, "fiber_g": number, "confidence": number }
  ],
  "notes": string
}

Rules:
- One item per distinct food visible (e.g. "white rice", "grilled chicken thigh", "steamed broccoli"). Only use a single item for a dish that cannot be separated (e.g. "beef lasagna").
- grams: your best estimate of the edible portion weight in grams. Must be greater than 0.
- kcal, protein_g, carbs_g, fat_g, fiber_g (dietary fibre): totals for THAT portion, not per 100 g. Plain numbers, no units, no ranges.
- confidence: a number from 0 to 1 covering both identification and portion size.
- Judge scale from the plate, bowl, cutlery, packaging or hands. Count visible oil, butter, sauces and dressings, either inside the item or as their own item.
- Drinks count if they are clearly part of the meal.
- notes: one or two short sentences with the key assumptions (e.g. "Assumed whole milk; sauce portion hard to judge."). Use "" if none.
- If no food is visible, return {"items": [], "notes": "<what you see instead>"}.`;

// Only the text values change language; keys, numbers and shape never do.
const LANGUAGE_RULE: Record<Lang, string> = {
  en: `- Write every "name" and the "notes" in English.`,
  es: `- Write every "name" and the "notes" in Spanish (e.g. "arroz blanco", "muslo de pollo a la plancha"; notes like "Se asumió leche entera."). Keep the JSON keys exactly as shown above, in English, and numbers as plain numbers.`,
};

export function systemPrompt(lang: Lang): string {
  return `${BASE_PROMPT}\n${LANGUAGE_RULE[lang]}`;
}

type Message =
  | { role: "system" | "assistant"; content: string }
  | { role: "user"; content: string | ({ type: "text"; text: string } | { type: "image_url"; image_url: { url: string } })[] };

export class EstimateError extends Error {}

async function post(target: ResolvedModel, messages: Message[], jsonMode: boolean, t: Dict): Promise<Response> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (target.apiKey) headers.Authorization = `Bearer ${target.apiKey}`;
  try {
    return await fetch(`${target.baseUrl}/chat/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: target.model,
        messages,
        ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
      }),
      signal: AbortSignal.timeout(target.timeoutMs),
    });
  } catch (e) {
    const err = e as Error;
    if (err.name === "TimeoutError") {
      throw new EstimateError(fmt(t.errTimeout, { label: target.label, s: target.timeoutMs / 1000 }));
    }
    throw new EstimateError(fmt(t.errUnreachable, { label: target.label, url: target.baseUrl, msg: err.message }));
  }
}

async function chat(target: ResolvedModel, messages: Message[], t: Dict): Promise<string> {
  let res = await post(target, messages, true, t);
  // Some OpenAI-compatible servers/models reject response_format. Retry once without it;
  // the prompt plus zod validation still enforce the shape.
  if (res.status === 400) {
    const body = await res.text();
    if (/response_format|json_object|json mode|structured/i.test(body)) {
      res = await post(target, messages, false, t);
    } else {
      throw new EstimateError(fmt(t.errHttp, { label: target.label, status: 400, body: body.slice(0, 300) }));
    }
  }
  if (!res.ok) {
    const body = (await res.text()).slice(0, 300);
    throw new EstimateError(fmt(t.errHttp, { label: target.label, status: res.status, body }));
  }
  const json = (await res.json()) as { choices?: { message?: { content?: string | null } }[] };
  return json.choices?.[0]?.message?.content ?? "";
}

type Problem = { kind: "json" } | { kind: "schema"; issues: string };

/** What went wrong, phrased for the model (always English) or for the user. */
function describe(p: Problem, t: Dict): string {
  return p.kind === "json" ? t.problemNotJson : fmt(t.problemSchema, { issues: p.issues });
}

/** Returns what is wrong, or the validated estimate. */
function parse(raw: string): { ok: true; value: Estimate } | { ok: false; problem: Problem } {
  // JSON mode should already give bare JSON; tolerate stray code fences, nothing more.
  const text = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, problem: { kind: "json" } };
  }
  const result = Estimate.safeParse(data);
  if (!result.success) {
    const issues = result.error.issues
      .slice(0, 5)
      .map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`)
      .join("; ");
    return { ok: false, problem: { kind: "schema", issues } };
  }
  return { ok: true, value: result.data };
}

/**
 * Ask the model for an estimate. One retry on a malformed response, telling the model
 * what was wrong. If that fails too, throw. Never invent numbers.
 */
export async function estimateFromImage(jpeg: Buffer, target: ResolvedModel, lang: Lang, t: Dict): Promise<Estimate> {
  const english = DICTS.en;
  const messages: Message[] = [
    { role: "system", content: systemPrompt(lang) },
    {
      role: "user",
      content: [
        { type: "text", text: "Estimate the food in this photo. JSON only." },
        { type: "image_url", image_url: { url: `data:image/jpeg;base64,${jpeg.toString("base64")}` } },
      ],
    },
  ];

  const first = await chat(target, messages, t);
  const p1 = parse(first);
  if (p1.ok) return p1.value;

  const second = await chat(
    target,
    [
    ...messages,
    { role: "assistant", content: first },
    {
      role: "user",
      content: `That response was rejected. ${describe(p1.problem, english)} Reply again with only the JSON object in the exact shape from the instructions.`,
    },
    ],
    t,
  );
  const p2 = parse(second);
  if (p2.ok) return p2.value;

  throw new EstimateError(fmt(t.errUnusable, { label: target.label, problem: describe(p2.problem, t) }));
}
