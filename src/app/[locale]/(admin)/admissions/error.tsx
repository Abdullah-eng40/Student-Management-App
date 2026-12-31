"use client";
import { useParams } from "next/navigation";
import { admissionsCopy } from "@/lib/i18n/admissions";
import { isLocale } from "@/lib/i18n/routing";

export default function AdmissionError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { locale } = useParams<{ locale: string }>();
  const copy = admissionsCopy(isLocale(locale) ? locale : "en");
  return <section className="admissions-flow"><p role="alert">{copy.loadFailure}</p><button className="admissions-button self-start" type="button" onClick={reset}>{copy.retry}</button></section>;
}
