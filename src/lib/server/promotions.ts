import "server-only";
import { z } from "zod";
import { audit, schoolLocalDate, withReceipt } from "./admissions-data";
import { conflict, missingRecord } from "./admissions-api";
import { inScope, type Actor } from "./database";
import { requireApproval } from "./session";
import type { PoolClient } from "pg";

const maxCohort = 2_000;
const mapping = z.object({ fromClassId: z.uuid(), toClassId: z.uuid() });
const exception = z.discriminatedUnion("disposition", [
  z.object({ enrollmentId: z.uuid(), disposition: z.literal("repeat"), targetClassId: z.uuid() }),
  z.object({ enrollmentId: z.uuid(), disposition: z.enum(["hold", "graduate"]) }),
]);

export const promotionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("preview"), sourceYearId: z.uuid(), targetYearId: z.uuid(),
    mappings: z.array(mapping).max(500), exceptions: z.array(exception).max(maxCohort) }),
  z.object({ action: z.literal("approve"), previewId: z.uuid(), enrollmentIds: z.array(z.uuid()).min(1).max(maxCohort) }),
]);

export type PromotionCommand = z.infer<typeof promotionSchema>;
type Preview = Extract<PromotionCommand, { action: "preview" }>;
type Approval = Extract<PromotionCommand, { action: "approve" }>;
type Year = { id: string; name: string; start: string; end: string };
type Class = { id: string; yearId: string; name: string };
export type Source = { enrollmentId: string; studentId: string; name: string; sourceClassId: string; yearId: string };
export type PromotionRow = Source & { disposition: "promote" | "repeat" | "hold" | "graduate" | "unmapped"; targetClassId?: string };

function getYears(connection: PoolClient) {
  return connection.query<Year>(
    `select id, name, starts_on::text as start, ends_on::text as end
     from school_admin.academic_years where archived_at is null order by starts_on`,
  );
}

function getClasses(connection: PoolClient) {
  return connection.query<Class>('select id, year_id as "yearId", name from school_admin.classes where archived_at is null order by name, id');
}

function getSources(connection: PoolClient, yearId: string) {
  return connection.query<Source>(
    `select e.id as "enrollmentId", e.student_id as "studentId", s.name, e.class_id as "sourceClassId", e.year_id as "yearId"
     from school_admin.enrollments e join school_admin.students s on s.id = e.student_id
     where e.effective_to is null and s.status = 'active' and e.year_id = $1
     order by s.name, e.id limit $2`, [yearId, maxCohort + 1],
  );
}

export function promotionOptions(actor: Actor) {
  return inScope(actor, async (connection) => {
    const { rows: years } = await getYears(connection);
    const { rows: classes } = await getClasses(connection);
    return { years, classes };
  });
}

export function promotionSources(actor: Actor, yearId: string) {
  return inScope(actor, async (connection) => {
    const { rows: years } = await getYears(connection);
    if (!years.some(year => year.id === yearId)) missingRecord();
    const { rows: sources } = await getSources(connection, yearId);
    if (sources.length > maxCohort) conflict("The cohort exceeds the maximum supported preview size.");
    return sources;
  });
}

export function previewPromotion(actor: Actor, input: Preview, requestId: string) {
  return inScope(actor, async (connection) => {
    const { rows: years } = await getYears(connection);
    const source = years.find((year) => year.id === input.sourceYearId);
    const target = years.find((year) => year.id === input.targetYearId);
    if (!source || !target) missingRecord();
    if (source.end >= target.start) conflict("The target year must start after the source year ends.");

    const { rows: classes } = await getClasses(connection);
    const byId = new Map(classes.map((record) => [record.id, record]));
    const mappingByClass = new Map(input.mappings.map((item) => [item.fromClassId, item.toClassId]));
    const exceptionById = new Map(input.exceptions.map((item) => [item.enrollmentId, item]));
    if (mappingByClass.size !== input.mappings.length || exceptionById.size !== input.exceptions.length) {
      conflict("Each source class and enrollment may be listed once.");
    }
    for (const item of input.mappings) {
      if (byId.get(item.fromClassId)?.yearId !== source.id || byId.get(item.toClassId)?.yearId !== target.id) {
        conflict("One or more class mappings are outside the chosen years.");
      }
    }

    const { rows: candidates } = await getSources(connection, source.id);
    if (candidates.length > maxCohort) conflict("The cohort exceeds the maximum supported preview size.");
    const candidateIds = new Set(candidates.map((item) => item.enrollmentId));
    for (const item of input.exceptions) {
      if (!candidateIds.has(item.enrollmentId)) conflict("An exception is outside the selected cohort.");
      if (item.disposition === "repeat" && byId.get(item.targetClassId)?.yearId !== target.id) {
        conflict("Select a repeat class in the target year.");
      }
    }
    const rows = candidates.map((item): PromotionRow => {
      const override = exceptionById.get(item.enrollmentId);
      if (override?.disposition === "repeat") return { ...item, disposition: "repeat", targetClassId: override.targetClassId };
      if (override) return { ...item, disposition: override.disposition };
      const targetClassId = mappingByClass.get(item.sourceClassId);
      return targetClassId ? { ...item, disposition: "promote", targetClassId } : { ...item, disposition: "unmapped" };
    });

    const { rows: [preview] } = await connection.query<{ id: string }>(
      `insert into school_admin.promotion_jobs (school_id, campus_id, source_year_id, target_year_id, rows,
        source_starts_on, source_ends_on, target_starts_on, target_ends_on)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9) returning id`,
      [actor.school_id, actor.campus_id, source.id, target.id, JSON.stringify(rows),
        source.start, source.end, target.start, target.end],
    );
    await audit(connection, actor, "promotion.preview", preview.id, requestId, { count: rows.length });
    const today = await schoolLocalDate(connection, actor);
    return { previewId: preview.id, rows, approvableOn: target.start, canApplyNow: today >= target.start };
  });
}

