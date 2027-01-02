import { apiRoute, missingRecord } from "@/lib/server/admissions-api";

// Personnel documents require a separately granted feature; directory access never implies that grant.
export const GET = apiRoute(async () => missingRecord(), "staff-documents");
