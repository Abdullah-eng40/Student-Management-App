import Link from "next/link";
import { z } from "zod";
import { ActiveNotices } from "@/components/announcements/active-notices";
import { NoticeDraft } from "@/components/announcements/notice-controls";
import { workspacePage } from "@/components/layout/workspace-page";
import { noticeStatuses } from "@/lib/announcements-policy";
import { noticeCopy } from "@/lib/i18n/announcements";
import { readLocale, type LocaleProps } from "@/lib/i18n/locale-params";
import { listNotices, noticeClasses } from "@/lib/server/announcements";
import { announcementsEnabled, requirePageActor } from "@/lib/server/session";
import { offlineSyncEnabled,workspaceScope } from "@/lib/server/offline-sync";
import { OnlineOnly } from "@/components/offline/online-only";

export const dynamic = "force-dynamic";
const UnreleasedNoticePage = workspacePage("announcements");

export default async function AnnouncementsPage({ params, searchParams }: LocaleProps & {
  searchParams: Promise<{ q?: string | string[]; status?: string | string[]; view?: string | string[]; after?: string | string[] }>;
}) {
  if (!announcementsEnabled()) return <UnreleasedNoticePage params={params} />;
  const locale = await readLocale(params);
  const copy = noticeCopy[locale];
  const actor = await requirePageActor(locale, "announcements");
  const query = await searchParams;
  const calendar = query.view === "calendar";
  const search = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const status = calendar ? undefined : z.enum(noticeStatuses).safeParse(query.status).data;
  const after = z.uuid().safeParse(query.after).data;
  const [active, page, classes] = await Promise.all([
    listNotices(actor, { active: true }), listNotices(actor, { search, status, calendar, after }), noticeClasses(actor),
  ]);
  const path = `/${locale}/announcements`;
  const next = new URLSearchParams();
  if (calendar) next.set("view", "calendar");
  if (search) next.set("q", search);
  if (status) next.set("status", status);
  if (page.nextCursor) next.set("after", page.nextCursor);
  const format = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

  return <div className="admissions-flow notice-workspace">
    <h1>{copy.title}</h1>
    <ActiveNotices locale={locale} initial={active.items} offlineScope={offlineSyncEnabled()?workspaceScope(actor):undefined} />
    <OnlineOnly><details>
      <summary>{copy.newNotice}</summary>
      <NoticeDraft locale={locale} campusId={actor.campus_id} schoolWide={actor.role === "owner"} classes={classes} />
    </details>
    <nav className="notice-nav" aria-label={copy.title}>
      <Link className="admissions-link" href={path} aria-current={calendar ? undefined : "page"}>{copy.board}</Link>
      <Link className="admissions-link" href={`${path}?view=calendar`} aria-current={calendar ? "page" : undefined}>{copy.calendar}</Link>
    </nav>
    <form className="admissions-controls" action={path}>
      {calendar && <input type="hidden" name="view" value="calendar" />}
      <label>{copy.search}<input name="q" dir="auto" maxLength={100} defaultValue={search} /></label>
      {!calendar && <label>{copy.status}<select name="status" defaultValue={status ?? ""}>
        <option value="">{copy.allStatuses}</option>
        {noticeStatuses.map(value => <option value={value} key={value}>{copy.statuses[value]}</option>)}
      </select></label>}
      <button type="submit">{copy.search}</button>
    </form>
    {page.items.length === 0 ? <p>{calendar ? copy.emptyCalendar : copy.empty}</p> :
      <ul className="admissions-list">{page.items.map(notice => <li key={notice.id}>
        <h2><Link className="admissions-link" href={`${path}/${notice.id}`}><bdi>{notice.title}</bdi></Link></h2>
        <p>{copy.statuses[notice.status]}{calendar && notice.publishAt && <> · <time dateTime={notice.publishAt}><bdi>{format.format(new Date(notice.publishAt))} UTC</bdi></time></>}</p>
      </li>)}</ul>}
    {page.nextCursor && <Link className="admissions-link" href={`${path}?${next}`}>{copy.next}</Link>}</OnlineOnly>
  </div>;
}
