import Link from "next/link";
import type { Locale } from "@/lib/i18n/routing";
import { catalogCopy } from "@/lib/i18n/catalog";
import { schoolDate, type CatalogQuery, type CatalogRecord, type CatalogResource } from "@/lib/classes-calendar/contracts";
import { permits } from "@/lib/tenancy-permissions";
import { getCatalogRecord, getSchoolDay, listCatalog } from "@/lib/server/catalog-read";
import type { Actor } from "@/lib/server/database";
import { CatalogEditor, CatalogArchive, CalendarPreferences, type Field } from "./catalog-editor";
import { z } from "zod";

type Search = Record<string, string | string[] | undefined>;
type Option = { value: string; label: string };
type PickerValues = Partial<Record<"years" | "classes" | "staff" | "sections" | "subjects", Option[]>>;
type Copy = (typeof catalogCopy)[Locale];
const catalogViews = ["classes", "years", "terms", "sections", "subjects", "calendar"] as const;
const staffViews = ["staff", "assignments"] as const;
const recordId = z.uuid().optional();

function editorFields(resource: CatalogResource, copy: Copy, choices: PickerValues, row?: CatalogRecord, date?: string): Field[] {
  const name: Field = { key: "name", text: copy.name, kind: "text", initial: row?.name };
  const start: Field = { key: "startsOn", text: copy.start, kind: "date", initial: row?.starts_on };
  const end: Field = { key: "endsOn", text: copy.end, kind: "date", initial: row?.ends_on ?? undefined };
  const choice = (key: string, text: string, options?: Option[], optional?: boolean): Field =>
    ({ key, text, kind: "choice", options: options ?? [], optional });
  switch (resource) {
    case "years": return [name, start, end];
    case "terms": return row ? [name, start, end] : [name, choice("yearId", copy.year, choices.years), start, end];
    case "classes": return row ? [name] : [name, choice("yearId", copy.year, choices.years)];
    case "sections": return row ? [name] : [name, choice("classId", copy.class, choices.classes)];
    case "subjects": return [name];
    case "staff": return row ? [name, { key: "active", text: copy.staffStatus, kind: "toggle", initial: row.active }] :
      [name, { key: "employeeNo", text: copy.employeeNo, kind: "text", max: 64 }];
    case "assignments": {
      const dateAndPrimary: Field[] = [{ ...end, optional: true }, {
        key: "isPrimary", text: copy.primary, kind: "toggle", initial: row?.is_primary,
      }];
      return row ? dateAndPrimary : [choice("staffId", copy.teacher, choices.staff), choice("classId", copy.class, choices.classes),
        choice("sectionId", copy.section, choices.sections, true), choice("subjectId", copy.subject, choices.subjects, true),
        start, ...dateAndPrimary];
    }
    case "calendar": {
      const working: Field = { key: "isWorking", text: copy.working, kind: "toggle", initial: row?.is_working };
      return row ? [name, working] : [{ key: "date", text: copy.date, kind: "date", initial: date }, name, working];
    }
  }
}

