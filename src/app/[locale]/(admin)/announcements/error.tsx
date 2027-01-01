"use client";

import { useParams } from "next/navigation";
import { noticeCopy } from "@/lib/i18n/announcements";
import { isLocale } from "@/lib/i18n/routing";

export default function NoticeError({ reset }: { reset: () => void }) {
  const { locale } = useParams<{ locale: string }>();
  const copy = noticeCopy[isLocale(locale) ? locale : "en"];
  return <section className="admissions-flow"><p role="alert">{copy.loadError}</p>
    <button type="button" className="admissions-button self-start" onClick={reset}>{copy.refresh}</button>
  </section>;
}
