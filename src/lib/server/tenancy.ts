import "server-only";
import { z } from "zod";
import { authEmailFlowsEnabled, inviteManagedAuthIdentity, verifyManagedAuthIdentity } from "@/lib/supabase/server";
import { managedRoles, memberStatuses } from "@/lib/tenancy-permissions";
import { audit } from "./admissions-data";
import { conflict, missingRecord } from "./admissions-api";
import { database, HttpError, inScope, type Actor } from "./database";

export const scopeCommand = z.strictObject({ schoolId: z.uuid(), campusId: z.uuid() });
const changeMembershipCommand = z.strictObject({
  action: z.literal("update"), membershipId: z.uuid(), role: z.enum(managedRoles), status: z.enum(memberStatuses),
});
const provisionMembershipCommand = z.strictObject({
  action: z.literal("provision"), authUserId: z.uuid(), role: z.enum(managedRoles), label: z.string().trim().min(1).max(120),
});
const inviteMembershipCommand = z.strictObject({
  action: z.literal("invite"), email: z.email().max(254).transform(value => value.toLowerCase()),
  role: z.enum(managedRoles), label: z.string().trim().min(1).max(120),
});
export const membershipCommand = z.discriminatedUnion("action", [changeMembershipCommand, provisionMembershipCommand, inviteMembershipCommand]);
export const campusCommand = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("create"), code: z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9_-]{0,31}$/),
    name: z.string().trim().min(1).max(150), contact: z.string().trim().max(200).optional() }),
  z.strictObject({ action: z.literal("archive"), id: z.uuid() }),
]);
export const schoolCommand = z.strictObject({
  name: z.string().trim().min(1).max(150), legalName: z.string().trim().max(150), contact: z.string().trim().max(200),
  currency: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/), timezone: z.string().trim().min(1).max(80),
  locale: z.enum(["en", "ur"]),
});

export function describeSession(actor: Actor) {
  return inScope(actor, async (connection) => {
    const { rows: scopes } = await connection.query<{ schoolId: string; campusId: string; schoolName: string; campusName: string }>(
      `select school_id as "schoolId", campus_id as "campusId", school_name as "schoolName", campus_name as "campusName"
       from school_admin.session_scopes($1)`, [actor.session_hash],
    );
    return {
      memberId: actor.member_id, schoolId: actor.school_id, campusId: actor.campus_id,
      role: actor.role, admissionsEnabled: actor.admissions_enabled, scopes,
    };
  });
}

export async function rotateScope(actor: Actor, newHash: string, scope: z.infer<typeof scopeCommand>) {
  const { rows: [result] } = await (await database()).query<{ changed: boolean }>(
    "select school_admin.rotate_session($1,$2,$3,$4) as changed",
    [actor.session_hash, newHash, scope.schoolId, scope.campusId],
  );
  if (!result?.changed) missingRecord();
}

export async function revokeSession(hash: string) {
  await (await database()).query("select school_admin.revoke_session($1)", [hash]);
}

export function listMemberships(actor: Actor) {
  return inScope(actor, async (connection) => (await connection.query<{ id: string; role: string; status: string; label: string }>(
    "select * from school_admin.tenant_memberships($1)", [actor.session_hash],
  )).rows);
}

export function changeMembership(actor: Actor, command: z.infer<typeof changeMembershipCommand>, requestId: string) {
  return inScope(actor, async (connection) => {
    if (command.status === "active") {
      const { rows: [target] } = await connection.query<{ identity: string | null }>(
        "select school_admin.inactive_member_identity($1,$2) as identity", [actor.session_hash, command.membershipId],
      );
      if (target?.identity && !await verifyManagedAuthIdentity(target.identity)) conflict("The staff identity has not been verified by Auth.");
    }
    const { rows: [result] } = await connection.query<{ result: string }>(
      "select school_admin.change_membership($1,$2,$3,$4) as result",
      [actor.session_hash, command.membershipId, command.role, command.status],
    );
    switch (result?.result) {
      case "missing": return missingRecord();
      case "conflict": return conflict("A revoked membership cannot be reactivated.");
      case "ok":
        await audit(connection, actor, "memberships.update", command.membershipId, requestId,
          { role: command.role, status: command.status });
        return { id: command.membershipId, role: command.role, status: command.status };
      default: throw new HttpError(403, "FORBIDDEN", "Membership changes require a scoped owner.");
    }
  });
}

export function provisionMembership(actor: Actor, command: z.infer<typeof provisionMembershipCommand>, requestId: string) {
  return inScope(actor, async (connection) => {
    if (actor.role !== "owner") throw new HttpError(403, "FORBIDDEN", "Membership provisioning requires a scoped owner.");
    if (!await verifyManagedAuthIdentity(command.authUserId)) return missingRecord();
    const { rows: [membership] } = await connection.query<{ id: string; role: string; status: string }>(
      "select * from school_admin.provision_membership($1,$2,$3,$4)",
      [actor.session_hash, command.authUserId, command.role, command.label],
    );
    if (!membership) throw new HttpError(403, "FORBIDDEN", "Membership provisioning requires a scoped owner.");
    await audit(connection, actor, "memberships.provision", membership.id, requestId, {
      role: membership.role, status: membership.status,
    });
    return membership;
  });
}

