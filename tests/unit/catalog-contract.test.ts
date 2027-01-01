import { describe, expect, it } from "vitest";
import { catalogCreate, catalogList, isAssignmentActive } from "@/lib/classes-calendar/contracts";

const classId = "00000000-0000-4000-8000-000000000001";
const staffId = "00000000-0000-4000-8000-000000000002";
describe("catalog boundary values", () => {
  it("normalizes readable names and validates actual local calendar days", () => {
    expect(catalogCreate.years.parse({ name: "  Class   of 2026 ", startsOn: "2026-02-01", endsOn: "2026-03-01" }).name)
      .toBe("Class of 2026");
    expect(catalogCreate.years.safeParse({ name: "Bad date", startsOn: "2026-02-29", endsOn: "2026-03-01" }).success).toBe(false);
    expect(catalogCreate.terms.safeParse({ name: "Reverse", yearId: classId, startsOn: "2027-02-01", endsOn: "2027-01-01" }).success)
      .toBe(false);
  });

  it("does not accept caller scope or SQL fragments as filters", () => {
    expect(catalogCreate.classes.safeParse({ name: "Batch A", yearId: classId, campusId: staffId }).success).toBe(false);
    expect(catalogList.safeParse({ after: "x; drop table classes", limit: 50 }).success).toBe(false);
    expect(catalogList.safeParse({ limit: 101 }).success).toBe(false);
  });

  it("keeps historical assignments readable but not operational outside inclusive school dates", () => {
    const assignment = { starts_on: "2026-09-01", ends_on: "2026-10-01", archived_at: null, staff_active: true };
    expect(isAssignmentActive(assignment, "2026-09-01")).toBe(true);
    expect(isAssignmentActive(assignment, "2026-10-01")).toBe(true);
    expect(isAssignmentActive(assignment, "2026-10-02")).toBe(false);
    expect(isAssignmentActive({ ...assignment, staff_active: false }, "2026-09-15")).toBe(false);
    expect(isAssignmentActive({ ...assignment, archived_at: "2026-09-02T00:00:00Z" }, "2026-09-15")).toBe(false);
  });
});
