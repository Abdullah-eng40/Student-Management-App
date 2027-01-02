"use client";

import { ChartNoAxesColumn, ClipboardList, GraduationCap, History, House, Megaphone } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Locale } from "@/lib/i18n/routing";
import { tabs, workspace } from "@/lib/i18n/workspace";

const icons = {
  home: House,
  history: History,
  classes: GraduationCap,
  results: ClipboardList,
  announcements: Megaphone,
  summary: ChartNoAxesColumn,
};

export function BottomNavigation({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  const copy = workspace[locale];

  return (
    <nav className="bottom-nav" aria-label={copy.navigation}>
      <ul className="bottom-nav-list">
        {tabs.map(({ id, path }) => {
          const href = `/${locale}${path}`;
          const Icon = icons[id];
          const label = copy.tabs[id];
          const nestedHome = id === "home" && ["/admissions", "/students"].some(segment => pathname === href + segment || pathname.startsWith(href + segment + "/"));
          const nestedClass = id === "classes" && (pathname === `/${locale}/staff` || pathname.startsWith(href + "/"));
          const nestedNotice = id === "announcements" && pathname.startsWith(href + "/");
          const nestedSummary = id === "summary" && (pathname === `/${locale}/settings` || pathname.startsWith(`/${locale}/settings/`));
          return (
            <li key={id}>
              <Link href={href} aria-label={label.label} aria-current={pathname === href ? "page" : nestedHome || nestedSummary || nestedNotice || nestedClass ? "location" : undefined}>
                <Icon size={20} aria-hidden="true" />
                {"short" in label ? (
                  <>
                    <span className="tab-label-short">{label.short}</span>
                    <span className="tab-label-full">{label.label}</span>
                  </>
                ) : <span>{label.label}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
