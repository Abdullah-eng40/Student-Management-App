"use client";
import { useId, useRef, type ReactNode } from "react";
import type { Locale } from "@/lib/i18n/routing";
import { admissionsCopy } from "@/lib/i18n/admissions";
export function PrintableDocument({ locale, title, button, children }: { locale: Locale; title: string; button: string; children: ReactNode }) {
  const copy = admissionsCopy(locale);
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  return (
    <>
      <button type="button" className="admissions-button" onClick={() => dialog.current?.showModal()}>{button}</button>
      <dialog ref={dialog} aria-labelledby={heading} className="admissions-certificate">
        <h2 id={heading}>{title}</h2>{children}
        <div className="admissions-controls print:hidden">
          <button type="button" className="admissions-button" onClick={() => window.print()}>{copy.print}</button>
          <form method="dialog"><button type="submit">{copy.close}</button></form>
        </div>
      </dialog>
    </>
  );
}
