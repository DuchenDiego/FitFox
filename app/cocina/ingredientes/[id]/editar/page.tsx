import Link from "next/link";
import { notFound } from "next/navigation";
import IngredientForm from "@/components/IngredientForm";
import { displayName, getIngredient } from "@/lib/catalog";
import { dishFormOptions } from "@/lib/forms";
import { getDict } from "@/lib/lang";

export const dynamic = "force-dynamic";

const s = (v: number | null) => (v === null ? "" : String(v));

export default async function EditIngredientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ing = /^\d+$/.test(id) ? getIngredient(Number(id)) : null;
  if (!ing) notFound();
  const { lang, t } = await getDict();
  return (
    <div className="space-y-5">
      <header>
        <Link href={`/cocina/ingredientes/${ing.id}`} className="text-sm text-stone-500">← {displayName(ing, lang)}</Link>
        <h1 className="text-2xl font-bold">{t.editIngredient}</h1>
      </header>
      <IngredientForm
        initial={{
          id: ing.id,
          name_es: ing.name_es,
          name_en: ing.name_en,
          kcal: s(ing.kcal),
          protein_g: s(ing.protein_g),
          carbs_g: s(ing.carbs_g),
          fat_g: s(ing.fat_g),
          fiber_g: s(ing.fiber_g),
          sodium_mg: s(ing.sodium_mg),
          source: ing.source,
          source_ref: ing.source_ref,
          tags: ing.tags,
        }}
        tags={dishFormOptions(lang).tags}
      />
    </div>
  );
}
