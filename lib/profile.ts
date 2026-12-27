import "server-only";
import { cookies } from "next/headers";
import { db } from "./db";

export const PROFILE_COOKIE = "fitfox_profile";

export type Profile = {
  id: number;
  name: string;
  kcal_target: number;
  protein_target: number;
  fiber_target: number;
  notes: string;
  created_at: number;
};

export type Condition = { id: number; code: string | null; name_es: string; name_en: string; description_es: string; description_en: string };

export type LimitKind = "tag" | "fiber_min_daily" | "fiber_low_serving" | "fiber_high_serving";
export type LimitLevel = "avoid" | "limit" | "favor";

export type MedicalLimit = {
  id: number;
  profile_id: number;
  condition_id: number | null;
  kind: LimitKind;
  tag: string | null;
  level: LimitLevel;
  threshold: number | null;
  min_g_day: number | null;
  max_g_serving: number | null;
  message_es: string;
  message_en: string;
  source_title: string;
  source_url: string;
  is_estimate: number;
};

export function listProfiles(): Profile[] {
  return db.prepare(`SELECT * FROM profiles ORDER BY name COLLATE NOCASE`).all() as Profile[];
}

export function getProfile(id: number): Profile | null {
  return (db.prepare(`SELECT * FROM profiles WHERE id = ?`).get(id) as Profile | undefined) ?? null;
}

/** The profile chosen with the switcher (cookie), or the oldest one. There is always at least one. */
export async function getActiveProfile(): Promise<Profile> {
  const raw = (await cookies()).get(PROFILE_COOKIE)?.value;
  const chosen = raw && /^\d+$/.test(raw) ? getProfile(Number(raw)) : null;
  return chosen ?? (db.prepare(`SELECT * FROM profiles ORDER BY id LIMIT 1`).get() as Profile);
}

export function listConditions(): Condition[] {
  return db.prepare(`SELECT * FROM conditions ORDER BY name_es`).all() as Condition[];
}

export function getProfileConditions(profileId: number): Condition[] {
  return db
    .prepare(`SELECT c.* FROM conditions c JOIN profile_conditions pc ON pc.condition_id = c.id WHERE pc.profile_id = ? ORDER BY c.name_es`)
    .all(profileId) as Condition[];
}

export function getLimits(profileId: number): MedicalLimit[] {
  return db
    .prepare(
      `SELECT * FROM medical_limits WHERE profile_id = ?
        ORDER BY kind <> 'fiber_min_daily', CASE level WHEN 'avoid' THEN 0 WHEN 'limit' THEN 1 ELSE 2 END, id`,
    )
    .all(profileId) as MedicalLimit[];
}

export function getLimit(id: number): MedicalLimit | null {
  return (db.prepare(`SELECT * FROM medical_limits WHERE id = ?`).get(id) as MedicalLimit | undefined) ?? null;
}
