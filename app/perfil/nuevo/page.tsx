import Link from "next/link";
import ProfileForm from "@/components/ProfileForm";
import { displayName } from "@/lib/catalog";
import { getDict } from "@/lib/lang";
import { listConditions } from "@/lib/profile";

export const dynamic = "force-dynamic";

export default async function NewProfilePage() {
  const { lang, t } = await getDict();
  return (
    <div className="space-y-5">
      <header>
        <Link href="/perfil" className="text-sm text-stone-500">← {t.profileTitle}</Link>
        <h1 className="text-2xl font-bold">{t.newProfile}</h1>
      </header>
      <ProfileForm
        initial={{ name: "", kcal_target: "2000", protein_target: "100", fiber_target: "25", notes: "", conditions: [] }}
        conditions={listConditions().map((c) => ({ id: c.id, label: displayName(c, lang) }))}
      />
    </div>
  );
}
