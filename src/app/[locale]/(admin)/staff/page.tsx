import { CatalogWorkspace } from "@/components/classes-calendar/catalog-workspace";
import { readLocale, type LocaleProps } from "@/lib/i18n/locale-params";
import { requirePageActor } from "@/lib/server/session";

export default async function StaffPage({ params, searchParams }: LocaleProps & { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const locale = await readLocale(params);
  const actor = await requirePageActor(locale, "catalog");
  return <CatalogWorkspace actor={actor} locale={locale} section="staff" search={await searchParams} />;
}
