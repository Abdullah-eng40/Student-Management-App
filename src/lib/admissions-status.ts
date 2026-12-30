export const applicationStatuses = [
  "enquiry", "application", "documents_requested", "documents_received", "review",
  "accepted", "rejected", "withdrawn", "admitted",
] as const;

export type ApplicationStatus = typeof applicationStatuses[number];

const transitions: Record<ApplicationStatus, readonly ApplicationStatus[]> = {
  enquiry: ["application", "withdrawn"],
  application: ["documents_requested", "review", "withdrawn"],
  documents_requested: ["documents_received", "withdrawn"],
  documents_received: ["review", "withdrawn"],
  review: ["accepted", "rejected", "documents_requested", "withdrawn"],
  accepted: ["withdrawn"],
  rejected: [],
  withdrawn: [],
  admitted: [],
};

export function isDecision(status: ApplicationStatus) {
  return status === "accepted" || status === "rejected";
}

export function nextIntakeStatuses(status: ApplicationStatus, canApprove: boolean) {
  if (status === "accepted" && !canApprove) return [];
  return transitions[status].filter((candidate) => canApprove || !isDecision(candidate));
}

export function statusLabel(status: ApplicationStatus) {
  return status.charAt(0).toUpperCase() + status.slice(1).replaceAll("_", " ");
}
