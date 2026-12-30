import { z } from "zod";
import { applicationStatuses } from "@/lib/admissions-status";
import { apiRoute, missingRecord, readBody, readId, readIdempotencyKey } from "@/lib/server/admissions-api";
import { admissionsCommand, convertApplication, createApplication, listApplications, readApplication, transitionApplication } from "@/lib/server/admissions-data";

export const GET = apiRoute(async (request, actor) => {
  const query = new URL(request.url).searchParams;
  if (query.has("id")) return await readApplication(actor, readId(query.get("id"))) ?? missingRecord();
  return listApplications(actor, query.get("q") ?? "", z.enum(applicationStatuses).safeParse(query.get("status")).data ?? null);
});

export const POST = apiRoute(async (request, actor, requestId) => {
  const command = await readBody(request, admissionsCommand);
  const key = readIdempotencyKey(request);
  switch (command.action) {
    case "create": return createApplication(actor, command, key, requestId);
    case "transition": return transitionApplication(actor, command, key, requestId);
    case "convert": return convertApplication(actor, command, key, requestId);
  }
});
