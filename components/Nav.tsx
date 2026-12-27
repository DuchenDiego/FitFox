"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Dict } from "@/lib/i18n";
import { useI18n } from "./I18nProvider";

const LINKS: { href: string; label: keyof Dict }[] = [
  { href: "/", label: "navToday" },
  { href: "/cocina", label: "navKitchen" },
  { href: "/history", label: "navHistory" },
  { href: "/perfil", label: "navProfile" },
];

export default function Nav() {
  const path = usePathname();
  const { t } = useI18n();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-stone-800 bg-stone-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <ul className="mx-auto grid max-w-md grid-cols-4">
        {LINKS.map((l) => {
          const active = l.href === "/" ? path === "/" || path === "/add" : path.startsWith(l.href);
          return (
            <li key={l.href}>
              <Link
                href={l.href}
                className={`block py-4 text-center text-sm font-medium ${active ? "text-orange-400" : "text-stone-400"}`}
              >
                {t[l.label]}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
