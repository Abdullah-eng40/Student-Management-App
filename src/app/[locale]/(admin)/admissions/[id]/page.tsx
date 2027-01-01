import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { nextIntakeStatuses } from "@/lib/admissions-status";
import { admissionsCopy, admissionStatus, admissionLetter } from "@/lib/i18n/admissions";
import { ConvertApplication } from "@/components/admissions/convert-application";
import { IntakeForm } from "@/components/admissions/intake-form";
import { IntakeFieldValues, IntakeOwnerForm } from "@/components/admissions/detail-controls";
import { PrintableDocument } from "@/components/admissions/printable-document";
import { AdmissionDocuments } from "@/components/admissions/admission-documents";
import { listAdmissionFiles } from "@/lib/server/admission-files";
import { privateAdmissionStorageConfigured } from "@/lib/supabase/server";
import { readLocale } from "@/lib/i18n/locale-params";
import { intakeSettings, readApplication } from "@/lib/server/admissions-data";
import { requirePageActor } from "@/lib/server/session";

export default async function ApplicationPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const locale = await readLocale(params);
  const copy = admissionsCopy(locale);
  const actor = await requirePageActor(locale);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const application = await readApplication(actor, id);
  if (!application) notFound();
  const statuses = nextIntakeStatuses(application.status, actor.can_approve);
  const [settings, documents] = await Promise.all([intakeSettings(actor), listAdmissionFiles(actor, id)]);
  const ownerLabel = settings.owners.find((owner) => owner.id === application.ownerId)?.label;
  const editable = !["accepted", "admitted", "rejected", "withdrawn"].includes(application.status);

  return (
    <section className="admissions-flow">
      <Link className="admissions-link" href={`/${locale}/admissions`}>{copy.admissions}</Link>
      <h1><bdi>{application.name}</bdi></h1>
      <p>{admissionStatus(locale, application.status)} · <bdi>{application.className}</bdi> · <bdi>{application.yearName}</bdi></p>
      {application.source && <p>{copy.intakeSource}: <bdi>{application.source}</bdi></p>}
      {ownerLabel && !actor.can_approve && <p>{copy.intakeOwner}: <bdi>{ownerLabel}</bdi></p>}
      {actor.can_approve && <IntakeOwnerForm locale={locale} applicationId={id} ownerId={application.ownerId} owners={settings.owners} />}
      {settings.fields.length > 0 && (
        <section aria-labelledby="required-intake-fields">
          <h2 id="required-intake-fields">{copy.requiredFields}</h2>
          {editable ? <IntakeFieldValues locale={locale} applicationId={id} fields={settings.fields} values={application.fields} /> : (
            <dl>{settings.fields.map((field) => (
              <div key={field.id}><dt>{field.label}</dt><dd><bdi>{application.fields[field.id] || copy.notRecorded}</bdi></dd></div>
            ))}</dl>
          )}
        </section>
      )}
      {application.possibleMatches.length > 0 && (
        <section aria-labelledby="possible-intake-matches">
          <h2 id="possible-intake-matches">{copy.possibleDuplicates}</h2>
          <ul>{application.possibleMatches.map((match, index) => (
            <li key={match.id}><Link className="admissions-link"
              href={`/${locale}/${match.kind === "student" ? "students" : "admissions"}/${match.id}`}>
              {match.kind === "student" ? copy.studentMatch : copy.applicationMatch} {index + 1}
            </Link></li>
          ))}</ul>
        </section>
      )}
      <AdmissionDocuments locale={locale} applicationId={id} documents={documents} editable={editable} configured={privateAdmissionStorageConfigured()} />
      {statuses.length > 0 && <IntakeForm key={application.status} locale={locale} mode="transition" applicationId={id} statuses={statuses} />}
      {actor.can_approve && application.status === "accepted" && <ConvertApplication locale={locale} applicationId={id} />}
      {application.studentId && <Link className="admissions-link" href={`/${locale}/students/${application.studentId}`}>{copy.studentRecord}</Link>}
      {application.status === "admitted" && application.admissionNo && (
        <PrintableDocument locale={locale} title={copy.admissionConfirmation} button={copy.previewAdmission}>
          <p>{application.schoolName}</p>
          <p>{admissionLetter(locale, application.name, application.className, application.yearName)}</p>
          <dl><dt>{copy.admissionNo}</dt><dd><bdi>{application.admissionNo}</bdi></dd></dl>
        </PrintableDocument>
      )}
      <section aria-labelledby="intake-status-history">
        <h2 id="intake-status-history">{copy.history}</h2>
        {application.history.length === 0 ? <p>{copy.noHistory}</p> : (
          <ol className="admissions-list">
            {application.history.map((event) => (
              <li key={event.sequence}><span>{admissionStatus(locale, event.status)}</span>
                {" · "}<time dateTime={event.recordedAt.toISOString()}>
                  {event.recordedAt.toLocaleString(locale === "ur" ? "ur-PK" : "en-GB", { timeZone: "Asia/Karachi", dateStyle: "medium", timeStyle: "short" })}
                </time>
              </li>
            ))}
          </ol>
        )}
      </section>
    </section>
  );
}
