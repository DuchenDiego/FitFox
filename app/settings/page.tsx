import { redirect } from "next/navigation";

// The root layout reads request headers (language), so this page can't be static.
export const dynamic = "force-dynamic";

// Targets and settings moved to the profile screen.
export default function SettingsPage() {
  redirect("/perfil");
}
