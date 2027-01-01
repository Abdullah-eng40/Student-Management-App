import assert from "node:assert/strict";
import { Client } from "pg";
import { campuses } from "./fixtures.ts";

export async function verifyProvisioning(db) {
  const arguments_ = ["80000000-0000-4000-8000-000000000003", "synthetic-bootstrap", "Synthetic Bootstrap", "MAIN", "Main Campus"];
  await db.query("begin");
  try {
    const run = (values) => db.query("select * from school_admin.provision_school($1,$2,$3,$4,$5)", values);
    const { rows: initial } = await run(arguments_);
    assert.equal(initial.length, 1);
    assert.deepEqual((await run(arguments_)).rows, initial);
    assert.equal((await run(["80000000-0000-4000-8000-000000000004", ...arguments_.slice(1)])).rowCount, 0);
    const campuses = await db.query(
      "select is_default from school_admin.campuses where school_id = $1", [initial[0].school_id],
    );
    assert.deepEqual(campuses.rows, [{ is_default: true }]);
    const school = await db.query("select admissions_enabled from school_admin.schools where id = $1", [initial[0].school_id]);
    assert.equal(school.rows[0].admissions_enabled, false);
  } finally {
    await db.query("rollback");
  }
  console.log("Tenancy DB: protected provisioning is idempotent and creates exactly one default campus.");
}

export async function verifyRuntimeGrants(connectionString) {
  const db = new Client({ connectionString });
  await db.connect();
  try {
    const { rows: [{ rolbypassrls, rolsuper }] } = await db.query(
      "select rolbypassrls, rolsuper from pg_roles where rolname = current_user",
    );
    assert.equal(rolbypassrls, false);
    assert.equal(rolsuper, false);
    assert.equal((await db.query("select id from school_admin.students")).rowCount, 0);
    const denied = { code: "42501" };
    await assert.rejects(db.query("select token_hash from school_admin.app_sessions"), denied);
    await assert.rejects(db.query("select auth_user_id from school_admin.memberships"), denied);
    await assert.rejects(db.query(
      "select * from school_admin.provision_school($1,$2,$3,$4,$5)",
      ["80000000-0000-4000-8000-000000000004", "forbidden-test-bootstrap", "Test", "MAIN", "Main"],
    ), denied);
    await assert.rejects(db.query("update school_admin.schools set admissions_enabled = true where id = $1", [campuses.a1.schoolId]), denied);

    await db.query("begin");
    await db.query(
      "select set_config('school_admin.school_id', $1, true), set_config('school_admin.campus_id', $2, true)",
      [campuses.a1.schoolId, campuses.a1.campusId],
    );
    const students = await db.query("select school_id, campus_id from school_admin.students");
    assert.ok(students.rowCount > 0);
    assert.ok(students.rows.every((row) => row.school_id === campuses.a1.schoolId && row.campus_id === campuses.a1.campusId));
    await db.query("commit");
    assert.equal((await db.query("select id from school_admin.students")).rowCount, 0);
  } finally {
    await db.end();
  }
  console.log("Tenancy DB: runtime grants, transaction-local RLS and protected entitlement denial passed.");
}
