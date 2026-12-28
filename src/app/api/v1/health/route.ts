export function GET() {
  return Response.json(
    { data: { status: "ok" }, meta: { requestId: crypto.randomUUID() } },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
