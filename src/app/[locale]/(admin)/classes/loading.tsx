"use client";

import { useParams } from "next/navigation";
import { catalogCopy } from "@/lib/i18n/catalog";

export default function Loading() {
  const { locale } = useParams();
  return <p role="status">{catalogCopy[locale === "ur" ? "ur" : "en"].loading}</p>;
}
