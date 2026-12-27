import "server-only";
import { listTags } from "./catalog";
import { getDict } from "./lang";
import { getActiveProfile, getLimits } from "./profile";

/** Everything a page needs to show warnings for the active profile. */
export async function getWarnContext() {
  const [{ lang, t }, profile] = await Promise.all([getDict(), getActiveProfile()]);
  return { lang, t, profile, rules: getLimits(profile.id), tags: listTags() };
}
