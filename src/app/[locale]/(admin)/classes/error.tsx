"use client";

import { useParams } from "next/navigation";
import { catalogCopy } from "@/lib/i18n/catalog";

export default function ErrorPage({ reset }: { reset: () => void }) {
  const { locale } = useParams();
  const copy = catalogCopy[locale === "ur" ? "ur" : "en"];
  return <section className="catalog-workspace">
    <p role="alert">{copy.unavailable}</p>
    <button type="button" onClick={reset}>{copy.tryAgain}</button>
  </section>;
}
