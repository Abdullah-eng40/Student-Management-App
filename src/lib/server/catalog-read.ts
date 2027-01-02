import "server-only";
import type { PoolClient } from "pg";
import { catalogList, isAssignmentActive, type CatalogPage, type CatalogQuery, type CatalogRecord,
  type CatalogResource, type SchoolDay } from "@/lib/classes-calendar/contracts";
import { missingRecord } from "./admissions-api";
import { inScope, HttpError, type Actor } from "./database";
import { requireCapability } from "./session";

const archived = "r.id, r.version, r.archived_at";
const named = archived + ", r.name";
const dates = ", r.starts_on::text, r.ends_on::text";
const activeAssignment = `a.archived_at is null and s.active and s.archived_at is null
  and $3::date between a.starts_on and coalesce(a.ends_on, cy.ends_on) and $3::date <= cy.ends_on`;
const schoolScope = `r.school_id=$1 and r.campus_id=$2`;
const definitions = {
  years: { table: "academic_years", projection: named + dates },
  terms: { table: "academic_terms", projection: named + dates + ", r.year_id, parent.name as parent_name",
    joins: "join school_admin.academic_years parent on parent.id=r.year_id" },
  classes: {
    table: "classes",
    projection: named + `, r.year_id, cy.name as parent_name,
      (select count(*)::int from school_admin.enrollments e
       join school_admin.students st on (st.school_id,st.campus_id,st.id)=(e.school_id,e.campus_id,e.student_id)
       where e.class_id=r.id and e.school_id=r.school_id and e.campus_id=r.campus_id and st.status='active'
         and e.effective_from <= $3::date and (e.effective_to is null or e.effective_to >= $3::date)
         and $3::date between cy.starts_on and cy.ends_on) as active_students,
      (select count(*)::int from school_admin.staff_assignments a join school_admin.staff s on s.id=a.staff_id
       where a.class_id=r.id and a.school_id=r.school_id and a.campus_id=r.campus_id and ` + activeAssignment + ") as active_assignments",
    joins: "join school_admin.academic_years cy on cy.id=r.year_id",
  },
  sections: { table: "sections", projection: named + ", r.class_id, parent.name as parent_name",
    joins: "join school_admin.classes parent on parent.id=r.class_id" },
  subjects: { table: "subjects", projection: named },
  staff: { table: "staff", projection: named + ", r.employee_no, r.active, r.availability" },
  assignments: { table: "staff_assignments", projection: archived + dates + `, r.class_id, r.staff_id, r.section_id, r.subject_id,
    r.is_primary, c.name as class_name, s.name as staff_name, (s.active and s.archived_at is null) as staff_active,
    cy.ends_on::text as academic_ends_on`,
    joins: `join school_admin.staff s on s.id=r.staff_id
      join school_admin.classes c on c.id=r.class_id join school_admin.academic_years cy on cy.id=c.year_id` },
  calendar: { table: "calendar_days", projection: named + ', r.day::text as "date", r.is_working' },
} satisfies Record<CatalogResource, { table: string; projection: string; joins?: string }>;

export function catalogTable(resource: CatalogResource) {
  return definitions[resource].table;
}

export function parseCatalogQuery(url: URL) {
  const parsed = catalogList.safeParse(Object.fromEntries(url.searchParams));
  if (!parsed.success) throw new HttpError(400, "INVALID_REQUEST", "Check the catalog filters.");
  return parsed.data;
}

