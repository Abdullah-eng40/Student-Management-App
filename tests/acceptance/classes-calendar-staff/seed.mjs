import { createHash, randomBytes, randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { campuses } from "../admissions-promotion/fixtures.ts";
const coordinator = "academic-coordinator";

export async function seedCatalog(db, states) {
  const user = randomUUID();
  const token = randomBytes(32).toString("base64url");
  const hash = createHash("sha256").update(token).digest("hex");
  await db.query(
    `insert into school_admin.memberships (auth_user_id, school_id, campus_id, role, display_name)
      values ($1,$2,$3,'academic_coordinator','Synthetic Coordinator')`,
    [user, campuses.a1.schoolId, campuses.a1.campusId],
  );
  const { rows: [result] } = await db.query("select school_admin.start_session($1,$2,1) as created", [user, hash]);
  if (!result.created) throw new Error("Catalog test actor did not receive a synthetic session.");
  await writeFile(join(states, coordinator + ".json"), JSON.stringify({
    cookies: [{ name: "school_admin_session", value: token, domain: "127.0.0.1", path: "/",
      expires: -1, httpOnly: true, secure: false, sameSite: "Lax" }], origins: [],
  }), { mode: 0o600 });
}
