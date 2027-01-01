export const advance = {
  sourceYear: "91000000-0000-4000-8000-000000000001",
  targetYear: "91000000-0000-4000-8000-000000000002",
  sourceClass: "92000000-0000-4000-8000-000000000001",
  targetClass: "92000000-0000-4000-8000-000000000002",
  student: "93000000-0000-4000-8000-000000000001",
  enrollment: "94000000-0000-4000-8000-000000000001",
  graduateStudent: "93000000-0000-4000-8000-000000000002",
  graduateEnrollment: "94000000-0000-4000-8000-000000000002",
  count: 2000,
} as const;

export function schoolToday() {
  return new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeZone: "Asia/Karachi" }).format(new Date());
}

export const postBoundary = {
  sourceYear: "91000000-0000-4000-8000-000000000003",
  sourceClass: "92000000-0000-4000-8000-000000000003",
  student: "93000000-0000-4000-8000-000000000003",
  enrollment: "94000000-0000-4000-8000-000000000003",
} as const;
