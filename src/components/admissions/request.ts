export async function postAdmission(path: "/api/v1/admissions" | "/api/v1/promotions" | `/api/v1/students/${string}`, body: object, key?: string) {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (key) headers["Idempotency-Key"] = key;
  const response = await fetch(path, { method: "POST", headers, body: JSON.stringify(body) });
  const payload: { error?: { message?: string }; data?: unknown } = await response.json();
  if (!response.ok) throw new Error(payload.error?.message ?? "The request could not be completed.");
  return payload.data;
}
