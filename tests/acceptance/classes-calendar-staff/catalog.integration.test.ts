import { randomUUID } from "node:crypto";
import { request } from "@playwright/test";
import { describe, expect, it } from "vitest";
import { api, data, expectDenied, record } from "../admissions-promotion/api-fixtures";
import { origin } from "../admissions-promotion/fixtures";
import { sessionState } from "../admissions-promotion/session-state";
import { campuses, classDate, classNames, classes, coordinator, years } from "./fixtures";

const endpoint = (resource: string) => "/api/v1/" + resource;
const op = () => ({ "Idempotency-Key": randomUUID() });
const newClass = (name: string) => ({ name, yearId: years.target.id });

describe("Class catalog, calendar and staff API", () => {
  it("rejects case and whitespace duplicates in one year but permits a separate year/campus", async () => {
    const registrar = await api("registrar");
    const create = (name: string, yearId: string = years.target.id) => registrar.post(endpoint("classes"), {
      headers: op(), data: { name, yearId },
    });
    const first = record(await data(await create(classNames.duplicate), 201));
    expect(first).toMatchObject({ name: classNames.duplicate, year_id: years.target.id, active_students: 0 });
    await expectDenied(await create("  grade    9 test  "), 409);
    await data(await create(classNames.duplicate, years.source.id), 201);
    const other = await api("other-campus");
    await expectDenied(await other.post(endpoint("classes"), { headers: op(), data: newClass("Foreign") }), 404);
    await expectDenied(await other.get(endpoint("classes") + "?id=" + first.id), 404);
    await expectDenied(await (await api("other-school")).get(endpoint("classes") + "?id=" + first.id), 404);
    await expectDenied(await registrar.post(endpoint("classes"), {
      headers: op(), data: { ...newClass("Forged"), campusId: campuses.a2.campusId },
    }), 400);
  });

  it("uses versioned updates, idempotency, audit-safe errors and stable pagination", async () => {
    const client = await api("registrar");
    const headers = op();
    const entry = { headers, data: newClass("Versioned Grade") };
    const first = record(await data(await client.post(endpoint("classes"), entry), 201));
    expect(await data(await client.post(endpoint("classes"), entry), 201)).toEqual(first);
    await expectDenied(await client.post(endpoint("classes"), { headers, data: newClass("Different name") }), 409);
    const changed = record(await data(await client.patch(endpoint("classes"), {
      headers: op(), data: { id: first.id, version: first.version, name: "Renamed Grade" },
    })));
    expect(changed).toMatchObject({ id: first.id, version: 2, name: "Renamed Grade" });
    await expectDenied(await client.patch(endpoint("classes"), {
      headers: op(), data: { id: first.id, version: first.version, name: "Lost edit" },
    }), 409);
    const page = record(await data(await client.get(endpoint("classes") + "?limit=1")));
    expect(page.items).toHaveLength(1);
    expect(page.next).toEqual(expect.any(String));
    const next = record(await data(await client.get(endpoint("classes") + "?limit=1&after=" + page.next)));
    expect(next.items).toHaveLength(1);
    expect(next.items).not.toEqual(page.items);
  });

  it("disallows archiving a class with a dependent enrollment and preserves its history", async () => {
    const client = await api("registrar");
    const row = record(await data(await client.get(endpoint("classes") + "?id=" + classes.source.id + "&asOf=2026-01-17")));
    expect(row.active_students).toBeGreaterThan(0);
    const response = await client.patch(endpoint("classes"), {
      headers: op(), data: { id: row.id, version: row.version, archived: true },
    });
    await expectDenied(response, 409);
    const history = record(await data(await client.get(endpoint("classes") + "?id=" + classes.source.id + "&history=true&asOf=2026-01-17")));
    expect(history.history).toEqual(expect.arrayContaining([expect.objectContaining({ effective_from: "2025-09-01" })]));
  });

  it("retains an archived class but refuses new admissions and offline catalog access for it", async () => {
    const client = await api("registrar");
    const grade = record(await data(await client.post(endpoint("classes"), {
      headers: op(), data: newClass("Archived Grade"),
    }), 201));
    await data(await client.patch(endpoint("classes"), { headers: op(), data: {
      id: grade.id, version: grade.version, archived: true,
    }}));
    await expectDenied(await client.post(endpoint("admissions"), {
      headers: op(), data: { action: "create", classId: grade.id, name: "Synthetic archived placement" },
    }), 404);
    expect(await data(await client.get(endpoint("classes") + "?id=" + grade.id))).toMatchObject({
      id: grade.id, archived_at: expect.any(String),
    });
    const deviceId = randomUUID();
    await data(await client.post(endpoint("sync/status"), { data: { deviceId, personal: true } }));
    const catalog = record(record(await data(await client.get(endpoint("sync/pull") +
      "?projection=catalog&deviceId=" + deviceId + "&date=" + classDate))).catalog);
    expect(catalog.classes).not.toEqual(expect.arrayContaining([expect.objectContaining({ id: grade.id })]));
  });

  it("manages calendar years, in-range terms, sections and subjects without foreign references", async () => {
    const registrar = await api("registrar");
    const created = record(await data(await registrar.post(endpoint("years"), {
      headers: op(), data: { name: "Synthetic planning year", startsOn: "2030-01-01", endsOn: "2030-12-31" },
    }), 201));
    await expectDenied(await registrar.post(endpoint("terms"), {
      headers: op(), data: { yearId: created.id, name: "Outside year", startsOn: "2029-12-31", endsOn: "2030-03-01" },
    }), 409);
    await data(await registrar.post(endpoint("terms"), {
      headers: op(), data: { yearId: created.id, name: "First term", startsOn: "2030-01-01", endsOn: "2030-03-31" },
    }), 201);
    await data(await registrar.post(endpoint("sections"), {
      headers: op(), data: { classId: classes.promoted.id, name: "Section Test" },
    }), 201);
    await data(await registrar.post(endpoint("subjects"), {
      headers: op(), data: { name: "Test Computer Science" },
    }), 201);
    const other = await api("other-campus");
    await expectDenied(await other.post(endpoint("sections"), {
      headers: op(), data: { classId: classes.promoted.id, name: "Foreign section" },
    }), 404);
  });

  it("counts only effective staffing but returns inactive history and denies private documents", async () => {
    const registrar = await api("registrar");
    const createStaff = async (name: string, employeeNo: string) => record(await data(await registrar.post(endpoint("staff"), {
      headers: op(), data: { name, employeeNo },
    }), 201));
    const historical = await createStaff(classNames.historical, "HISTORY-001");
    const current = await createStaff(classNames.current, "CURRENT-001");
    const add = async (staffId: unknown, startsOn: string, endsOn?: string) => data(await registrar.post(endpoint("assignments"), {
      headers: op(), data: { classId: classes.promoted.id, staffId, startsOn, endsOn },
    }), 201);
    await add(historical.id, "2026-09-01", "2026-10-01");
    await add(current.id, "2026-11-01");
    const academic = await request.newContext({
      baseURL: origin, extraHTTPHeaders: { Origin: origin }, storageState: sessionState(coordinator),
    });
    try {
      const assignments = record(await data(await academic.get(endpoint("assignments") + "?classId=" + classes.promoted.id + "&asOf=" + classDate)));
      expect(assignments.items).toEqual(expect.arrayContaining([
        expect.objectContaining({ staff_name: classNames.historical, active: false }),
        expect.objectContaining({ staff_name: classNames.current, active: true }),
      ]));
      const target = record(await data(await academic.get(endpoint("classes") + "?id=" + classes.promoted.id + "&asOf=" + classDate)));
      expect(target.active_assignments).toBe(1);
      const directory = record(await data(await academic.get(endpoint("staff") + "?id=" + current.id)));
      expect(directory).not.toHaveProperty("documents");
      expect(directory).not.toHaveProperty("salary");
      await expectDenied(await academic.get(endpoint("staff") + "/" + current.id + "/documents"), 403);
      await expectDenied(await (await api("cashier")).get(endpoint("assignments")), 403);
    } finally {
      await academic.dispose();
    }
  });

  it("requires an owner to edit timezone, weekly defaults and coaching labels", async () => {
    const registrar = await api("registrar");
    const owner = await api("owner-admin");
    const input = { version: 0, timezone: "Asia/Karachi", classLabel: "batch", workingWeekdays: [1, 2, 3, 4, 5] };
    await expectDenied(await registrar.patch(endpoint("calendar/settings"), { headers: op(), data: input }), 403);
    await data(await owner.patch(endpoint("calendar/settings"), { headers: op(), data: input }));
    const settings = await data(await registrar.get(endpoint("calendar") + "?date=2030-06-01"));
    expect(settings).toMatchObject({ class_label: "batch", version: 1, working: false });
    await expectDenied(await owner.patch(endpoint("calendar/settings"), { headers: op(), data: input }), 409);
    expect(await data(await (await api("other-school")).get(endpoint("calendar")))).toMatchObject({ class_label: "class", version: 0 });
  });

  it("validates same-origin mutations and shares school-local holiday overrides with authorized viewers", async () => {
    const registrar = await api("registrar");
    const body = { date: classDate, name: classNames.holiday, isWorking: false };
    await expectDenied(await registrar.post(endpoint("calendar"), {
      headers: { ...op(), Origin: "https://outside.example.test" }, data: body,
    }), 403);
    const created = await registrar.post(endpoint("calendar"), { headers: op(), data: body });
    await data(created, 201);
    expect(created.headers()["cache-control"]).toBe("private, no-store");
    const calendar = record(await data(await registrar.get(endpoint("calendar") + "?date=" + classDate)));
    expect(calendar).toMatchObject({ timezone: "Asia/Karachi", date: classDate, override: {
      date: classDate, name: classNames.holiday, is_working: false,
    }});
    expect(await data(await (await api("other-campus")).get(endpoint("calendar") + "?date=" + classDate)))
      .toMatchObject({ override: null });
  });
});