export async function CatalogWorkspace({ actor, locale, section, search }: {
  actor: Actor; locale: Locale; section: "classes" | "staff"; search: Search;
}) {
  const views: readonly CatalogResource[] = section === "staff" ? staffViews : catalogViews;
  const resource = views.find(view => view === search.view) ?? section;
  const date = schoolDate.safeParse(search.date).data;
  const selected = recordId.safeParse(search.record).data;
  const after = recordId.safeParse(search.after).data;
  const copy = catalogCopy[locale];
  const schoolDay = await getSchoolDay(actor, date);
  const classTitle = schoolDay.class_label === "batch" ? copy.batches : copy.classes;
  const title = section === "staff" ? copy.staff : classTitle;
  const tabTitle = (view: CatalogResource) => view === "classes" ? classTitle : copy[view];
  const query: CatalogQuery = { limit: 20, asOf: schoolDay.date, after, includeArchived: search.archived === "true" ? "true" : undefined };
  const canEdit = resource !== "staff" || permits(actor.role, "catalog:staff-write");
  const authorizedHistory = permits(actor.role, "student-records");
  const detail = selected && resource !== "calendar" ? await getCatalogRecord(actor, resource, {
    id: selected, asOf: schoolDay.date, limit: 1, history: resource === "classes" && authorizedHistory ? "true" : undefined,
  }).catch(error => {
    if (error instanceof Error && "status" in error && error.status === 404) return null;
    throw error;
  }) : null;
  const page = resource === "calendar" ? { items: schoolDay.override ? [schoolDay.override] : [], next: null } :
    detail ? { items: [detail], next: null } : await listCatalog(actor, resource, query);
  const choices: PickerValues = {};
  const choiceTypes = resource === "terms" || resource === "classes" ? ["years"] as const :
    resource === "sections" ? ["classes"] as const :
    resource === "assignments" ? ["classes", "staff", "sections", "subjects"] as const : [];
  if (canEdit && !detail) {
    const pairs = await Promise.all(choiceTypes.map(async type => {
      const { items } = await listCatalog(actor, type, { limit: 100 });
      return [type, items.filter(row => type !== "staff" || row.active).map(row => ({
        value: row.id, label: [row.name ?? row.id, row.parent_name].filter(Boolean).join(" · "),
      }))] as const;
    }));
    for (const [type, options] of pairs) choices[type] = options;
  }
  const base = "/" + locale + "/" + section;
  function href(view: CatalogResource, options: { after?: string; record?: string; archived?: boolean } = {}) {
    const filters = new URLSearchParams({ view, date: schoolDay.date });
    if (options.after) filters.set("after", options.after);
    if (options.record) filters.set("record", options.record);
    if (options.archived === true || (options.archived === undefined && view === resource && query.includeArchived === "true")) {
      filters.set("archived", "true");
    }
    return base + "?" + filters.toString();
  }

  return <div className="catalog-workspace">
    <header><h1>{title}</h1><p>{section === "staff" ? copy.staffDescription : copy.description}</p></header>
    <nav className="catalog-nav" aria-label={section === "staff" ? copy.staffing : copy.catalog}>
      {views.map(view => <Link key={view} href={href(view)} aria-current={view === resource ? "page" : undefined}>{tabTitle(view)}</Link>)}
      <Link href={section === "staff" ? "/" + locale + "/classes" : "/" + locale + "/staff"}>{section === "staff" ? classTitle : copy.staff}</Link>
    </nav>
    <section className="catalog-panel" aria-label={tabTitle(resource)}>
      <div className="catalog-line">
        <h2>{tabTitle(resource)}</h2>
        {(resource === "calendar" || resource === "classes" || resource === "assignments") &&
          <form className="catalog-date" method="get" action={base}>
            <input type="hidden" name="view" value={resource} />
            {detail && <input type="hidden" name="record" value={detail.id} />}
            <label htmlFor="catalog-date">{copy.date}</label>
            <input type="date" dir="ltr" id="catalog-date" name="date" defaultValue={schoolDay.date} required />
            <button type="submit">{copy.view}</button>
          </form>}
      </div>
      {detail && <Link className="catalog-link" href={href(resource)}>{copy.previous}</Link>}
      {resource === "calendar" && <div>
        <p><bdi dir="ltr">{schoolDay.date} · {schoolDay.timezone}</bdi></p>
        <p>{schoolDay.working === null ? copy.unspecified : schoolDay.working ? copy.working : copy.nonWorking}</p>
      </div>}
      {canEdit && !detail && (resource !== "calendar" || !schoolDay.override) &&
        <details className="catalog-create"><summary>{copy.add}</summary>
          <CatalogEditor key={resource + schoolDay.date} resource={resource} locale={locale} fields={editorFields(resource, copy, choices, undefined, schoolDay.date)} />
        </details>}
      {!page.items.length && resource !== "calendar" && <p role="status">{copy.empty}</p>}
      {!!page.items.length && <ul className="catalog-rows">
        {page.items.map(row => <li key={row.id}>
          <div className="catalog-line">
            <h3><bdi>{row.name ?? row.staff_name}</bdi></h3>
            {!detail && (resource === "classes" || resource === "staff") &&
              <Link className="catalog-link" href={href(resource, { record: row.id })}>{copy.details}</Link>}
          </div>
          <div className="catalog-facts">
            {row.employee_no && <span><bdi dir="ltr">{row.employee_no}</bdi></span>}
            {row.parent_name && <span><bdi>{row.parent_name}</bdi></span>}
            {row.class_name && <span><bdi>{row.class_name}</bdi></span>}
            {row.starts_on && <span><bdi dir="ltr">{row.starts_on}{row.ends_on ? " – " + row.ends_on : ""}</bdi></span>}
            {row.archived_at ? <span>{copy.archived}</span> :
              row.active !== undefined && <span>{row.active ? copy.active : copy.historical}</span>}
            {row.is_primary && <span>{copy.primary}</span>}
            {row.active_students !== undefined && <span>{copy.students}: {row.active_students}</span>}
            {row.active_assignments !== undefined && <span>{copy.activeAssignments}: {row.active_assignments}</span>}
          </div>
          {row.availability && row.availability.length > 0 && <div>
            <p>{copy.availability}</p>
            <ul>{row.availability.map(slot => <li key={slot.day + slot.start}>
              {copy.weekdays[slot.day]} <bdi dir="ltr">{slot.start}–{slot.end}</bdi>
            </li>)}</ul>
          </div>}
          {row.history && <div><h4>{copy.enrollmentHistory}</h4>
            {!row.history.length ? <p>{copy.empty}</p> : <ul>
              {row.history.map(enrollment => <li key={enrollment.id}>
                <Link href={"/" + locale + "/students/" + enrollment.student_id}>{copy.studentDirectory}</Link>
                {" · "}<bdi dir="ltr">{enrollment.effective_from}{enrollment.effective_to ? " – " + enrollment.effective_to : ""}</bdi>
              </li>)}
            </ul>}
          </div>}
          {canEdit && !row.archived_at && <div className="catalog-actions">
            <details><summary>{copy.edit}</summary>
              <CatalogEditor key={row.id + "-" + row.version} resource={resource} locale={locale}
                fields={editorFields(resource, copy, choices, row)} record={{ id: row.id, version: row.version }} availability={row.availability} />
            </details>
            <CatalogArchive key={row.id + "-" + row.version} locale={locale} resource={resource} record={{ id: row.id, version: row.version }} />
          </div>}
        </li>)}
      </ul>}
      {!detail && resource !== "calendar" && <div className="catalog-line">
        {after && <Link className="catalog-link" href={href(resource)}>{copy.page}</Link>}
        {page.next && <Link className="catalog-link" href={href(resource, { after: page.next })}>{copy.next}</Link>}
        <Link className="catalog-link" href={href(resource, { archived: query.includeArchived !== "true" })}>
          {query.includeArchived === "true" ? copy.active : copy.archived}
        </Link>
      </div>}
    </section>
    {resource === "calendar" && actor.role === "owner" && <section className="catalog-panel">
      <h2>{copy.settings}</h2>
      <CalendarPreferences key={schoolDay.version} locale={locale} settings={schoolDay} />
    </section>}
  </div>;
}
