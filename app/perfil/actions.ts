"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { fmt } from "@/lib/i18n";
import { getDict } from "@/lib/lang";
import { getActiveProfile, getProfile, PROFILE_COOKIE } from "@/lib/profile";
import { deleteProfileData } from "@/lib/queries";

export type FormState = { error?: string; values?: Record<string, string | string[]> };

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const ONE_YEAR = 60 * 60 * 24 * 365;

async function setActive(id: number) {
  (await cookies()).set(PROFILE_COOKIE, String(id), { path: "/", maxAge: ONE_YEAR, sameSite: "lax", httpOnly: true });
}

export async function switchProfileAction(id: number) {
  if (!getProfile(id)) return;
  await setActive(id);
  revalidatePath("/", "layout");
}

function intIn(v: string, min: number, max: number): number | null {
  const n = Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
}

export async function saveProfileAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const { t } = await getDict();
  const id = str(fd, "id") ? Number(str(fd, "id")) : null;
  const values = Object.fromEntries(["name", "kcal_target", "protein_target", "fiber_target", "notes", "new_condition"].map((k) => [k, str(fd, k)]));
  const conditions = fd.getAll("conditions").map(Number).filter(Boolean);
  const back = { values: { ...values, conditions: conditions.map(String) } };

  if (!values.name || values.name.length > 60) return { error: t.errProfileName, ...back };
  const kcal = intIn(values.kcal_target, 500, 10000);
  const protein = intIn(values.protein_target, 0, 1000);
  const fiber = intIn(values.fiber_target, 0, 200);
  if (kcal === null || protein === null || fiber === null) return { error: t.errProfileTargets, ...back };
  const clash = db.prepare(`SELECT id FROM profiles WHERE name = ? COLLATE NOCASE AND id IS NOT ?`).get(values.name, id);
  if (clash) return { error: t.errProfileExists, ...back };

  const newId = db.transaction(() => {
    let pid = id;
    if (pid === null) {
      pid = Number(
        db.prepare(`INSERT INTO profiles (name, kcal_target, protein_target, fiber_target, notes, created_at) VALUES (?, ?, ?, ?, ?, ?)`)
          .run(values.name, kcal, protein, fiber, values.notes, Date.now()).lastInsertRowid,
      );
    } else {
      db.prepare(`UPDATE profiles SET name=?, kcal_target=?, protein_target=?, fiber_target=?, notes=? WHERE id=?`)
        .run(values.name, kcal, protein, fiber, values.notes, pid);
    }
    if (values.new_condition) {
      const existing = db.prepare(`SELECT id FROM conditions WHERE name_es = ? COLLATE NOCASE OR name_en = ? COLLATE NOCASE`)
        .get(values.new_condition, values.new_condition) as { id: number } | undefined;
      conditions.push(
        existing?.id ??
          Number(db.prepare(`INSERT INTO conditions (name_es, name_en) VALUES (?, ?)`).run(values.new_condition, values.new_condition).lastInsertRowid),
      );
    }
    db.prepare(`DELETE FROM profile_conditions WHERE profile_id = ?`).run(pid);
    const ins = db.prepare(`INSERT OR IGNORE INTO profile_conditions (profile_id, condition_id) SELECT ?, id FROM conditions WHERE id = ?`);
    for (const c of conditions) ins.run(pid, c);
    return pid;
  })();

  if (id === null) await setActive(newId); // a new profile becomes the active one
  revalidatePath("/", "layout");
  redirect("/perfil");
}

export async function deleteProfileAction(id: number): Promise<{ error?: string }> {
  const { t } = await getDict();
  const n = (db.prepare(`SELECT COUNT(*) AS n FROM profiles`).get() as { n: number }).n;
  if (n <= 1) return { error: t.errLastProfile };
  const active = await getActiveProfile();
  deleteProfileData(id);
  if (active.id === id) (await cookies()).delete(PROFILE_COOKIE);
  revalidatePath("/", "layout");
  redirect("/perfil");
}

// ---------- Medical limits ----------

const KINDS = ["tag", "fiber_min_daily", "fiber_low_serving", "fiber_high_serving"] as const;
const LEVELS = ["avoid", "limit", "favor"] as const;

function optNum(v: string): number | null {
  if (v === "") return null;
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? n : NaN;
}

export async function saveLimitAction(_prev: FormState, fd: FormData): Promise<FormState> {
  const { t } = await getDict();
  const id = str(fd, "id") ? Number(str(fd, "id")) : null;
  const values = Object.fromEntries(
    ["profile_id", "condition_id", "kind", "tag", "level", "amount", "message_es", "message_en", "source_title", "source_url", "is_estimate"].map(
      (k) => [k, str(fd, k)],
    ),
  );
  const back = { values };
  const profileId = Number(values.profile_id);
  if (!getProfile(profileId)) return { error: t.errProfileGone, ...back };
  const kind = KINDS.find((k) => k === values.kind);
  const level = LEVELS.find((l) => l === values.level);
  if (!kind || !level) return { error: t.errLimitKind, ...back };
  if (kind === "tag" && !db.prepare(`SELECT 1 FROM tags WHERE code = ?`).get(values.tag)) return { error: t.errLimitTag, ...back };
  const amount = optNum(values.amount);
  if (Number.isNaN(amount)) return { error: fmt(t.errNumber, { label: t.limitAmount }), ...back };
  if (kind !== "tag" && amount === null) return { error: t.errLimitAmountRequired, ...back };
  if (!values.message_es && !values.message_en) return { error: t.errLimitMessage, ...back };
  if (values.source_url && !/^https?:\/\//.test(values.source_url)) return { error: t.errLimitUrl, ...back };
  const conditionId = values.condition_id ? Number(values.condition_id) : null;

  const row = {
    profile_id: profileId,
    condition_id: conditionId && db.prepare(`SELECT 1 FROM conditions WHERE id = ?`).get(conditionId) ? conditionId : null,
    kind,
    tag: kind === "tag" ? values.tag : null,
    level,
    threshold: kind === "fiber_low_serving" || kind === "fiber_high_serving" ? amount : null,
    min_g_day: kind === "fiber_min_daily" ? amount : null,
    max_g_serving: kind === "tag" ? amount : null,
    message_es: values.message_es,
    message_en: values.message_en,
    source_title: values.source_title,
    source_url: values.source_url,
    is_estimate: values.is_estimate ? 1 : 0,
  };
  if (id === null) {
    db.prepare(`INSERT INTO medical_limits (profile_id, condition_id, kind, tag, level, threshold, min_g_day, max_g_serving, message_es, message_en,
                  source_title, source_url, is_estimate)
                VALUES (@profile_id, @condition_id, @kind, @tag, @level, @threshold, @min_g_day, @max_g_serving, @message_es, @message_en,
                  @source_title, @source_url, @is_estimate)`).run(row);
  } else {
    db.prepare(`UPDATE medical_limits SET profile_id=@profile_id, condition_id=@condition_id, kind=@kind, tag=@tag, level=@level,
                  threshold=@threshold, min_g_day=@min_g_day, max_g_serving=@max_g_serving, message_es=@message_es, message_en=@message_en,
                  source_title=@source_title, source_url=@source_url, is_estimate=@is_estimate WHERE id=@id`).run({ ...row, id });
  }
  revalidatePath("/", "layout");
  redirect("/perfil#limites");
}

export async function deleteLimitAction(id: number): Promise<{ error?: string }> {
  db.prepare(`DELETE FROM medical_limits WHERE id = ?`).run(id);
  revalidatePath("/", "layout");
  redirect("/perfil#limites");
}
