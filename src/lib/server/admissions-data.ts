import "server-only";
import type { PoolClient } from "pg";
import { createHash } from "node:crypto";
import { z } from "zod";
import { conflict, missingRecord } from "./admissions-api";
import { HttpError, inScope, type Actor } from "./database";
import { requireApproval } from "./session";
import { applicationStatuses, isDecision, nextIntakeStatuses, type ApplicationStatus } from "@/lib/admissions-status";

export const conversionSchema = z.object({
  action: z.literal("convert"),
  applicationId: z.uuid(),
  admissionNo: z.string().trim().min(1).max(64),
});

type Conversion = z.infer<typeof conversionSchema>;
type ConversionOutcome = { studentId: string; enrollmentId: string };
type Application = { id: string; name: string; status: ApplicationStatus; year_id: string; class_id: string; field_values: Record<string, string> };

const fieldDefinition = z.object({ id: z.uuid(), label: z.string().trim().min(1).max(80) });
const fieldValues = z.record(z.uuid(), z.string().trim().max(500)).refine((values) => Object.keys(values).length <= 20);
export type IntakeField = z.infer<typeof fieldDefinition>;

const createSchema = z.object({
  action: z.literal("create"),
  name: z.string().trim().min(1).max(150),
  source: z.string().trim().max(120).optional(),
  classId: z.uuid(),
  fields: fieldValues.optional(),
});
const transitionSchema = z.object({
  action: z.literal("transition"), applicationId: z.uuid(), status: z.enum(applicationStatuses),
});
const settingsSchema = z.object({ action: z.literal("configure_fields"), fields: z.array(fieldDefinition).max(20) });
const updateFieldsSchema = z.object({ action: z.literal("update_fields"), applicationId: z.uuid(), fields: fieldValues });
const ownerSchema = z.object({ action: z.literal("assign_owner"), applicationId: z.uuid(), ownerId: z.uuid() });
export const admissionsCommand = z.discriminatedUnion("action", [
  conversionSchema, createSchema, transitionSchema, settingsSchema, updateFieldsSchema, ownerSchema,
]);

export async function withReceipt<T extends object>(
  connection: PoolClient, actor: Actor, operation: string, key: string, input: object, perform: () => Promise<T>,
): Promise<T> {
  const fingerprint = createHash("sha256").update(JSON.stringify(input)).digest("hex");
  const receiptKey = [actor.member_id, operation, key];
  const claimed = await connection.query(
    `insert into school_admin.operation_receipts (member_id, operation, idempotency_key, school_id, campus_id, fingerprint)
     values ($1, $2, $3, $4, $5, $6) on conflict do nothing`,
    [...receiptKey, actor.school_id, actor.campus_id, fingerprint],
  );
  if (claimed.rowCount === 0) {
    const { rows: [receipt] } = await connection.query<{ fingerprint: string; outcome: T | null }>(
      `select fingerprint, outcome from school_admin.operation_receipts
       where member_id = $1 and operation = $2 and idempotency_key = $3`, receiptKey,
    );
    if (!receipt?.outcome || receipt.fingerprint !== fingerprint) conflict("That operation ID has already been used.");
    return receipt.outcome;
  }

  const outcome = await perform();
  await connection.query(
    `update school_admin.operation_receipts set outcome = $4
     where member_id = $1 and operation = $2 and idempotency_key = $3`, [...receiptKey, outcome],
  );
  return outcome;
}

export async function audit(
  connection: PoolClient, actor: Actor, operation: string, resourceId: string, requestId: string, metadata: object,
) {
  await connection.query(
    `insert into school_admin.audit_events (school_id, campus_id, member_id, operation, resource_id, request_id, metadata)
     values ($1, $2, $3, $4, $5, $6, $7)`,
    [actor.school_id, actor.campus_id, actor.member_id, operation, resourceId, requestId, metadata],
  );
}

function recordStatus(connection: PoolClient, actor: Actor, id: string, status: ApplicationStatus, previous: ApplicationStatus | null) {
  return connection.query(
    `insert into school_admin.application_history
     (school_id, campus_id, application_id, member_id, status, previous_status) values ($1,$2,$3,$4,$5,$6)`,
    [actor.school_id, actor.campus_id, id, actor.member_id, status, previous],
  );
}

async function schoolIntake(connection: PoolClient, actor: Actor) {
  const { rows: [school] } = await connection.query<{ name: string; fields: IntakeField[] }>(
    "select name, intake_fields as fields from school_admin.schools where id = $1", [actor.school_id],
  );
  return school ?? missingRecord();
}

