import Link from "next/link";
import { workspacePage } from "@/components/layout/workspace-page";
import { readLocale, type LocaleProps } from "@/lib/i18n/locale-params";

const Summary = workspacePage("summary");

export default async function SummaryPage({ params }: LocaleProps) {
  const locale = await readLocale(params);
  return (
    <>
      <Summary params={params} />
      <Link className="admissions-link inline-block" href={`/${locale}/settings`} lang="en">Settings</Link>
    </>
  );
}
