import "server-only";
import { Pool, type PoolClient } from "pg";

export class HttpError extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
  }
}

export type Actor = { member_id: string; school_id: string; campus_id: string; can_approve: boolean };

let runtime: Promise<Pool> | undefined;

export function database() {
  if (runtime) return runtime;
  const connectionString = process.env.DATABASE_URL_RUNTIME;
  if (!connectionString) throw new HttpError(503, "UNAVAILABLE", "School data is unavailable.");
  const pool = new Pool({ connectionString, max: 8, connectionTimeoutMillis: 5_000 });
  pool.on("error", () => console.error("School database connection was interrupted."));
  runtime = pool.query<{ restricted: boolean }>(
    `select not r.rolsuper and not r.rolbypassrls and r.oid <> n.nspowner
      and pg_has_role(current_user, 'school_admin_runtime', 'usage') as restricted
     from pg_roles r cross join pg_namespace n where r.rolname = current_user and n.nspname = 'school_admin'`,
  ).then(({ rows }) => {
    if (!rows[0]?.restricted) throw new HttpError(503, "UNAVAILABLE", "The restricted school database role is required.");
    return pool;
  }).catch(async (error: unknown) => {
    await pool.end();
    runtime = undefined;
    throw error;
  });
  return runtime;
}

export async function inScope<T>(actor: Actor, work: (connection: PoolClient) => Promise<T>): Promise<T> {
  const connection = await (await database()).connect();
  let reusable = true;
  try {
    await connection.query("begin");
    await connection.query(
      `select set_config('school_admin.school_id', $1, true), set_config('school_admin.campus_id', $2, true),
       set_config('school_admin.member_id', $3, true)`,
      [actor.school_id, actor.campus_id, actor.member_id],
    );
    const result = await work(connection);
    await connection.query("commit");
    return result;
  } catch (error) {
    try {
      await connection.query("rollback");
    } catch {
      reusable = false;
    }
    throw error;
  } finally {
    connection.release(!reusable);
  }
}
