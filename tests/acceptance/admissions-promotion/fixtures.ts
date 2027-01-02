export const origin = "http://127.0.0.1:3100";
export const syntheticLogin = {
  id: "80000000-0000-4000-8000-000000000002",
  email: "registrar@example.test",
  password: "only-for-the-loopback-fixture",
} as const;

const schoolA = "60000000-0000-4000-8000-000000000001";
const schoolB = "60000000-0000-4000-8000-000000000002";

export const campuses = {
  a1: { schoolId: schoolA, campusId: "70000000-0000-4000-8000-000000000001" },
  a2: { schoolId: schoolA, campusId: "70000000-0000-4000-8000-000000000002" },
  b1: { schoolId: schoolB, campusId: "70000000-0000-4000-8000-000000000003" },
};
export const foreignStudents = {
  otherCampus: "40000000-0000-4000-8000-000000000010",
  otherSchool: "40000000-0000-4000-8000-000000000011",
} as const;

export const testActors = {
  approver: { scope: campuses.a1, canApprove: true },
  registrar: { scope: campuses.a1, canApprove: false },
  "other-campus": { scope: campuses.a2, canApprove: true },
  "other-school": { scope: campuses.b1, canApprove: true },
} as const;

export type TestActor = keyof typeof testActors | "owner" | "owner-overview" | "recovery" | "owner-admin" | "cashier" | "cashier-revocation" | "gated" | "expired" | "academic-coordinator";

export const applications = {
  accepted: { id: "10000000-0000-4000-8000-000000000001", admissionNo: "TEST-AD-001", status: "accepted", scope: campuses.a1 },
  rejected: { id: "10000000-0000-4000-8000-000000000002", admissionNo: "TEST-AD-002", status: "rejected", scope: campuses.a1 },
  duplicate: { id: "10000000-0000-4000-8000-000000000003", admissionNo: "TEST-AD-003", status: "accepted", scope: campuses.a1 },
} as const;

export const existingDuplicate = {
  studentId: "40000000-0000-4000-8000-000000000008",
  name: "Test Duplicate Roster Student",
  admissionNo: applications.duplicate.admissionNo,
  scope: campuses.a1,
};

export const years = {
  source: { id: "20000000-0000-4000-8000-000000000001", label: "2025–26" },
  target: { id: "20000000-0000-4000-8000-000000000002", label: "2026–27" },
};

export const classes = {
  source: { id: "30000000-0000-4000-8000-000000000001", label: "Grade 7 (2025–26)", yearId: years.source.id },
  promoted: { id: "30000000-0000-4000-8000-000000000002", label: "Grade 8 (2026–27)", yearId: years.target.id },
  repeated: { id: "30000000-0000-4000-8000-000000000003", label: "Grade 7 (2026–27)", yearId: years.target.id },
  terminal: { id: "30000000-0000-4000-8000-000000000004", label: "Grade 12 (2025–26)", yearId: years.source.id },
  unmapped: { id: "30000000-0000-4000-8000-000000000005", label: "Grade 6 (2025–26)", yearId: years.source.id },
};

export const cohort = {
  promote: {
    name: "Test Cohort Promote",
    studentId: "40000000-0000-4000-8000-000000000001",
    enrollmentId: "50000000-0000-4000-8000-000000000001",
    sourceClassId: classes.source.id,
    scope: campuses.a1,
  },
  repeat: {
    name: "Test Cohort Repeat",
    studentId: "40000000-0000-4000-8000-000000000002",
    enrollmentId: "50000000-0000-4000-8000-000000000002",
    sourceClassId: classes.source.id,
    scope: campuses.a1,
  },
  hold: {
    name: "Test Cohort Hold",
    studentId: "40000000-0000-4000-8000-000000000003",
    enrollmentId: "50000000-0000-4000-8000-000000000003",
    sourceClassId: classes.source.id,
    scope: campuses.a1,
  },
  graduate: {
    name: "Test Cohort Graduate",
    studentId: "40000000-0000-4000-8000-000000000004",
    enrollmentId: "50000000-0000-4000-8000-000000000004",
    sourceClassId: classes.terminal.id,
    scope: campuses.a1,
  },
  unmapped: {
    name: "Test Cohort Unmapped",
    studentId: "40000000-0000-4000-8000-000000000005",
    enrollmentId: "50000000-0000-4000-8000-000000000005",
    sourceClassId: classes.unmapped.id,
    scope: campuses.a1,
  },
  unselected: {
    name: "Test Cohort Unselected",
    studentId: "40000000-0000-4000-8000-000000000006",
    enrollmentId: "50000000-0000-4000-8000-000000000006",
    sourceClassId: classes.source.id,
    scope: campuses.a1,
  },
};

export const historicalTransfer = {
  studentId: "40000000-0000-4000-8000-000000000007",
  name: "Test Certificate Student",
  fromClass: "Grade 5",
  toClass: "Grade 6",
  scope: campuses.a1,
  effectiveDate: "2026-02-15",
  recordedDate: "2026-02-18",
  effectiveDateLabel: "15 February 2026",
  recordedDateLabel: "18 February 2026",
};