export function intakeSettings(actor: Actor) {
  return inScope(actor, async (connection) => {
    const { fields } = await schoolIntake(connection, actor);
    const { rows } = await connection.query<{ id: string; label: string; can_manage_intake_fields: boolean }>(
      "select * from school_admin.admissions_staff() order by label, id",
    );
    return {
      fields,
      owners: rows.map(({ id, label }) => ({ id, label })),
      canManage: rows.some((candidate) => candidate.id === actor.member_id && candidate.can_manage_intake_fields),
    };
  });
}

export function configureIntake(actor: Actor, input: z.infer<typeof settingsSchema>, key: string, requestId: string) {
  const ids = new Set(input.fields.map((field) => field.id));
  const labels = new Set(input.fields.map((field) => field.label.toLowerCase()));
  if (ids.size !== input.fields.length || labels.size !== input.fields.length) conflict("Required fields must have unique names and IDs.");
  return inScope(actor, (connection) => withReceipt(connection, actor, "admissions.configure_fields", key, input, async () => {
    const { rows: [result] } = await connection.query<{ changed: boolean }>(
      "select school_admin.set_intake_fields($1) as changed", [JSON.stringify(input.fields)],
    );
    if (!result?.changed) throw new HttpError(403, "FORBIDDEN", "School intake settings permission is required.");
    await audit(connection, actor, "admissions.configure_fields", actor.school_id, requestId, { fieldIds: [...ids] });
    return { id: actor.school_id, fields: input.fields };
  }));
}

function validateFieldIds(definitions: IntakeField[], values: Record<string, string>) {
  const known = new Set(definitions.map((field) => field.id));
  if (Object.keys(values).some((id) => !known.has(id))) conflict("The intake fields have changed. Refresh the application.");
}

export function updateIntakeFields(actor: Actor, input: z.infer<typeof updateFieldsSchema>, key: string, requestId: string) {
  return inScope(actor, (connection) => withReceipt(connection, actor, "admissions.update_fields", key, input, async () => {
    const { rows: [current] } = await connection.query<Pick<Application, "status">>(
      "select status from school_admin.applications where id = $1 for update", [input.applicationId],
    );
    if (!current) missingRecord();
    if (["accepted", "admitted", "rejected", "withdrawn"].includes(current.status)) conflict("This application can no longer be edited.");
    const { fields } = await schoolIntake(connection, actor);
    validateFieldIds(fields, input.fields);
    await connection.query("update school_admin.applications set field_values = field_values || $2::jsonb where id = $1",
      [input.applicationId, input.fields]);
    await audit(connection, actor, "admissions.update_fields", input.applicationId, requestId, { fieldIds: Object.keys(input.fields) });
    return { id: input.applicationId };
  }));
}

export function assignIntakeOwner(actor: Actor, input: z.infer<typeof ownerSchema>, key: string, requestId: string) {
  requireApproval(actor);
  return inScope(actor, (connection) => withReceipt(connection, actor, "admissions.assign_owner", key, input, async () => {
    const { rows: [previous] } = await connection.query<{ owner_id: string | null }>(
      "select owner_id from school_admin.applications where id = $1 for update", [input.applicationId],
    );
    if (!previous) missingRecord();
    const eligible = await connection.query("select 1 from school_admin.admissions_staff() where id = $1", [input.ownerId]);
    if (eligible.rowCount !== 1) missingRecord();
    if (previous.owner_id !== input.ownerId) {
      await connection.query("update school_admin.applications set owner_id = $2 where id = $1", [input.applicationId, input.ownerId]);
      await audit(connection, actor, "admissions.assign_owner", input.applicationId, requestId,
        { previousOwnerId: previous.owner_id, ownerId: input.ownerId });
    }
    return { id: input.applicationId, ownerId: input.ownerId };
  }));
}

export function createApplication(actor: Actor, input: z.infer<typeof createSchema>, key: string, requestId: string) {
  return inScope(actor, (connection) => withReceipt(connection, actor, "admissions.create", key, input, async () => {
    const { fields } = await schoolIntake(connection, actor);
    validateFieldIds(fields, input.fields ?? {});
    const { rows: [application] } = await connection.query<Pick<Application, "id" | "status">>(
      `insert into school_admin.applications (school_id, campus_id, name, source, class_id, year_id, owner_id, status, field_values)
       select $1,$2,$3,$4,c.id,c.year_id,$6,'enquiry',$7
       from school_admin.classes c where c.id = $5 and c.archived_at is null
       for no key update of c returning id, status`,
      [actor.school_id, actor.campus_id, input.name, input.source || null, input.classId, actor.member_id, input.fields ?? {}],
    );
    if (!application) missingRecord();
    await recordStatus(connection, actor, application.id, application.status, null);
    await audit(connection, actor, "admissions.create", application.id, requestId, { status: application.status });
    return application;
  }));
}

