import { CatalogWorkspace } from "@/components/classes-calendar/catalog-workspace";
import { workspacePage } from "@/components/layout/workspace-page";
import { readLocale, type LocaleProps } from "@/lib/i18n/locale-params";
import { classesCatalogEnabled, requirePageActor } from "@/lib/server/session";

export default async function ClassPage(props: LocaleProps & { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (!classesCatalogEnabled()) return workspacePage("classes")(props);
  const locale = await readLocale(props.params);
  const actor = await requirePageActor(locale, "catalog");
  return <CatalogWorkspace actor={actor} locale={locale} section="classes" search={await props.searchParams} />;
}
