"use client";

import { useId, useRef, type ReactNode } from "react";

export function PrintableDocument({ title, button, children }: { title: string; button: string; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  return (
    <>
      <button type="button" className="admissions-button" onClick={() => dialog.current?.showModal()}>{button}</button>
      <dialog ref={dialog} aria-labelledby={heading} className="admissions-certificate">
        <h2 id={heading}>{title}</h2>
        {children}
        <div className="admissions-controls print:hidden">
          <button type="button" className="admissions-button" onClick={() => window.print()}>Print</button>
          <form method="dialog"><button type="submit">Close</button></form>
        </div>
      </dialog>
    </>
  );
}
