import { notFound } from "next/navigation";
import { isLocale } from "./routing";

export type LocaleProps = { params: Promise<{ locale: string }> };

export async function readLocale(params: LocaleProps["params"]) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return locale;
}
