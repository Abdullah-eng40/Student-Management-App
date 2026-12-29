export const origin = "http://127.0.0.1:3100";

export type TestActor = "approver" | "registrar" | "other-campus" | "other-school";

export const applications = {
  accepted: { id: "10000000-0000-4000-8000-000000000001", admissionNo: "TEST-AD-001" },
  rejected: { id: "10000000-0000-4000-8000-000000000002", admissionNo: "TEST-AD-002" },
  duplicate: { id: "10000000-0000-4000-8000-000000000003", admissionNo: "TEST-AD-003" },
};

export const years = {
  source: { id: "20000000-0000-4000-8000-000000000001", label: "2025–26" },
  target: { id: "20000000-0000-4000-8000-000000000002", label: "2026–27" },
};

export const classes = {
  source: { id: "30000000-0000-4000-8000-000000000001", label: "Grade 7 (2025–26)" },
  promoted: { id: "30000000-0000-4000-8000-000000000002", label: "Grade 8 (2026–27)" },
  repeated: { id: "30000000-0000-4000-8000-000000000003", label: "Grade 7 (2026–27)" },
  terminal: { id: "30000000-0000-4000-8000-000000000004", label: "Grade 12 (2025–26)" },
  unmapped: { id: "30000000-0000-4000-8000-000000000005", label: "Grade 6 (2025–26)" },
};

export const cohort = {
  promote: {
    name: "Test Cohort Promote",
    studentId: "40000000-0000-4000-8000-000000000001",
    enrollmentId: "50000000-0000-4000-8000-000000000001",
    sourceClassId: classes.source.id,
  },
  repeat: {
    name: "Test Cohort Repeat",
    studentId: "40000000-0000-4000-8000-000000000002",
    enrollmentId: "50000000-0000-4000-8000-000000000002",
    sourceClassId: classes.source.id,
  },
  hold: {
    name: "Test Cohort Hold",
    studentId: "40000000-0000-4000-8000-000000000003",
    enrollmentId: "50000000-0000-4000-8000-000000000003",
    sourceClassId: classes.source.id,
  },
  graduate: {
    name: "Test Cohort Graduate",
    studentId: "40000000-0000-4000-8000-000000000004",
    enrollmentId: "50000000-0000-4000-8000-000000000004",
    sourceClassId: classes.terminal.id,
  },
  unmapped: {
    name: "Test Cohort Unmapped",
    studentId: "40000000-0000-4000-8000-000000000005",
    enrollmentId: "50000000-0000-4000-8000-000000000005",
    sourceClassId: classes.unmapped.id,
  },
  unselected: {
    name: "Test Cohort Unselected",
    studentId: "40000000-0000-4000-8000-000000000006",
    enrollmentId: "50000000-0000-4000-8000-000000000006",
    sourceClassId: classes.source.id,
  },
};

export const historicalTransfer = {
  studentId: "40000000-0000-4000-8000-000000000007",
  name: "Test Certificate Student",
  fromClass: "Grade 5",
  toClass: "Grade 6",
  effectiveDateLabel: "15 February 2026",
  recordedDateLabel: "18 February 2026",
};
