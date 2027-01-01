import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { expect, it } from "vitest";
import { api, data, record } from "../admissions-promotion/api-fixtures";
import { campuses } from "./fixtures";

async function blocks(observer: Client, pid: number, blocker: number) {
  for (let attempt = 0; attempt < 150; attempt++) {
    const { rows: [state] } = await observer.query<{ blocked: boolean }>(
      "select $2::integer = any(pg_blocking_pids($1)) as blocked", [pid, blocker],
    );
    if (state.blocked) return;
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  throw new Error("Expected dependent operation to wait on the class lock.");
}

it.each(["archive first", "assignment first"] as const)("serializes class archive versus assignment: %s", async order => {
  const maint = process.env.ADMISSIONS_TEST_MAINTENANCE_URL;
  if (!maint || new URL(maint).hostname !== "127.0.0.1") throw new Error("A disposable loopback database is required.");
  const registrar = await api("registrar");
  const staff = record(await data(await registrar.post("/api/v1/staff", {
    headers: { "Idempotency-Key": randomUUID() },
    data: { name: "Synthetic Race Staff", employeeNo: randomUUID() },
  }), 201));
  const year = record(await data(await registrar.post("/api/v1/years", {
    headers: { "Idempotency-Key": randomUUID() },
    data: { name: "Race Year " + order, startsOn: "2026-01-01", endsOn: "2999-12-31" },
  }), 201));
  const grade = record(await data(await registrar.post("/api/v1/classes", {
    headers: { "Idempotency-Key": randomUUID() },
    data: { name: "Race Grade " + order, yearId: year.id },
  }), 201));
  const owner = new Client({ connectionString: maint });
  const waiter = new Client({ connectionString: maint });
  const observer = new Client({ connectionString: maint });
  await Promise.all([owner.connect(), waiter.connect(), observer.connect()]);
  const archive = (connection: Client) => connection.query(
    "update school_admin.classes set archived_at = now() where id = $1", [grade.id],
  );
  const assignment = (connection: Client) => connection.query(
    `insert into school_admin.staff_assignments(school_id,campus_id,class_id,staff_id,starts_on)
     values ($1,$2,$3,$4,'2026-09-01')`,
    [campuses.a1.schoolId, campuses.a1.campusId, grade.id, staff.id],
  );
  let waiting: Promise<unknown> | undefined;
  try {
    await owner.query("begin");
    await waiter.query("set statement_timeout='7s'");
    const [{rows: [a]}, {rows: [b]}] = await Promise.all([
      owner.query<{ pid: number }>("select pg_backend_pid() as pid"),
      waiter.query<{ pid: number }>("select pg_backend_pid() as pid"),
    ]);
    if (order === "archive first") await archive(owner);
    else await assignment(owner);
    waiting = (order === "archive first" ? assignment(waiter) : archive(waiter))
      .then(() => "unexpected success", (failure: unknown) => failure);
    await blocks(observer, b.pid, a.pid);
    await owner.query("commit");
    expect(await waiting).toMatchObject({ code: "23514" });
    const { rows: [state] } = await observer.query(
      `select (c.archived_at is not null) as archived,
        exists(select 1 from school_admin.staff_assignments a where a.class_id=c.id) as assigned
        from school_admin.classes c where c.id=$1`, [grade.id],
    );
    expect(state).toEqual({ archived: order === "archive first", assigned: order === "assignment first" });
  } finally {
    await owner.query("rollback").catch(() => undefined);
    await waiting;
    await Promise.all([owner.end(), waiter.end(), observer.end()]);
  }
});