export function listCampuses(actor: Actor) {
  return inScope(actor, async (connection) => (await connection.query<{
    id: string; code: string; name: string; isDefault: boolean; active: boolean; contact: string | null;
  }>("select * from school_admin.tenant_campuses($1)", [actor.session_hash])).rows);
}

export function changeCampus(actor: Actor, input: z.infer<typeof campusCommand>, requestId: string) {
  return inScope(actor, async (connection) => {
    if (input.action === "create") {
      const { rows: [campus] } = await connection.query<{ id: string | null }>(
        "select school_admin.create_campus($1,$2,$3,$4) as id",
        [actor.session_hash, input.code, input.name, input.contact || null],
      );
      if (!campus?.id) conflict("The campus code is already in use.");
      await audit(connection, actor, "campuses.create", campus.id, requestId, { code: input.code });
      return { id: campus.id, code: input.code, name: input.name, isDefault: false, active: true };
    }
    const { rows: [campus] } = await connection.query<{ result: string }>(
      "select school_admin.archive_campus($1,$2) as result", [actor.session_hash, input.id],
    );
    switch (campus?.result) {
      case "missing": return missingRecord();
      case "conflict": return conflict("The default campus or a campus with active dependencies cannot be archived.");
      case "ok":
        await audit(connection, actor, "campuses.archive", input.id, requestId, {});
        return { id: input.id, active: false };
      default: throw new HttpError(403, "FORBIDDEN", "Campus management requires a scoped owner.");
    }
  });
}

export function readSchool(actor: Actor) {
  return inScope(actor, async (connection) => {
    const { rows: [school] } = await connection.query<{
      id: string; slug: string; name: string; legalName: string | null; contact: string | null;
      currency: string; timezone: string; locale: "en" | "ur";
    }>(
      'select id, slug, name, legal_name as "legalName", contact, currency, timezone, locale from school_admin.schools where id = $1',
      [actor.school_id],
    );
    return school ?? missingRecord();
  });
}

export function updateSchool(actor: Actor, input: z.infer<typeof schoolCommand>, requestId: string) {
  return inScope(actor, async (connection) => {
    const { rows: [school] } = await connection.query<{ changed: boolean }>(
      "select school_admin.update_school($1,$2,$3,$4,$5,$6,$7) as changed",
      [actor.session_hash, input.name, input.legalName || null, input.contact || null, input.currency, input.timezone, input.locale],
    );
    if (!school?.changed) throw new HttpError(400, "INVALID_REQUEST", "Choose a valid school time zone.");
    await audit(connection, actor, "schools.update", actor.school_id, requestId, { fields: Object.keys(input) });
    return { id: actor.school_id, ...input };
  });
}

export function readCampusOverview(actor: Actor) {
  if (actor.role !== "owner") throw new HttpError(403, "FORBIDDEN", "An owner scope is required.");
  return inScope(actor, async (connection) => {
    const { rows: campuses } = await connection.query<{
      id: string; name: string; code: string; activeStudents: number; activeMembers: number;
    }>(
      'select id, name, code, active_students as "activeStudents", active_members as "activeMembers" from school_admin.tenant_campus_overview($1)',
      [actor.session_hash],
    );
    return {
      schoolId: actor.school_id,
      admissionsEnabled: actor.admissions_enabled,
      campuses,
      totals: campuses.reduce((sum, campus) => ({
        activeStudents: sum.activeStudents + campus.activeStudents,
        activeMembers: sum.activeMembers + campus.activeMembers,
      }), { activeStudents: 0, activeMembers: 0 }),
    };
  });
}

export function inviteMembership(actor: Actor, command: z.infer<typeof inviteMembershipCommand>, requestId: string) {
  if (!authEmailFlowsEnabled()) throw new HttpError(404, "NOT_FOUND", "Invitation delivery is unavailable.");
  return inScope(actor, async (connection) => {
    if (actor.role !== "owner") throw new HttpError(403, "FORBIDDEN", "Invitation requires a scoped owner.");
    const identity = await inviteManagedAuthIdentity(command.email);
    if (!identity) conflict("An invitation or account already exists. Use verified identity provisioning rather than resending.");
    const { rows: [membership] } = await connection.query<{ id: string; role: string; status: string }>(
      "select * from school_admin.provision_membership($1,$2,$3,$4)",
      [actor.session_hash, identity, command.role, command.label],
    );
    if (!membership || membership.status !== "pending") conflict("Invitation membership could not be recorded. Contact the school administrator.");
    await audit(connection, actor, "memberships.invite", membership.id, requestId, { role: membership.role, status: membership.status });
    return membership;
  });
}
