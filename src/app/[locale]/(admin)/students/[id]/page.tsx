import { notFound } from "next/navigation";
import { z } from "zod";
import { readLocale } from "@/lib/i18n/locale-params";
import { requirePageActor } from "@/lib/server/session";
import { readStudent, readTransfer } from "@/lib/server/admissions-data";
import { TransferCertificate } from "@/components/admissions/transfer-certificate";
import { PrintableDocument } from "@/components/admissions/printable-document";
import { WithdrawalForm } from "@/components/admissions/detail-controls";
import { readWithdrawal } from "@/lib/server/withdrawals";

const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export default async function StudentPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const locale = await readLocale(params);
  const actor = await requirePageActor(locale);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const student = await readStudent(actor, id);
  if (!student) notFound();
  const [transfer, withdrawal] = await Promise.all([readTransfer(actor, id), readWithdrawal(actor, id)]);

  return (
    <section className="admissions-flow" lang="en">
      <h1>{student.name}</h1>
      <p>Admission number <bdi>{student.admissionNo}</bdi></p>
      {transfer && <TransferCertificate studentName={student.name} {...transfer} />}
      {actor.can_approve && student.status === "active" && <WithdrawalForm studentId={student.id} />}
      {withdrawal && (
        <PrintableDocument title="Withdrawal certificate" button="Preview withdrawal certificate">
          <p>{withdrawal.schoolName}</p>
          <p>{student.name}</p>
          <dl>
            <dt>Admission number</dt><dd><bdi>{student.admissionNo}</bdi></dd>
            <dt>Last class</dt><dd>{withdrawal.className}</dd>
            <dt>Effective date</dt><dd>{dateFormat.format(new Date(withdrawal.effectiveDate))}</dd>
            <dt>Reason</dt><dd>{withdrawal.reason}</dd>
          </dl>
        </PrintableDocument>
      )}
    </section>
  );
}
