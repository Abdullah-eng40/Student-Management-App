"use client";

import { useRef } from "react";

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export function TransferCertificate({ studentName, fromClass, toClass, effectiveDate }: {
  studentName: string; fromClass: string; toClass: string; effectiveDate: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className="admissions-button" onClick={() => dialog.current?.showModal()}>Preview transfer certificate</button>
      <dialog ref={dialog} aria-labelledby="transfer-title" className="admissions-certificate">
        <h2 id="transfer-title">Transfer certificate</h2>
        <p>{studentName}</p>
        <dl>
          <dt>Previous class</dt><dd>{fromClass}</dd>
          <dt>Destination class</dt><dd>{toClass}</dd>
        </dl>
        <p>Effective date {dateFormat.format(new Date(effectiveDate))}</p>
        <div className="admissions-controls print:hidden">
          <button type="button" className="admissions-button" onClick={() => window.print()}>Print</button>
          <form method="dialog"><button type="submit">Close</button></form>
        </div>
      </dialog>
    </>
  );
}