type CatalogRow = CatalogRecord & { academic_ends_on?: string };
export async function readCatalogRows(connection: PoolClient, actor: Actor, resource: CatalogResource,
  query: CatalogQuery, date: string): Promise<CatalogPage> {
  // All identifiers and joins come from fixed declarations, never query parameters.
  const definition = definitions[resource];
  const values: (string | number)[] = [actor.school_id, actor.campus_id, date];
  const filters = [schoolScope, "$3::date is not null"];
  const filter = (column: string, value?: string, op = "=") => {
    if (value !== undefined) filters.push("r." + column + op + "$" + values.push(value));
  };
  filter("id", query.id);
  filter("id", query.after, ">");
  if (resource === "classes" || resource === "terms") filter("year_id", query.yearId);
  if (resource === "sections" || resource === "assignments") filter("class_id", query.classId);
  if (resource === "assignments") filter("staff_id", query.staffId);
  if (resource === "calendar") filter("day", query.date);
  if (!query.id && query.includeArchived !== "true" && resource !== "assignments") filters.push("r.archived_at is null");
  const limit = values.push(query.id ? 1 : query.limit + 1);
  const { rows } = await connection.query<CatalogRow>(
    `select ${definition.projection} from school_admin.${definition.table} r
    ${"joins" in definition ? definition.joins : ""}
    where ${filters.join(" and ")} order by r.id limit $${limit}`, values,
  );
  const items = rows.slice(0, query.limit).map(({ academic_ends_on, ...row }) => {
    if (resource !== "assignments") return row;
    const active = !!row.starts_on && !!academic_ends_on && date <= academic_ends_on
      && isAssignmentActive({ starts_on: row.starts_on, ends_on: row.ends_on ?? null,
        archived_at: row.archived_at, staff_active: row.staff_active ?? false }, date);
    return { ...row, active };
  });
  return { items, next: rows.length > query.limit ? items.at(-1)?.id ?? null : null };
}

export async function currentSchoolDay(connection: PoolClient, actor: Actor, selected?: string): Promise<SchoolDay> {
  const { rows: [scope] } = await connection.query<Omit<SchoolDay, "date" | "working" | "override">>(
    `select s.timezone, (now() at time zone s.timezone)::date::text as today,
      coalesce(cs.class_label,'class') as class_label, cs.working_weekdays, coalesce(cs.version,0) as version
      from school_admin.schools s left join school_admin.catalog_settings cs on cs.school_id=s.id
      where s.id=$1`, [actor.school_id],
  );
  if (!scope) return missingRecord();
  const date = selected ?? scope.today;
  const { items } = await readCatalogRows(connection, actor, "calendar", { limit: 1, date }, date);
  const override = items[0] ?? null;
  const weekday = new Date(date + "T00:00:00Z").getUTCDay();
  return { ...scope, date, override, working: override?.is_working ?? scope.working_weekdays?.includes(weekday) ?? null };
}

export function listCatalog(actor: Actor, resource: CatalogResource, query: CatalogQuery): Promise<CatalogPage> {
  requireCapability(actor, "catalog");
  return inScope(actor, async (connection) => {
    const { today } = await currentSchoolDay(connection, actor);
    return readCatalogRows(connection, actor, resource, query, query.asOf ?? today);
  });
}

export function getSchoolDay(actor: Actor, selected?: string) {
  requireCapability(actor, "catalog");
  return inScope(actor, connection => currentSchoolDay(connection, actor, selected));
}

export async function getCatalogRecord(actor: Actor, resource: CatalogResource, query: CatalogQuery): Promise<CatalogRecord> {
  requireCapability(actor, "catalog");
  return inScope(actor, async (connection) => {
    const { today } = await currentSchoolDay(connection, actor);
    const { items: [row] } = await readCatalogRows(connection, actor, resource, query, query.asOf ?? today);
    if (!row) return missingRecord();
    if (resource !== "classes" || query.history !== "true") return row;
    requireCapability(actor, "student-records");
    const { rows: history } = await connection.query<NonNullable<CatalogRecord["history"]>[number]>(
      `select id, student_id, effective_from::text,effective_to::text
        from school_admin.enrollments where class_id=$1 and school_id=$2 and campus_id=$3
        order by effective_from desc,id limit 100`, [row.id, actor.school_id, actor.campus_id],
    );
    return { ...row, history };
  });
}
