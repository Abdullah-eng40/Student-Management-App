import { notFound } from "next/navigation";
import { z } from "zod";
import { readLocale } from "@/lib/i18n/locale-params";
import { requirePageActor } from "@/lib/server/session";
import { readStudent, readTransfer } from "@/lib/server/admissions-data";
import { TransferCertificate } from "@/components/admissions/transfer-certificate";
import { PrintableDocument } from "@/components/admissions/printable-document";
import { WithdrawalForm } from "@/components/admissions/detail-controls";
import { readWithdrawal } from "@/lib/server/withdrawals";
import { permits } from "@/lib/tenancy-permissions";

import { admissionsCopy, admissionDate } from "@/lib/i18n/admissions";

export default async function StudentPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const locale = await readLocale(params);
  const copy = admissionsCopy(locale);
  const actor = await requirePageActor(locale, "student-records");
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const student = await readStudent(actor, id);
  if (!student) notFound();
  const admissionAccess = actor.admissions_enabled && permits(actor.role, "admissions");
  const [transfer, withdrawal] = admissionAccess
    ? await Promise.all([readTransfer(actor, id), readWithdrawal(actor, id)])
    : [null, null];

  return (
    <section className="admissions-flow">
      <h1><bdi>{student.name}</bdi></h1>
      <p>{copy.admissionNo} <bdi>{student.admissionNo}</bdi></p>
      {transfer && <TransferCertificate locale={locale} studentName={student.name} {...transfer} />}
      {admissionAccess && actor.can_approve && student.status === "active" && <WithdrawalForm locale={locale} studentId={student.id} />}
      {withdrawal && (
        <PrintableDocument locale={locale} title={copy.withdrawalCertificate} button={copy.previewWithdrawal}>
          <p>{withdrawal.schoolName}</p>
          <p>{student.name}</p>
          <dl>
            <dt>{copy.admissionNo}</dt><dd><bdi>{student.admissionNo}</bdi></dd>
            <dt>{copy.lastClass}</dt><dd>{withdrawal.className}</dd>
            <dt>{copy.effectiveDate}</dt><dd>{admissionDate(locale, withdrawal.effectiveDate)}</dd>
            <dt>{copy.reason}</dt><dd>{withdrawal.reason}</dd>
          </dl>
        </PrintableDocument>
      )}
    </section>
  );
}
