import "server-only";
import type { PoolClient } from "pg";
import { createHash } from "node:crypto";
import { z } from "zod";
import { conflict, missingRecord } from "./admissions-api";
import { inScope, type Actor } from "./database";
import { requireApproval } from "./session";

export const conversionSchema = z.object({
  action: z.literal("convert"),
  applicationId: z.uuid(),
  admissionNo: z.string().trim().min(1).max(64),
});

type Conversion = z.infer<typeof conversionSchema>;
type ConversionOutcome = { studentId: string; enrollmentId: string };
type Application = { id: string; name: string; status: string; year_id: string; class_id: string };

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
    const outcome = { studentId: student.id, enrollmentId: enrollment.id };
    await audit(connection, actor, "admissions.convert", application.id, requestId, outcome);
    return outcome;
  }));
}

export function listApplications(actor: Actor, search: string) {
  return inScope(actor, async (connection) => (await connection.query<Pick<Application, "id" | "name" | "status">>(
    `select id, name, status from school_admin.applications
     where strpos(lower(name), lower($1)) > 0 or $1 = '' order by name, id limit 100`, [search.slice(0, 100)],
  )).rows);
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