export function transitionApplication(actor: Actor, input: z.infer<typeof transitionSchema>, key: string, requestId: string) {
  if (isDecision(input.status)) requireApproval(actor);
  return inScope(actor, (connection) => withReceipt(connection, actor, "admissions.transition", key, input, async () => {
    const { rows: [current] } = await connection.query<Pick<Application, "status" | "field_values">>(
      "select status, field_values from school_admin.applications where id = $1 for update", [input.applicationId],
    );
    if (!current) missingRecord();
    if (current.status === "accepted") requireApproval(actor);
    if (!nextIntakeStatuses(current.status, actor.can_approve).includes(input.status)) {
      conflict("This application cannot move to the selected status.");
    }
    if (input.status === "application" || input.status === "accepted") {
      const { fields } = await schoolIntake(connection, actor);
      if (fields.some((field) => !current.field_values[field.id]?.trim())) {
        conflict("Complete the school's required intake fields first.");
      }
    }
    await connection.query("update school_admin.applications set status = $2 where id = $1", [input.applicationId, input.status]);
    await recordStatus(connection, actor, input.applicationId, input.status, current.status);
    await audit(connection, actor, "admissions.transition", input.applicationId, requestId,
      { previousStatus: current.status, status: input.status });
    return { id: input.applicationId, status: input.status };
  }));
}

export function convertApplication(actor: Actor, input: Conversion, key: string, requestId: string) {
  requireApproval(actor);
  return inScope(actor, (connection) => withReceipt<ConversionOutcome>(connection, actor, "admissions.convert", key, input, async () => {
    const { rows: [application] } = await connection.query<Application>(
      "select id, name, status, year_id, class_id from school_admin.applications where id = $1 for update", [input.applicationId],
    );
    if (!application) missingRecord();
    if (application.status !== "accepted") conflict("Only an accepted application can be converted.");
    const { rows: [student] } = await connection.query<{ id: string }>(
      `insert into school_admin.students (school_id, campus_id, admission_no, name)
       values ($1, $2, $3, $4) on conflict (school_id, admission_no) do nothing returning id`,
      [actor.school_id, actor.campus_id, input.admissionNo, application.name],
    );
    if (!student) conflict("That admission number is already in use. Review the student match.");
    const { rows: [enrollment] } = await connection.query<{ id: string }>(
      `insert into school_admin.enrollments (school_id, campus_id, student_id, year_id, class_id, effective_from)
       select $1, $2, $3, id, $5, greatest(starts_on, current_date) from school_admin.academic_years
       where id = $4 and ends_on >= current_date returning id`,
      [actor.school_id, actor.campus_id, student.id, application.year_id, application.class_id],
    );
    if (!enrollment) conflict("Select an academic year that is open for admission.");
    await connection.query(
      "update school_admin.applications set status = 'admitted', consumed_student_id = $2 where id = $1",
      [application.id, student.id],
    );
    await recordStatus(connection, actor, application.id, "admitted", application.status);
    const outcome = { studentId: student.id, enrollmentId: enrollment.id };
    await audit(connection, actor, "admissions.convert", application.id, requestId, outcome);
    return outcome;
  }));
}

const applicationPageSize = 100;

export function listApplications(actor: Actor, search: string, status: ApplicationStatus | null = null, after: string | null = null) {
  return inScope(actor, async (connection) => {
    const cursor = after ? (await connection.query<{ name: string; id: string }>(
      "select name,id from school_admin.applications where id=$1", [after],
    )).rows[0] : null;
    if (after && !cursor) missingRecord();
    const { rows } = await connection.query<Pick<Application, "id" | "name" | "status">>(
      `select id, name, status from school_admin.applications
       where ($1 = '' or strpos(lower(name), lower($1)) > 0 or strpos(lower(coalesce(source, '')), lower($1)) > 0)
         and ($2::text is null or status = $2)
         and ($3::text is null or (name,id) > ($3::text,$4::uuid))
       order by name, id limit $5`,
      [search.slice(0, 100), status, cursor?.name ?? null, cursor?.id ?? null, applicationPageSize + 1],
    );
    const items = rows.slice(0, applicationPageSize);
    return { items, nextCursor: rows.length > applicationPageSize ? items.at(-1)?.id ?? null : null };
  });
}

