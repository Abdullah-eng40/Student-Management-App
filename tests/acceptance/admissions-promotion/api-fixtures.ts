import { request, type APIRequestContext, type APIResponse } from "@playwright/test";
import { afterEach, expect } from "vitest";
import { origin, type TestActor } from "./fixtures";
import { sessionState } from "./session-state";

const contexts: APIRequestContext[] = [];

afterEach(async () => {
  await Promise.all(contexts.splice(0).map((context) => context.dispose()));
});

export async function api(actor?: TestActor) {
  const context = await request.newContext({
    baseURL: origin,
    extraHTTPHeaders: { Origin: origin },
    maxRedirects: 0,
    storageState: actor ? sessionState(actor) : undefined,
  });
  contexts.push(context);
  return context;
}

export function record(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("Expected an object in the API response.");
  }
  return value as Record<string, unknown>;
}

export async function data(response: APIResponse, expectedStatus = 200): Promise<unknown> {
  expect(response.status()).toBe(expectedStatus);
  const payload: unknown = await response.json();
  const envelope = record(payload);
  expect(record(envelope.meta).requestId).toEqual(expect.any(String));
  return envelope.data;
}

export async function expectDenied(response: APIResponse, expectedStatus: number) {
  expect(response.status()).toBe(expectedStatus);
  const payload: unknown = await response.json();
  expect(payload).toMatchObject({
    error: { code: expect.any(String), message: expect.any(String) },
    requestId: expect.any(String),
  });
  expect(record(payload)).not.toHaveProperty("data");
}
