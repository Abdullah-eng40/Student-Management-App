import { notFound } from "next/navigation";
import { z } from "zod";
import { readLocale } from "@/lib/i18n/locale-params";
import { requirePageActor } from "@/lib/server/session";
import { readStudent, readTransfer } from "@/lib/server/admissions-data";
import { TransferCertificate } from "@/components/admissions/transfer-certificate";

export default async function StudentPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const locale = await readLocale(params);
  const actor = await requirePageActor(locale);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const student = await readStudent(actor, id);
  if (!student) notFound();
  const transfer = await readTransfer(actor, id);

  return (
    <section className="admissions-flow" lang="en">
      <h1>{student.name}</h1>
      <p>Admission number <bdi>{student.admissionNo}</bdi></p>
      {transfer && <TransferCertificate studentName={student.name} {...transfer} />}
    </section>
  );
}
