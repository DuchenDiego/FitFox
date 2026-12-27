import ManualForm from "@/components/ManualForm";
import { getDict } from "@/lib/lang";

export const dynamic = "force-dynamic";

export default async function AddPage() {
  const { t } = await getDict();
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold">{t.manualTitle}</h1>
        <p className="text-sm text-stone-500">{t.manualSub}</p>
      </header>
      <ManualForm />
    </div>
  );
}
