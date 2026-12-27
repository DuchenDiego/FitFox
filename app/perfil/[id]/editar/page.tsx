import Link from "next/link";
import { notFound } from "next/navigation";
import ProfileForm from "@/components/ProfileForm";
import { displayName } from "@/lib/catalog";
import { getDict } from "@/lib/lang";
import { getProfile, getProfileConditions, listConditions } from "@/lib/profile";

export const dynamic = "force-dynamic";

export default async function EditProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = /^\d+$/.test(id) ? getProfile(Number(id)) : null;
  if (!p) notFound();
  const { lang, t } = await getDict();
  return (
    <div className="space-y-5">
      <header>
        <Link href="/perfil" className="text-sm text-stone-500">← {t.profileTitle}</Link>
        <h1 className="text-2xl font-bold">{t.editProfile}</h1>
      </header>
      <ProfileForm
        initial={{
          id: p.id,
          name: p.name,
          kcal_target: String(p.kcal_target),
          protein_target: String(p.protein_target),
          fiber_target: String(p.fiber_target),
          notes: p.notes,
          conditions: getProfileConditions(p.id).map((c) => String(c.id)),
        }}
        conditions={listConditions().map((c) => ({ id: c.id, label: displayName(c, lang) }))}
      />
    </div>
  );
}