export function approvePromotion(actor: Actor, input: Approval, key: string, requestId: string) {
  requireApproval(actor);
  const selectedIds = [...new Set(input.enrollmentIds)].sort();
  if (selectedIds.length !== input.enrollmentIds.length) conflict("Each enrollment may be selected once.");
  return inScope(actor, (connection) => withReceipt(
    connection, actor, "promotion.approve", key, { ...input, enrollmentIds: selectedIds }, async () => {
      const { rows: [job] } = await connection.query<{
        rows: PromotionRow[]; source_year_id: string; target_year_id: string; approved_at: Date | null;
        source_starts_on: string | null; source_ends_on: string | null;
        target_starts_on: string | null; target_ends_on: string | null;
      }>(`select rows, source_year_id, target_year_id, approved_at, source_starts_on::text, source_ends_on::text,
        target_starts_on::text, target_ends_on::text from school_admin.promotion_jobs where id = $1 for update`, [input.previewId]);
      if (!job) missingRecord();
      if (job.approved_at) conflict("This preview has already been approved.");
      const byId = new Map(job.rows.map((row) => [row.enrollmentId, row]));
      const selected = selectedIds.map((id) => {
        const row = byId.get(id);
        if (!row || row.disposition === "hold" || row.disposition === "unmapped") conflict("Resolve the selected enrollment conflicts first.");
        return row;
      });
      const { rows: years } = await getYears(connection);
      const target = years.find((year) => year.id === job.target_year_id);
      const source = years.find((year) => year.id === job.source_year_id);
      if (!target || !source || source.end >= target.start
        || source.start !== job.source_starts_on || source.end !== job.source_ends_on
        || target.start !== job.target_starts_on || target.end !== job.target_ends_on) {
        conflict("The selected academic years have changed. Preview again.");
      }
      if (await schoolLocalDate(connection, actor) < target.start) {
        conflict("Rollover can only be approved on or after the target academic year starts.");
      }

      const candidateIds = selected.map((row) => row.enrollmentId);
      const { rows: candidates } = await connection.query<{ id: string; student_id: string; class_id: string }>(
        `select e.id, e.student_id, e.class_id
         from school_admin.enrollments e join school_admin.students s on s.id = e.student_id
         where e.id = any($1::uuid[]) and e.year_id = $2 and e.effective_to is null
         and e.effective_from <= $3::date and s.status = 'active'
         order by e.id for update of e, s`, [candidateIds, source.id, source.end],
      );
      const current = new Map(candidates.map((row) => [row.id, row]));
      for (const row of selected) {
        const sourceRow = current.get(row.enrollmentId);
        if (sourceRow?.student_id !== row.studentId || sourceRow?.class_id !== row.sourceClassId) {
          conflict("A selected enrollment changed. Preview again.");
        }
      }
      const existing = await connection.query(
        "select 1 from school_admin.enrollments where student_id = any($1::uuid[]) and year_id = $2 limit 1",
        [selected.map((row) => row.studentId), target.id],
      );
      if (existing.rowCount) conflict("A selected student already has a target-year enrollment.");
      for (const row of selected) {
        await connection.query(
          "update school_admin.enrollments set effective_to = $2 where id = $1", [row.enrollmentId, source.end],
        );
        if (row.disposition === "graduate") {
          await connection.query("update school_admin.students set status = 'graduated' where id = $1", [row.studentId]);
        } else {
          await connection.query(
            `insert into school_admin.enrollments (school_id, campus_id, student_id, year_id, class_id, effective_from)
             values ($1, $2, $3, $4, $5, $6)`,
            [actor.school_id, actor.campus_id, row.studentId, target.id, row.targetClassId, target.start],
          );
        }
      }
      await connection.query("update school_admin.promotion_jobs set approved_at = now() where id = $1", [input.previewId]);
      await audit(connection, actor, "promotion.approve", input.previewId, requestId, { enrollmentIds: selectedIds });
      return { promotionId: input.previewId, applied: selected.length };
    },
  ));
}
