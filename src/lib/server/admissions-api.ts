import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { HttpError, type Actor } from "./database";
import { configuredAppOrigin, getActor, requireCapability } from "./session";
import type { Capability } from "@/lib/tenancy-permissions";

const headers = { "Cache-Control": "private, no-store" };

export function checkOrigin(request: Request) {
  const configured = configuredAppOrigin();
  if (request.headers.get("origin") !== configured) {
    throw new HttpError(403, "FORBIDDEN", "Request origin is not permitted.");
  }
}

export async function readBody<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new HttpError(400, "INVALID_REQUEST", "A JSON request body is required.");
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new HttpError(400, "INVALID_REQUEST", "Check the submitted values.");
  return parsed.data;
}

export function readIdempotencyKey(request: Request) {
  const parsed = z.uuid().safeParse(request.headers.get("Idempotency-Key"));
  if (!parsed.success) throw new HttpError(400, "INVALID_REQUEST", "A valid operation ID is required.");
  return parsed.data;
}

export function readId(value: string | null) {
  const parsed = z.uuid().safeParse(value);
  if (!parsed.success) throw new HttpError(400, "INVALID_REQUEST", "A valid record ID is required.");
  return parsed.data;
}

export function apiRoute<T>(
  work: (request: Request, actor: Actor, requestId: string) => Promise<T>,
  capability: Capability = "admissions",
) {
  return async (request: Request) => {
    const requestId = randomUUID();
    try {
      const actor = await getActor();
      if (!actor) throw new HttpError(401, "UNAUTHENTICATED", "Sign in to continue.");
      if (request.method !== "GET" && request.method !== "HEAD") checkOrigin(request);
      requireCapability(actor, capability);
      const data = await work(request, actor, requestId);
      if (data instanceof Response) return data;
      return Response.json({ data, meta: { requestId } }, { headers });
    } catch (error) {
      if (error instanceof HttpError) {
        return Response.json({ error: { code: error.code, message: error.message }, requestId }, { status: error.status, headers });
      }
      console.error("Management request failed.", { requestId });
      return Response.json(
        { error: { code: "UNAVAILABLE", message: "The request could not be completed." }, requestId },
        { status: 503, headers },
      );
    }
  };
}

export function missingRecord(): never {
  throw new HttpError(404, "NOT_FOUND", "The requested record was not found.");
}

export function conflict(message: string): never {
  throw new HttpError(409, "CONFLICT", message);
}
