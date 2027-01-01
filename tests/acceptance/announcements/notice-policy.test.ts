import { expect, test } from "vitest";
import { campuses, classes } from "./fixtures";

const now = new Date("2027-01-01T10:00:00.000Z");
const draft = { title: "Synthetic policy notice", description: "Policy fixture", expiresAt: "2027-01-01T11:00:00.000Z" };

async function policy() {
  // The implementation seam is intentionally missing during the test-first phase.
  const moduleUrl = new URL("../../../src/lib/announcements-policy.ts", import.meta.url).href;
  return import(/* @vite-ignore */ moduleUrl);
}

test("draft policy requires target IDs appropriate to the audience level", async () => {
  const { validateNoticeDraft } = await policy();
  const sectionId = "90000000-0000-4000-8000-000000000001";
  const accepted = [
    { type: "school" },
    { type: "campus", campusId: campuses.a1.campusId },
    { type: "class", campusId: campuses.a1.campusId, classId: classes.source.id },
    { type: "section", campusId: campuses.a1.campusId, classId: classes.source.id, sectionId },
  ];
  const rejected = [
    { type: "school", campusId: campuses.a1.campusId },
    { type: "campus", classId: classes.source.id },
    { type: "class", campusId: campuses.a1.campusId, sectionId },
    { type: "section", campusId: campuses.a1.campusId, classId: classes.source.id },
  ];
  for (const audience of accepted) expect(validateNoticeDraft({ ...draft, audience }, now)).toMatchObject({ success: true });
  for (const audience of rejected) expect(validateNoticeDraft({ ...draft, audience }, now)).toMatchObject({ success: false });
});

test("draft policy requires expiry strictly after the current time", async () => {
  const { validateNoticeDraft } = await policy();
  const audience = { type: "school" };
  for (const expiresAt of ["2027-01-01T09:59:59.999Z", now.toISOString(), "invalid"]) {
    expect(validateNoticeDraft({ ...draft, audience, expiresAt }, now)).toMatchObject({ success: false });
  }
  expect(validateNoticeDraft({ ...draft, audience }, now)).toMatchObject({ success: true });
});
