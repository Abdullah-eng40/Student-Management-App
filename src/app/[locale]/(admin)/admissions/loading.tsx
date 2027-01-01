"use client";
import { useParams } from "next/navigation";
import { admissionsCopy } from "@/lib/i18n/admissions";
import { isLocale } from "@/lib/i18n/routing";

export default function Loading() {
  const { locale } = useParams<{ locale: string }>();
  return <p role="status">{admissionsCopy(isLocale(locale) ? locale : "en").loading}</p>;
}
