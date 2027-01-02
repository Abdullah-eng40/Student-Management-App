export const managedRoles = ["approver", "registrar", "cashier", "academic_coordinator", "attendance", "hr", "inventory"] as const;
export const memberStatuses = ["pending", "active", "suspended", "revoked"] as const;
export type Role = "owner" | typeof managedRoles[number];
export type Capability = "session" | "tenant:manage" | "admissions" | "roster:view" | "student-records" | "announcements" | "private-files" | "catalog" | "catalog:staff-write" | "staff-documents";

export function permits(role: Role, capability: Capability): boolean {
  switch (capability) {
    case "session": return role === "owner" || managedRoles.includes(role);
    case "tenant:manage": return role === "owner";
    case "catalog": return role === "academic_coordinator" || permits(role, "catalog:staff-write");
    case "catalog:staff-write": return role === "owner" || role === "approver" || role === "registrar";
    case "staff-documents": return false;
    case "admissions":
    case "announcements":
    case "private-files":
    case "student-records": return role === "owner" || role === "approver" || role === "registrar";
    case "roster:view": return role === "cashier" || permits(role, "student-records");
  }
}
