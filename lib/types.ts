import { z } from "zod";

const nonNeg = z.number().finite().nonnegative();

/** Exactly what the model must return. Anything else is a parse failure. */
export const EstimateItem = z.object({
  name: z.string().trim().min(1),
  grams: z.number().finite().positive(),
  kcal: nonNeg,
  protein_g: nonNeg,
  carbs_g: nonNeg,
  fat_g: nonNeg,
  // Optional: older or smaller models may omit it. Missing stays null, never guessed.
  fiber_g: nonNeg.nullish().transform((v) => v ?? null),
  confidence: z.number().min(0).max(1),
});
export const Estimate = z.object({
  items: z.array(EstimateItem),
  notes: z.string(),
});
export type EstimateItem = z.infer<typeof EstimateItem>;
export type Estimate = z.infer<typeof Estimate>;

/** What the confirmation screen sends back to be saved. */
export const SaveMealInput = z.object({
  image: z.string().regex(/^[0-9a-f-]{36}\.jpg$/),
  model: z.string().regex(/^[a-z]+:\S.{0,200}$/),
  notes: z.string().max(2000),
  items: z
    .array(
      EstimateItem.extend({
        name: z.string().trim().min(1).max(200),
        fiber_g: nonNeg.nullable(),
      }),
    )
    .min(1),
});
export type SaveMealInput = z.infer<typeof SaveMealInput>;

export type Totals = { kcal: number; protein_g: number; carbs_g: number; fat_g: number };
/** Fiber totals: grams known, plus how many entries had no fiber value. */
export type FiberTotal = { fiber_g: number; missing: number };
