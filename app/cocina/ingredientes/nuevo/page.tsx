import Link from "next/link";
import IngredientForm from "@/components/IngredientForm";
import { dishFormOptions } from "@/lib/forms";
import { getDict } from "@/lib/lang";

export const dynamic = "force-dynamic";

export default async function NewIngredientPage() {
  const { lang, t } = await getDict();
  const empty = { name_es: "", name_en: "", kcal: "", protein_g: "", carbs_g: "", fat_g: "", fiber_g: "", sodium_mg: "", source: "", source_ref: "", tags: [] };
  return (
    <div className="space-y-5">
      <header>
        <Link href="/cocina/ingredientes" className="text-sm text-stone-500">← {t.ingredientsTitle}</Link>
        <h1 className="text-2xl font-bold">{t.newIngredient}</h1>
      </header>
      <IngredientForm initial={empty} tags={dishFormOptions(lang).tags} />
    </div>
  );
}
