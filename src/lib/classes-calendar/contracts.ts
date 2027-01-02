import { z } from "zod";

const id = z.uuid();
export const schoolDate = z.iso.date();
const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const title = z.string().max(300).transform(value => value.trim().replace(/\s+/gu, " "))
  .pipe(z.string().min(1).max(120).refine(value => !/[\p{Cc}\p{Cs}]/u.test(value)));
const employeeNo = z.string().trim().min(1).max(64).refine(value => !/[\p{Cc}\p{Cs}]/u.test(value));
const dates = { startsOn: schoolDate, endsOn: schoolDate };
const orderedDates = (row: { startsOn?: string; endsOn?: string | null }) => !row.startsOn || !row.endsOn || row.startsOn <= row.endsOn;
const edit = { id, version: z.number().int().min(1).max(2_147_483_646), archived: z.literal(true).optional() };
const range = z.strictObject({ day: z.number().int().min(0).max(6), start: clock, end: clock })
  .refine(slot => slot.start < slot.end);
export const availability = z.array(range).max(42).refine(slots =>
  slots.every((slot, index) => !slots.slice(index + 1).some(other =>
    slot.day === other.day && slot.start < other.end && other.start < slot.end)));

export const catalogCreate = {
  years: z.strictObject({ name: title, ...dates }).refine(orderedDates),
  terms: z.strictObject({ name: title, yearId: id, ...dates }).refine(orderedDates),
  classes: z.strictObject({ name: title, yearId: id }),
  sections: z.strictObject({ name: title, classId: id }),
  subjects: z.strictObject({ name: title }),
  staff: z.strictObject({ name: title, employeeNo, availability: availability.optional() }),
  assignments: z.strictObject({
    classId: id, staffId: id, sectionId: id.optional(), subjectId: id.optional(),
    startsOn: schoolDate, endsOn: schoolDate.nullable().optional(), isPrimary: z.boolean().optional(),
  }).refine(orderedDates),
  calendar: z.strictObject({ date: schoolDate, name: title, isWorking: z.boolean() }),
};
export type CatalogResource = keyof typeof catalogCreate;

export const catalogEdit = {
  years: z.strictObject({ ...edit, name: title.optional(), startsOn: schoolDate.optional(), endsOn: schoolDate.optional() }).refine(orderedDates),
  terms: z.strictObject({ ...edit, name: title.optional(), startsOn: schoolDate.optional(), endsOn: schoolDate.optional() }).refine(orderedDates),
  classes: z.strictObject({ ...edit, name: title.optional() }),
  sections: z.strictObject({ ...edit, name: title.optional() }),
  subjects: z.strictObject({ ...edit, name: title.optional() }),
  staff: z.strictObject({ ...edit, name: title.optional(), active: z.boolean().optional(), availability: availability.optional() }),
  assignments: z.strictObject({ ...edit, endsOn: schoolDate.nullable().optional(), isPrimary: z.boolean().optional() }),
  calendar: z.strictObject({ ...edit, name: title.optional(), isWorking: z.boolean().optional() }),
};

export const catalogList = z.strictObject({
  id: id.optional(), yearId: id.optional(), classId: id.optional(), staffId: id.optional(),
  after: id.optional(), limit: z.coerce.number().int().min(1).max(100).default(20),
  asOf: schoolDate.optional(), date: schoolDate.optional(),
  includeArchived: z.enum(["true", "false"]).optional(),
  history: z.enum(["true", "false"]).optional(),
});
export type CatalogQuery = z.infer<typeof catalogList>;

export const calendarSettings = z.strictObject({
  version: z.number().int().min(0).max(2_147_483_646),
  timezone: z.string().trim().min(1).max(100),
  classLabel: z.enum(["class", "batch"]),
  workingWeekdays: z.array(z.number().int().min(0).max(6)).max(7)
    .refine(v => new Set(v).size === v.length).nullable(),
});

export function isAssignmentActive(row: {
  starts_on: string; ends_on: string | null; archived_at: string | null; staff_active: boolean;
}, date: string) {
  return row.staff_active && !row.archived_at && row.starts_on <= date && (!row.ends_on || date <= row.ends_on);
}

export type CatalogRecord = {
  id: string; version: number; archived_at: string | null;
  name?: string; employee_no?: string; staff_id?: string; staff_name?: string; staff_active?: boolean;
  active?: boolean; is_primary?: boolean; availability?: z.infer<typeof availability>;
  year_id?: string; parent_name?: string; class_id?: string; class_name?: string; section_id?: string | null;
  subject_id?: string | null; starts_on?: string; ends_on?: string | null;
  date?: string; is_working?: boolean; active_students?: number; active_assignments?: number;
  history?: { effective_from: string; effective_to: string | null; id: string; student_id: string }[];
};
export type CatalogPage = { items: CatalogRecord[]; next: string | null };
export type SchoolDay = {
  date: string; today: string; timezone: string; class_label: "class" | "batch"; version: number;
  working_weekdays: number[] | null; working: boolean | null; override: CatalogRecord | null;
};