// Academic operations use the school's configured local calendar, not the database host's timezone.
export async function schoolLocalDate(connection: PoolClient, actor: Actor) {
  const { rows: [record] } = await connection.query<{ today: string }>(
    "select (now() at time zone timezone)::date::text as today from school_admin.schools where id=$1", [actor.school_id],
  );
  return record?.today ?? missingRecord();
}

export function intakeClasses(actor: Actor) {
  return inScope(actor, async (connection) => (await connection.query<{ id: string; label: string }>(
    `select c.id, c.name || ' · ' || y.name as label from school_admin.classes c
     join school_admin.academic_years y on y.id = c.year_id
     where c.archived_at is null and y.archived_at is null and y.ends_on >= current_date
     order by y.starts_on, c.name, c.id`,
  )).rows);
}

export function readApplication(actor: Actor, id: string) {
  return inScope(actor, async (connection) => {
    const { rows: [application] } = await connection.query<Pick<Application, "id" | "name" | "status"> & {
      source: string | null; studentId: string | null; className: string; yearName: string;
      ownerId: string | null; fields: Record<string, string>; admissionNo: string | null;
    }>(
      `select a.id, a.name, a.status, a.source, a.consumed_student_id as "studentId", a.owner_id as "ownerId",
       a.field_values as fields, c.name as "className", y.name as "yearName", s.admission_no as "admissionNo"
       from school_admin.applications a join school_admin.classes c on c.id = a.class_id
       join school_admin.academic_years y on y.id = a.year_id
       left join school_admin.students s on s.id = a.consumed_student_id where a.id = $1`, [id],
    );
    if (!application) return null;
    const { rows: history } = await connection.query<{ sequence: string; status: ApplicationStatus; previousStatus: ApplicationStatus | null; recordedAt: Date }>(
      `select sequence, status, previous_status as "previousStatus", recorded_at as "recordedAt"
       from school_admin.application_history where application_id = $1 order by sequence`, [id],
    );
    const { rows: possibleMatches } = await connection.query<{ id: string; kind: "student" | "application" }>(
      `select 'student' as kind, id from school_admin.students
        where lower(name) = lower($1) and id is distinct from $3::uuid
       union all
       select 'application' as kind, id from school_admin.applications
        where lower(name) = lower($1) and id <> $2::uuid and status not in ('rejected','withdrawn')
       order by kind desc, id limit 8`, [application.name, application.id, application.studentId],
    );
    const school = await schoolIntake(connection, actor);
    return { ...application, history, possibleMatches, schoolName: school.name };
  });
}

type Student = { id: string; name: string; admissionNo: string; status: string };
const studentFields = 'id, name, admission_no as "admissionNo", status';

export function listStudents(actor: Actor, admissionNo: string | null) {
  return inScope(actor, async (connection) => (await connection.query<Student>(
    `select ${studentFields} from school_admin.students where $1::text is null or admission_no = $1 order by id limit 100`,
    [admissionNo],
  )).rows);
}

export function readStudent(actor: Actor, studentId: string) {
  return inScope(actor, async (connection) => {
    const { rows: [student] } = await connection.query<Student>(
      `select ${studentFields} from school_admin.students where id = $1`, [studentId],
    );
    return student ?? null;
  });
}

export function listEnrollments(actor: Actor, studentId: string) {
  return inScope(actor, async (connection) => (await connection.query(
    `select id, student_id as "studentId", year_id as "yearId", class_id as "classId"
     from school_admin.enrollments where student_id = $1 order by effective_from, id`, [studentId],
  )).rows);
}

export function readTransfer(actor: Actor, studentId: string) {
  return inScope(actor, async (connection) => {
    const { rows: [transfer] } = await connection.query<{ fromClass: string; toClass: string; effectiveDate: string }>(
      `select previous.name as "fromClass", destination.name as "toClass", event.effective_date::text as "effectiveDate"
       from school_admin.transfer_events event
       join school_admin.classes previous on previous.id = event.from_class_id
       join school_admin.classes destination on destination.id = event.to_class_id
       where event.student_id = $1 order by event.effective_date desc, event.recorded_at desc, event.id limit 1`, [studentId],
    );
    return transfer ?? null;
  });
}
