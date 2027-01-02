import { seedReviewFixtures } from "./review-seed.mjs";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { join } from "node:path";
import { writeFile } from "node:fs/promises";
import { applications, campuses, classes, cohort, existingDuplicate, foreignStudents, historicalTransfer, syntheticLogin, testActors, years } from "./fixtures.ts";

const intakeYear = "20000000-0000-4000-8000-000000000003";
const intakeClass = "30000000-0000-4000-8000-000000000006";
const transferFrom = "30000000-0000-4000-8000-000000000007";
const transferTo = "30000000-0000-4000-8000-000000000008";
const { schoolId, campusId } = campuses.a1;

export async function seedAdmissions(db, stateDir) {
  await db.query("begin");
  try {
    // This connection belongs to the disposable cluster created by the acceptance runner.
    await db.query("truncate school_admin.schools cascade");
    await db.query("truncate school_admin.auth_credential_changes");
    // Only isolated fixture tenants opt into the still-gated admissions workflows.
    await db.query("insert into school_admin.schools (id, name, admissions_enabled) values ($1,'Test School A',true), ($2,'Test School B',true)",
      [schoolId, campuses.b1.schoolId]);
    for (const [label, scope] of Object.entries(campuses)) {
      await db.query("insert into school_admin.campuses (id, school_id, name, code, is_default) values ($1,$2,$3,$4,$5)",
        [scope.campusId, scope.schoolId, label, label.toUpperCase(), label !== "a2"]);
    }
    await addStudent(db, { studentId: foreignStudents.otherCampus, name: "Synthetic Campus A2", scope: campuses.a2 }, "TEST-A2");
    await addStudent(db, { studentId: foreignStudents.otherSchool, name: "Synthetic School B", scope: campuses.b1 }, "TEST-B1");
    await db.query(
      `insert into school_admin.academic_years (id, school_id, campus_id, name, starts_on, ends_on)
       values ($1,$4,$5,$6,'2025-09-01','2026-08-31'), ($2,$4,$5,$7,'2026-09-01','2027-08-31'),
       ($3,$4,$5,'Admissions intake', current_date - 30, current_date + 90)`,
      [years.source.id, years.target.id, intakeYear, schoolId, campusId, years.source.label, years.target.label],
    );
    for (const item of Object.values(classes)) await addClass(db, item.id, item.yearId, item.label);
    await addClass(db, intakeClass, intakeYear, "Admissions intake");
    await addClass(db, transferFrom, years.source.id, historicalTransfer.fromClass);
    await addClass(db, transferTo, years.source.id, historicalTransfer.toClass);

    const verificationStudent = { studentId: "40000000-0000-4000-8000-000000000009", name: "Test Withdrawal Verification" };
    await addStudent(db, verificationStudent, "TEST-WITHDRAW-ROLLBACK");
    await db.query(
      `insert into school_admin.enrollments (school_id, campus_id, student_id, year_id, class_id, effective_from)
       values ($1,$2,$3,$4,$5,current_date - 10)`,
      [schoolId, campusId, verificationStudent.studentId, intakeYear, intakeClass],
    );
    // Reject only the verification request, after the service has written student and enrollment changes.
    await db.query(`
      create or replace function school_admin.test_reject_withdrawal_insert() returns trigger
      language plpgsql as $$
      begin
        if new.reason = 'Synthetic withdrawal insert failure' then
          raise exception 'Synthetic withdrawal insert failure';
        end if;
        return new;
      end
      $$;
      create or replace trigger test_reject_withdrawal_insert before insert on school_admin.withdrawal_events
      for each row execute function school_admin.test_reject_withdrawal_insert();
    `);

    for (const [key, application] of Object.entries(applications)) {
      await db.query(
        `insert into school_admin.applications (id, school_id, campus_id, name, status, year_id, class_id)
         values ($1,$2,$3,$4,$5,$6,$7)`,
        [application.id, schoolId, campusId, `Test Application ${key}`, application.status, intakeYear, intakeClass],
      );
    }
    await addStudent(db, existingDuplicate, existingDuplicate.admissionNo);
    for (const [key, record] of Object.entries(cohort)) {
      await addStudent(db, record, `TEST-ROLLOVER-${key}`);
      await db.query(
        `insert into school_admin.enrollments (id, school_id, campus_id, student_id, year_id, class_id, effective_from)
         values ($1,$2,$3,$4,$5,$6,'2025-09-01')`,
        [record.enrollmentId, schoolId, campusId, record.studentId, years.source.id, record.sourceClassId],
      );
    }
    await addStudent(db, historicalTransfer, "TEST-TRANSFER");
    await db.query(
      `insert into school_admin.enrollments (school_id, campus_id, student_id, year_id, class_id, effective_from, effective_to)
       values ($1,$2,$3,$4,$5,'2025-09-01',$7::date - 1), ($1,$2,$3,$4,$6,$7,'2026-08-31')`,
      [schoolId, campusId, historicalTransfer.studentId, years.source.id, transferFrom, transferTo, historicalTransfer.effectiveDate],
    );
    await db.query(
      `insert into school_admin.transfer_events (school_id, campus_id, student_id, from_class_id, to_class_id, effective_date, recorded_at)
       values ($1,$2,$3,$4,$5,$6,$7)`,
      [schoolId, campusId, historicalTransfer.studentId, transferFrom, transferTo, historicalTransfer.effectiveDate, historicalTransfer.recordedDate],
    );

    await seedReviewFixtures(db);
    for (const [label, actor] of Object.entries(testActors)) {
      const userId = label === "registrar" ? syntheticLogin.id : randomUUID();
      const displayName = `Test ${label.split("-").map((word) => word[0].toUpperCase() + word.slice(1)).join(" ")}`;
      await db.query(
        `insert into school_admin.memberships (auth_user_id, school_id, campus_id, role, display_name, can_manage_intake_fields)
         values ($1,$2,$3,$4,$5,$6)`,
        [userId, actor.scope.schoolId, actor.scope.campusId, actor.canApprove ? "approver" : "registrar", displayName, label === "approver"],
      );
      await stateFor(db, stateDir, userId, label);
    }
    const gatedSchool = "60000000-0000-4000-8000-000000000003";
    const gatedCampus = "70000000-0000-4000-8000-000000000004";
    await db.query("insert into school_admin.schools (id, name) values ($1, 'Unreleased Test School')", [gatedSchool]);
    await db.query("insert into school_admin.campuses (id, school_id, name) values ($1,$2,'Unreleased Campus')", [gatedCampus, gatedSchool]);
    const owner = await extraActor(db, stateDir, "owner", "owner", campuses.a1);
    await db.query(`insert into school_admin.memberships (auth_user_id, school_id, campus_id, role, display_name)
      values ($1,$2,$3,'owner','Test Scope Owner')`, [owner, campuses.a2.schoolId, campuses.a2.campusId]);
    await extraActor(db, stateDir, "owner-admin", "owner", campuses.a1);
    const overviewOwner = await extraActor(db, stateDir, "owner-overview", "owner", campuses.a1);
    await db.query("insert into school_admin.memberships(auth_user_id,school_id,campus_id,role,display_name) values($1,$2,$3,'owner','Test Overview Owner')",
      [overviewOwner,campuses.a2.schoolId,campuses.a2.campusId]);
    await extraActor(db, stateDir, "cashier", "cashier", campuses.a1);
    await extraActor(db, stateDir, "recovery", "cashier", campuses.a1, "80000000-0000-4000-8000-000000000010");
    await extraActor(db, stateDir, "cashier-revocation", "cashier", campuses.a1);
    await extraActor(db, stateDir, "gated", "approver", { schoolId: gatedSchool, campusId: gatedCampus });
    const expired = await extraActor(db, stateDir, "expired", "registrar", campuses.a1);
    await db.query(`update school_admin.app_sessions set expires_at = now() - interval '1 minute'
      where membership_id in (select id from school_admin.memberships where auth_user_id = $1)`, [expired]);
    await db.query("commit");
  } catch (error) {
    await db.query("rollback");
    throw error;
  }
}

