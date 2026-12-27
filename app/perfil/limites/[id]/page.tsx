import Link from "next/link";
import { notFound } from "next/navigation";
import LimitForm from "@/components/LimitForm";
import { getDict } from "@/lib/lang";
import { limitFormOptions } from "@/lib/limitForm";
import { getLimit } from "@/lib/profile";

export const dynamic = "force-dynamic";

const s = (v: number | null) => (v === null ? "" : String(v));

export default async function EditLimitPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = /^\d+$/.test(id) ? getLimit(Number(id)) : null;
  if (!r) notFound();
  const { lang, t } = await getDict();
  const amount = r.kind === "tag" ? r.max_g_serving : r.kind === "fiber_min_daily" ? r.min_g_day : r.threshold;
  return (
    <div className="space-y-5">
      <header>
        <Link href="/perfil#limites" className="text-sm text-stone-500">← {t.medicalLimitsTitle}</Link>
        <h1 className="text-2xl font-bold">{t.editLimit}</h1>
      </header>
      <LimitForm
        initial={{
          id: r.id, profile_id: String(r.profile_id), condition_id: s(r.condition_id), kind: r.kind, tag: r.tag ?? "", level: r.level,
          amount: s(amount), message_es: r.message_es, message_en: r.message_en, source_title: r.source_title, source_url: r.source_url,
          is_estimate: r.is_estimate ? "1" : "",
        }}
        {...limitFormOptions(lang)}
      />
    </div>
  );
}
