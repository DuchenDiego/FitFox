import Link from "next/link";
import LimitForm from "@/components/LimitForm";
import { getDict } from "@/lib/lang";
import { limitFormOptions } from "@/lib/limitForm";
import { getActiveProfile, getProfileConditions } from "@/lib/profile";

export const dynamic = "force-dynamic";

export default async function NewLimitPage({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const { p } = await searchParams;
  const { lang, t } = await getDict();
  const active = await getActiveProfile();
  const profileId = p && /^\d+$/.test(p) ? p : String(active.id);
  const cond = getProfileConditions(Number(profileId))[0];
  return (
    <div className="space-y-5">
      <header>
        <Link href="/perfil#limites" className="text-sm text-stone-500">← {t.medicalLimitsTitle}</Link>
        <h1 className="text-2xl font-bold">{t.newLimit}</h1>
      </header>
      <LimitForm
        initial={{
          profile_id: profileId, condition_id: cond ? String(cond.id) : "", kind: "tag", tag: "", level: "limit", amount: "",
          message_es: "", message_en: "", source_title: "", source_url: "", is_estimate: "",
        }}
        {...limitFormOptions(lang)}
      />
    </div>
  );
}
