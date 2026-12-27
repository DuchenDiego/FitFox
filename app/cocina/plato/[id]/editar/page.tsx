import Link from "next/link";
import { notFound } from "next/navigation";
import DishForm from "@/components/DishForm";
import { displayName, getDish } from "@/lib/catalog";
import { dishFormOptions } from "@/lib/forms";
import { getDict } from "@/lib/lang";

export const dynamic = "force-dynamic";

export default async function EditDishPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const dish = /^\d+$/.test(id) ? getDish(Number(id)) : null;
  if (!dish) notFound();
  const { lang, t } = await getDict();
  return (
    <div className="space-y-5">
      <header>
        <Link href={`/cocina/plato/${dish.id}`} className="text-sm text-stone-500">← {displayName(dish, lang)}</Link>
        <h1 className="text-2xl font-bold">{t.editDish}</h1>
      </header>
      <DishForm
        initial={{
          id: dish.id,
          cuisine_id: dish.cuisine_id,
          name_es: dish.name_es,
          name_en: dish.name_en,
          servings: String(dish.servings),
          prep_minutes: dish.prep_minutes === null ? "" : String(dish.prep_minutes),
          instructions_es: dish.instructions_es,
          tags: dish.dish_tags,
          lines: dish.lines.map((l) => ({ ingredient_id: l.ingredient.id, grams: String(l.grams) })),
        }}
        {...dishFormOptions(lang)}
      />
    </div>
  );
}
