import { getActiveProfile } from "@/lib/profile";
import { getAllEntriesForExport } from "@/lib/queries";
import { localDay } from "@/lib/day";

export const dynamic = "force-dynamic";

function cell(v: unknown): string {
  if (v === null || v === undefined) return "";
  const s = String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET() {
  const profile = await getActiveProfile();
  const rows = getAllEntriesForExport(profile.id);
  const header = ["date", "time", "meal_id", "source", "entry_id", "name", "grams", "kcal", "protein_g", "carbs_g", "fat_g", "fiber_g", "confidence", "model", "meal_notes"];
  const lines = [header.join(",")];
  for (const r of rows) {
    const t = new Date(r.created_at);
    const time = `${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}`;
    lines.push(
      [r.day, time, r.meal_id, r.source, r.entry_id, r.name, r.grams, r.kcal, r.protein_g, r.carbs_g, r.fat_g, r.fiber_g, r.confidence, r.model, r.notes]
        .map(cell)
        .join(","),
    );
  }
  return new Response(lines.join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="food-log-${profile.name.replace(/[^A-Za-z0-9_-]+/g, "_") || "profile"}-${localDay()}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
