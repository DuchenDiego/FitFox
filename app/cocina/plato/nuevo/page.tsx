import Link from "next/link";
import DishForm from "@/components/DishForm";
import { getCuisineByCode } from "@/lib/catalog";
import { dishFormOptions } from "@/lib/forms";
import { getDict } from "@/lib/lang";

export const dynamic = "force-dynamic";

export default async function NewDishPage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { c } = await searchParams;
  const { lang, t } = await getDict();
  const opts = dishFormOptions(lang);
  const cuisineId = (c && getCuisineByCode(c)?.id) || opts.cuisines[0]?.id;
  return (
    <div className="space-y-5">
      <header>
        <Link href="/cocina" className="text-sm text-stone-500">← {t.kitchenTitle}</Link>
        <h1 className="text-2xl font-bold">{t.newDish}</h1>
      </header>
      <DishForm
        initial={{ cuisine_id: cuisineId, name_es: "", name_en: "", servings: "4", prep_minutes: "", instructions_es: "", tags: [], lines: [] }}
        {...opts}
      />
    </div>
  );
}
