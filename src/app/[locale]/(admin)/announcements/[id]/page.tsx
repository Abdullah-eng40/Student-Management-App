import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { NoticeAttachment } from "@/components/admissions/admission-documents";
import { NoticeApproval, NoticeDraft } from "@/components/announcements/notice-controls";
import { noticeCopy } from "@/lib/i18n/announcements";
import { readLocale } from "@/lib/i18n/locale-params";
import { listNoticeFiles } from "@/lib/server/admission-files";
import { noticeClassName, noticeClasses, noticeRetentionDays, readNotice } from "@/lib/server/announcements";
import { HttpError } from "@/lib/server/database";
import { requirePageActor } from "@/lib/server/session";
import { privateAdmissionStorageConfigured } from "@/lib/supabase/server";

export default async function NoticePage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const locale = await readLocale(params);
  const actor = await requirePageActor(locale, "announcements");
  const id = z.uuid().safeParse((await params).id).data;
  if (!id) notFound();
  const notice = await readNotice(actor, id).catch((error: unknown) => {
    if (error instanceof HttpError && error.status === 404) notFound();
    throw error;
  });
  const ownCampus = notice.campusId === actor.campus_id;
  const canChange = ownCampus && (notice.audience !== "school" || actor.role === "owner");
  const draft = canChange && notice.status === "draft";
  const [files, classes, className] = await Promise.all([listNoticeFiles(actor, id), draft ? noticeClasses(actor) : [], notice.classId ? noticeClassName(actor, notice.classId) : null]);
  const copy = noticeCopy[locale];
  const format = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });
  return <div className="admissions-flow notice-workspace">
    <Link className="admissions-link" href={`/${locale}/announcements`}>{copy.back}</Link>
    <h1><bdi>{notice.title}</bdi></h1>
    <section className="notice-group" aria-labelledby="notice-preview">
      <h2 id="notice-preview">{copy.review}</h2>
      <p>{copy.statuses[notice.status]} · {copy[notice.audience]}{className && <>: <bdi>{className}</bdi></>}</p>
      <p className="notice-description" dir="auto">{notice.description}</p>
      <p>{copy.expiresOn} <time dateTime={notice.expiresAt}><bdi>{format.format(new Date(notice.expiresAt))} UTC</bdi></time></p>
      {notice.publishAt && <p>{copy.publishOn} <time dateTime={notice.publishAt}><bdi>{format.format(new Date(notice.publishAt))} UTC</bdi></time></p>}
    </section>
    {draft && <details><summary>{copy.update}</summary>
      <NoticeDraft key={notice.version} locale={locale} campusId={actor.campus_id} schoolWide={actor.role === "owner"} classes={classes} current={notice} />
    </details>}
    <NoticeAttachment locale={locale} noticeId={id} documents={files} editable={draft} configured={privateAdmissionStorageConfigured()} />
    {canChange && actor.can_approve && <NoticeApproval locale={locale} notice={notice} />}
    {ownCampus && actor.can_approve && noticeRetentionDays() && <a className="admissions-link"
      href={`/api/v1/notices?view=export&noticeId=${id}`} download="notice-log.json">{copy.export}</a>}
  </div>;
}
