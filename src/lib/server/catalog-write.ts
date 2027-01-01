import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { calendarSettings, catalogCreate, catalogEdit, type CatalogResource, type CatalogPage, type CatalogRecord, type SchoolDay } from "@/lib/classes-calendar/contracts";
import { apiRoute, conflict, missingRecord, readBody, readIdempotencyKey } from "./admissions-api";
import { audit, withReceipt } from "./admissions-data";
import { catalogTable, currentSchoolDay, getCatalogRecord, getSchoolDay, listCatalog, parseCatalogQuery, readCatalogRows } from "./catalog-read";
import { inScope, HttpError, type Actor } from "./database";
import { requireCapability } from "./session";

const placement = {
  years: { name: "name", startsOn: "starts_on", endsOn: "ends_on" },
  terms: { name: "name", yearId: "year_id", startsOn: "starts_on", endsOn: "ends_on" },
  classes: { name: "name", yearId: "year_id" },
  sections: { name: "name", classId: "class_id" },
  subjects: { name: "name" },
  staff: { name: "name", employeeNo: "employee_no", active: "active", availability: "availability" },
  assignments: { classId: "class_id", staffId: "staff_id", sectionId: "section_id", subjectId: "subject_id",
    startsOn: "starts_on", endsOn: "ends_on", isPrimary: "is_primary" },
  calendar: { date: "day", name: "name", isWorking: "is_working" },
} satisfies Record<CatalogResource, Record<string, string>>;

function columns(resource: CatalogResource, input: object): [string, unknown][] {
  const fields = new Map(Object.entries(placement[resource]));
  return Object.entries(input).flatMap(([field, value]) => {
    const dbColumn = fields.get(field);
    if (!dbColumn || value === undefined) return [];
    return [[dbColumn, field === "availability" ? JSON.stringify(value) : value]];
  });
}

async function mapDatabaseError<T>(work: () => Promise<T>) {
  try {
    return await work();
  } catch (error) {
    const code: unknown = error && typeof error === "object" && "code" in error ? error.code : null;
    if (code === "23503") return missingRecord();
    if (code === "23505") return conflict("A record with that name, date or identifier already exists in this scope.");
    if (code === "23514") return conflict("The change conflicts with dependent records, dates or status.");
    if (code === "40P01" || code === "40001") return conflict("Another update finished first. Refresh and retry.");
    if (code === "22007" || code === "22008" || code === "22023") {
      throw new HttpError(400, "INVALID_REQUEST", "Check the submitted calendar date or timezone.");
    }
    if (code === "42501") throw new HttpError(403, "FORBIDDEN", "This role cannot change the requested record.");
    throw error;
  }
}

const createResultHeaders = { "Cache-Control": "private, no-store" };
const editId = z.object({ id: z.uuid(), version: z.number().int().positive(), archived: z.literal(true).optional() });

export function catalogRoute(resource: CatalogResource) {
  const GET = apiRoute<CatalogPage | CatalogRecord | SchoolDay>((request, actor) => {
    const query = parseCatalogQuery(new URL(request.url));
    if (resource === "calendar" && !query.id && !query.after) return getSchoolDay(actor, query.date);
    if (query.id) return getCatalogRecord(actor, resource, query);
    return listCatalog(actor, resource, query);
  }, "catalog");
  const POST = apiRoute(async (request, actor, requestId) => {
    if (resource === "staff") requireCapability(actor, "catalog:staff-write");
    const input = await readBody<z.infer<(typeof catalogCreate)[CatalogResource]>>(request, catalogCreate[resource]);
    const key = readIdempotencyKey(request);
    const operation = "catalog." + resource + ".create";
    const result = await mapDatabaseError(() => inScope(actor, async connection =>
      withReceipt(connection, actor, operation, key, input, async () => {
        const id = randomUUID();
        const entries: [string, unknown][] = [["id", id], ["school_id", actor.school_id], ["campus_id", actor.campus_id],
          ...columns(resource, input)];
        await connection.query(`insert into school_admin.${catalogTable(resource)} (${entries.map(([column]) => column).join(",")})
          values (${entries.map((_, index) => "$" + (index + 1)).join(",")})`, entries.map(([, value]) => value));
        await audit(connection, actor, operation, id, requestId, {});
        const { today } = await currentSchoolDay(connection, actor);
        const { items: [created] } = await readCatalogRows(connection, actor, resource, { id, limit: 1 }, today);
        return created ?? missingRecord();
      })));
    return Response.json({ data: result, meta: { requestId } }, { status: 201, headers: createResultHeaders });
  }, "catalog");
  const PATCH = apiRoute(async (request, actor, requestId) => {
    if (resource === "staff") requireCapability(actor, "catalog:staff-write");
    const input = await readBody<z.infer<(typeof catalogEdit)[CatalogResource]>>(request, catalogEdit[resource]);
    const { id, version, archived } = editId.parse(input);
    const key = readIdempotencyKey(request);
    const operation = "catalog." + resource + (archived ? ".archive" : ".update");
    const changes = columns(resource, input);
    if ((!archived && !changes.length) || (archived && changes.length)) {
      throw new HttpError(400, "INVALID_REQUEST", "Submit one edit or archive operation.");
    }
    return mapDatabaseError(() => inScope(actor, connection =>
      withReceipt(connection, actor, operation, key, input, async () => {
        const table = catalogTable(resource);
        const parameters = [id, actor.school_id, actor.campus_id, version, ...changes.map(([, value]) => value)];
        const set = archived ? "archived_at=now()" : changes.map(([column], index) => column + "=$" + (index + 5)).join(",");
        const result = await connection.query(`update school_admin.${table} set ${set},version=version+1
          where id=$1 and school_id=$2 and campus_id=$3 and version=$4 and archived_at is null returning id`, parameters);
        if (!result.rowCount) {
          const { rowCount } = await connection.query(
            `select id from school_admin.${table} where id=$1 and school_id=$2 and campus_id=$3`, parameters.slice(0, 3),
          );
          return rowCount ? conflict("This record changed. Refresh before editing again.") : missingRecord();
        }
        await audit(connection, actor, operation, id, requestId, { previousVersion: version });
        const { today } = await currentSchoolDay(connection, actor);
        const { items: [updated] } = await readCatalogRows(connection, actor, resource, { id, limit: 1 }, today);
        return updated ?? missingRecord();
      })));
  }, "catalog");
  return { GET, POST, PATCH };
}

export const updateCalendarPreferences = apiRoute(async (request: Request, actor: Actor, requestId: string) => {
  requireCapability(actor, "tenant:manage");
  const input = await readBody(request, calendarSettings);
  const key = readIdempotencyKey(request);
  const operation = "catalog.settings.update";
  return mapDatabaseError(() => inScope(actor, connection =>
    withReceipt(connection, actor, operation, key, input, async () => {
      const { rows: [result] } = await connection.query<{ saved: boolean }>(
        "select school_admin.configure_catalog($1,$2,$3,$4,$5) as saved",
        [actor.session_hash, input.version, input.classLabel, input.workingWeekdays, input.timezone],
      );
      if (!result?.saved) return conflict("Check the timezone or refresh changed settings.");
      await audit(connection, actor, operation, actor.school_id, requestId, { previousVersion: input.version });
      return currentSchoolDay(connection, actor);
    })));
}, "catalog");
