import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { nextIntakeStatuses, statusLabel } from "@/lib/admissions-status";
import { ConvertApplication } from "@/components/admissions/convert-application";
import { IntakeForm } from "@/components/admissions/intake-form";
import { readLocale } from "@/lib/i18n/locale-params";
import { readApplication } from "@/lib/server/admissions-data";
import { requirePageActor } from "@/lib/server/session";

export default async function ApplicationPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const locale = await readLocale(params);
  const actor = await requirePageActor(locale);
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const application = await readApplication(actor, id);
  if (!application) notFound();
  const statuses = nextIntakeStatuses(application.status, actor.can_approve);

  return (
    <section className="admissions-flow" lang="en">
      <Link className="admissions-link" href={`/${locale}/admissions`}>Admissions</Link>
      <h1>{application.name}</h1>
      <p>{statusLabel(application.status)} · {application.className} · {application.yearName}</p>
      {application.source && <p>Intake source: {application.source}</p>}
      {statuses.length > 0 && <IntakeForm key={application.status} locale={locale} mode="transition" applicationId={id} statuses={statuses} />}
      {actor.can_approve && application.status === "accepted" && <ConvertApplication locale={locale} applicationId={id} />}
      {application.studentId && <Link className="admissions-link" href={`/${locale}/students/${application.studentId}`}>Student record</Link>}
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