async function extraActor(db, stateDir, label, role, scope, userId = randomUUID()) {

  await db.query("insert into school_admin.memberships (auth_user_id, school_id, campus_id, role) values ($1,$2,$3,$4)",
    [userId, scope.schoolId, scope.campusId, role]);
  await stateFor(db, stateDir, userId, label);
  return userId;
}

async function stateFor(db, stateDir, userId, label) {
  const secret = randomBytes(32).toString("base64url");
  const digest = createHash("sha256").update(secret).digest("hex");
  const result = await db.query("select school_admin.start_session($1,$2,1) as created", [userId, digest]);
  if (!result.rows[0].created) throw new Error(`Cannot provision synthetic session for ${label}.`);
  await writeFile(join(stateDir, `${label}.json`), JSON.stringify({
    cookies: [{ name: "school_admin_session", value: secret, domain: "127.0.0.1", path: "/",
      expires: -1, httpOnly: true, secure: false, sameSite: "Lax" }],
    origins: [],
  }), { mode: 0o600 });
}

function addClass(db, id, yearId, name) {
  return db.query("insert into school_admin.classes (id, school_id, campus_id, year_id, name) values ($1,$2,$3,$4,$5)",
    [id, schoolId, campusId, yearId, name]);
}

function addStudent(db, item, admissionNo) {
  const scope = item.scope ?? campuses.a1;
  return db.query("insert into school_admin.students (id, school_id, campus_id, admission_no, name) values ($1,$2,$3,$4,$5)",
    [item.studentId, scope.schoolId, scope.campusId, admissionNo, item.name]);
}
