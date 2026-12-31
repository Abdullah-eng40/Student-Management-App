import { z } from "zod";
import { applicationStatuses } from "@/lib/admissions-status";
import { apiRoute, missingRecord, readBody, readId, readIdempotencyKey } from "@/lib/server/admissions-api";
import {
  admissionsCommand, assignIntakeOwner, configureIntake, convertApplication, createApplication, intakeSettings,
  listApplications, readApplication, transitionApplication, updateIntakeFields,
} from "@/lib/server/admissions-data";

export const GET = apiRoute(async (request, actor) => {
  const query = new URL(request.url).searchParams;
  if (query.has("id")) return await readApplication(actor, readId(query.get("id"))) ?? missingRecord();
  if (query.get("view") === "settings") return intakeSettings(actor);
  const page = await listApplications(actor, query.get("q") ?? "", z.enum(applicationStatuses).safeParse(query.get("status")).data ?? null,
    query.has("after") ? readId(query.get("after")) : null);
  // Preserve the existing list response; clients can use the last ID as the next cursor.
  return page.items;
});

export const POST = apiRoute(async (request, actor, requestId) => {
  const command = await readBody(request, admissionsCommand);
  const key = readIdempotencyKey(request);
  switch (command.action) {
    case "create": return createApplication(actor, command, key, requestId);
    case "transition": return transitionApplication(actor, command, key, requestId);
    case "convert": return convertApplication(actor, command, key, requestId);
    case "configure_fields": return configureIntake(actor, command, key, requestId);
    case "update_fields": return updateIntakeFields(actor, command, key, requestId);
    case "assign_owner": return assignIntakeOwner(actor, command, key, requestId);
  }
});
