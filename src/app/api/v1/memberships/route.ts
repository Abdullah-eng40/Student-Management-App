import { apiRoute, readBody } from "@/lib/server/admissions-api";
import { changeMembership, inviteMembership, listMemberships, membershipCommand, provisionMembership } from "@/lib/server/tenancy";

export const GET = apiRoute((_request, actor) => listMemberships(actor), "tenant:manage");
export const POST = apiRoute(async (request, actor, requestId) => {
  const command = await readBody(request, membershipCommand);
  return command.action === "update"
    ? changeMembership(actor, command, requestId)
    : command.action === "invite" ? inviteMembership(actor, command, requestId) : provisionMembership(actor, command, requestId);
}, "tenant:manage");
