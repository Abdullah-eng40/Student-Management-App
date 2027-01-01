import "server-only";
import { z } from "zod";
import { audit, schoolLocalDate, withReceipt } from "./admissions-data";
import { conflict, missingRecord } from "./admissions-api";
import { inScope, type Actor } from "./database";
import { requireApproval } from "./session";

export const withdrawalCommand = z.object({
  action: z.literal("withdraw"),
  effectiveDate: z.iso.date(),
  reason: z.string().trim().min(1).max(500),
});

export function withdrawStudent(actor: Actor, studentId: string, input: z.infer<typeof withdrawalCommand>, key: string, requestId: string) {
  requireApproval(actor);
  return inScope(actor, (connection) => withReceipt(connection, actor, "students.withdraw", key, { studentId, ...input }, async () => {
    const { rows: [student] } = await connection.query<{ status: string }>(
      "select status from school_admin.students where id = $1 for update", [studentId],
    );
    if (!student) missingRecord();
    if (student.status !== "active") conflict("Only an active student can be withdrawn.");
    const today = await schoolLocalDate(connection, actor);
    const { rows: enrollments } = await connection.query<{ id: string; class_name: string; started: boolean; effective_now: boolean }>(
      `select e.id, c.name as class_name, $2::date >= e.effective_from as started,
        $2::date <= $3::date as effective_now
       from school_admin.enrollments e join school_admin.classes c on c.id = e.class_id
       where e.student_id = $1 and e.effective_to is null for update of e`,
      [studentId, input.effectiveDate, today],
    );
    if (enrollments.length !== 1) conflict("Review the student's open enrollments before withdrawing.");
    const [enrollment] = enrollments;
    if (!enrollment.started || !enrollment.effective_now) conflict("Choose a withdrawal date from the enrollment start through today.");
    await connection.query("update school_admin.enrollments set effective_to = $2 where id = $1", [enrollment.id, input.effectiveDate]);
    await connection.query("update school_admin.students set status = 'withdrawn' where id = $1", [studentId]);
    const { rows: [event] } = await connection.query<{ id: string }>(
      `insert into school_admin.withdrawal_events
       (school_id,campus_id,student_id,enrollment_id,class_name,effective_date,reason)
       values ($1,$2,$3,$4,$5,$6,$7) returning id`,
      [actor.school_id, actor.campus_id, studentId, enrollment.id, enrollment.class_name, input.effectiveDate, input.reason],
    );
    await audit(connection, actor, "students.withdraw", studentId, requestId,
      { eventId: event.id, enrollmentId: enrollment.id, effectiveDate: input.effectiveDate });
    return { id: studentId, eventId: event.id, status: "withdrawn" };
  }));
}

export function readWithdrawal(actor: Actor, studentId: string) {
  return inScope(actor, async (connection) => {
    const { rows: [event] } = await connection.query<{ effectiveDate: string; reason: string; className: string; schoolName: string }>(
      `select w.effective_date::text as "effectiveDate", w.reason, w.class_name as "className", s.name as "schoolName"
       from school_admin.withdrawal_events w join school_admin.schools s on s.id = w.school_id
       where w.student_id = $1`, [studentId],
    );
    return event ?? null;
  });
}
