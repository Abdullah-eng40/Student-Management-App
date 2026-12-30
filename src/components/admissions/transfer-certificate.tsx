import { PrintableDocument } from "./printable-document";

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export function TransferCertificate({ studentName, fromClass, toClass, effectiveDate }: {
  studentName: string; fromClass: string; toClass: string; effectiveDate: string;
}) {
  return (
    <PrintableDocument title="Transfer certificate" button="Preview transfer certificate">
        <p>{studentName}</p>
        <dl>
          <dt>Previous class</dt><dd>{fromClass}</dd>
          <dt>Destination class</dt><dd>{toClass}</dd>
        </dl>
        <p>Effective date {dateFormat.format(new Date(effectiveDate))}</p>
    </PrintableDocument>
  );
}
