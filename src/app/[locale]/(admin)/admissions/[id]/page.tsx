import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { nextIntakeStatuses, statusLabel } from "@/lib/admissions-status";
import { ConvertApplication } from "@/components/admissions/convert-application";
import { IntakeForm } from "@/components/admissions/intake-form";
import { IntakeFieldValues, IntakeOwnerForm } from "@/components/admissions/detail-controls";
import { PrintableDocument } from "@/components/admissions/printable-document";
import { readLocale } from "@/lib/i18n/locale-params";
import { intakeSettings, readApplication } from "@/lib/server/admissions-data";
import { requirePageActor } from "@/lib/server/session";

export default async function ApplicationPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const locale = await readLocale(params);
  const actor = await requirePageActor(locale);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const application = await readApplication(actor, id);
  if (!application) notFound();
  const statuses = nextIntakeStatuses(application.status, actor.can_approve);
  const settings = await intakeSettings(actor);
  const ownerLabel = settings.owners.find((owner) => owner.id === application.ownerId)?.label;
  const editable = !["accepted", "admitted", "rejected", "withdrawn"].includes(application.status);

  return (
    <section className="admissions-flow" lang="en">
      <Link className="admissions-link" href={`/${locale}/admissions`}>Admissions</Link>
      <h1>{application.name}</h1>
      <p>{statusLabel(application.status)} · {application.className} · {application.yearName}</p>
      {application.source && <p>Intake source: {application.source}</p>}
      {ownerLabel && !actor.can_approve && <p>Intake owner: {ownerLabel}</p>}
      {actor.can_approve && <IntakeOwnerForm applicationId={id} ownerId={application.ownerId} owners={settings.owners} />}
      {settings.fields.length > 0 && (
        <section aria-labelledby="required-intake-fields">
          <h2 id="required-intake-fields">Required intake fields</h2>
          {editable ? <IntakeFieldValues applicationId={id} fields={settings.fields} values={application.fields} /> : (
            <dl>{settings.fields.map((field) => (
              <div key={field.id}><dt>{field.label}</dt><dd>{application.fields[field.id] || "Not recorded"}</dd></div>
            ))}</dl>
          )}
        </section>
      )}
      {application.possibleMatches.length > 0 && (
        <section aria-labelledby="possible-intake-matches">
          <h2 id="possible-intake-matches">Possible duplicate records</h2>
          <ul>{application.possibleMatches.map((match, index) => (
            <li key={match.id}><Link className="admissions-link"
              href={`/${locale}/${match.kind === "student" ? "students" : "admissions"}/${match.id}`}>
              {match.kind === "student" ? "Student" : "Application"} match {index + 1}
            </Link></li>
          ))}</ul>
        </section>
      )}
      {statuses.length > 0 && <IntakeForm key={application.status} locale={locale} mode="transition" applicationId={id} statuses={statuses} />}
      {actor.can_approve && application.status === "accepted" && <ConvertApplication locale={locale} applicationId={id} />}
      {application.studentId && <Link className="admissions-link" href={`/${locale}/students/${application.studentId}`}>Student record</Link>}
      {application.status === "admitted" && application.admissionNo && (
        <PrintableDocument title="Admission confirmation" button="Preview admission letter">
          <p>{application.schoolName}</p>
          <p>{application.name} has been admitted to {application.className} for {application.yearName}.</p>
          <dl><dt>Admission number</dt><dd><bdi>{application.admissionNo}</bdi></dd></dl>
        </PrintableDocument>
      )}
      <section aria-labelledby="intake-status-history">
        <h2 id="intake-status-history">Status history</h2>
        {application.history.length === 0 ? <p>No recorded status changes.</p> : (
          <ol className="admissions-list">
            {application.history.map((event) => (
              <li key={event.sequence}><span>{statusLabel(event.status)}</span>
                {" · "}<time dateTime={event.recordedAt.toISOString()}>
                  {event.recordedAt.toLocaleString("en-GB", { timeZone: "Asia/Karachi", dateStyle: "medium", timeStyle: "short" })}
                </time>
              </li>
            ))}
          </ol>
        )}
      </section>
    </section>
  );
}
