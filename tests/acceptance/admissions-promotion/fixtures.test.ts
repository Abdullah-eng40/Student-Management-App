import { expect, test } from "vitest";
import { applications, campuses, classes, cohort, existingDuplicate, historicalTransfer, testActors, years } from "./fixtures";

test("fixture actors isolate approval permission, campus and school", () => {
  const { approver, registrar, "other-campus": otherCampus, "other-school": otherSchool } = testActors;
  expect(registrar.scope).toEqual(approver.scope);
  expect(registrar.canApprove).toBe(false);
  expect(otherCampus.scope.schoolId).toBe(approver.scope.schoolId);
  expect(otherCampus.scope.campusId).not.toBe(approver.scope.campusId);
  expect(otherSchool.scope.schoolId).not.toBe(approver.scope.schoolId);

  for (const actor of [approver, otherCampus, otherSchool]) {
    expect(actor.canApprove).toBe(true);
  }
  for (const { scope } of Object.values(testActors)) {
    expect(Object.values(campuses)).toContainEqual(scope);
  }
});

test("fixture records isolate the stale duplicate and preserve distinct source enrollments", () => {
  const intakeScope = testActors.approver.scope;
  for (const application of Object.values(applications)) expect(application.scope).toEqual(intakeScope);

  expect(existingDuplicate.scope).toEqual(intakeScope);
  expect(existingDuplicate.admissionNo).toBe(applications.duplicate.admissionNo);
  expect(existingDuplicate.admissionNo).not.toBe(applications.accepted.admissionNo);
  expect(existingDuplicate.admissionNo).not.toBe(applications.rejected.admissionNo);

  const members = Object.values(cohort);
  expect(new Set(members.map(({ enrollmentId }) => enrollmentId)).size).toBe(members.length);
  expect(new Set([...members.map(({ studentId }) => studentId), existingDuplicate.studentId, historicalTransfer.studentId]).size)
    .toBe(members.length + 2);
  for (const member of members) {
    expect(member.scope).toEqual(intakeScope);
    expect(Object.values(classes)).toContainEqual(expect.objectContaining({ id: member.sourceClassId, yearId: years.source.id }));
  }
  expect(historicalTransfer.effectiveDate < historicalTransfer.recordedDate).toBe(true);
});
