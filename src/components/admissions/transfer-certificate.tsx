import { PrintableDocument } from "./printable-document";
import type { Locale } from "@/lib/i18n/routing";
import { admissionsCopy, admissionDate } from "@/lib/i18n/admissions";
export function TransferCertificate({ locale, studentName, fromClass, toClass, effectiveDate }: {
  locale: Locale; studentName: string; fromClass: string; toClass: string; effectiveDate: string;
}) {
  const copy = admissionsCopy(locale);
  return (
    <PrintableDocument locale={locale} title={copy.transferCertificate} button={copy.previewTransfer}>
      <p><bdi>{studentName}</bdi></p>
      <dl>
        <dt>{copy.previousClass}</dt><dd><bdi>{fromClass}</bdi></dd>
        <dt>{copy.destinationClass}</dt><dd><bdi>{toClass}</bdi></dd>
      </dl>
      <p>{copy.effectiveDate} {admissionDate(locale, effectiveDate)}</p>
    </PrintableDocument>
  );
}
