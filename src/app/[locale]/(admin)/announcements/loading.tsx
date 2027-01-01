"use client";

import { useParams } from "next/navigation";
import { noticeCopy } from "@/lib/i18n/announcements";
import { isLocale } from "@/lib/i18n/routing";

export default function Loading() {
  const { locale } = useParams<{ locale: string }>();
  return <p role="status">{noticeCopy[isLocale(locale) ? locale : "en"].loading}</p>;
}
