import type { DatabaseRowRecord } from "./phase4-types";

function readCellText(row: DatabaseRowRecord, propName: string): string {
  const v = row.values[propName];
  if (typeof v === "string") return v.trim();
  if (typeof v === "number") return String(v);
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (Array.isArray(v)) return v.join(", ").trim();
  if (v && typeof v === "object" && "start" in v) {
    return String(v.start ?? "").trim();
  }
  return "";
}

function localTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function isCompletedTaskRow(row: DatabaseRowRecord): boolean {
  const s = readCellText(row, "Status").toLowerCase();
  return s === "completed" || s === "done";
}

export function isOpenTaskRow(row: DatabaseRowRecord): boolean {
  const s = readCellText(row, "Status").toLowerCase();
  return s !== "completed" && s !== "done" && s !== "cancelled" && s !== "deferred";
}

export function isUpcomingMeetingRow(row: DatabaseRowRecord): boolean {
  const s = readCellText(row, "Status").toLowerCase();
  if (s === "completed" || s === "held" || s === "cancelled") return false;
  const dateStr = readCellText(row, "Meeting Date");
  if (!dateStr) return true;
  return dateStr.slice(0, 10) >= localTodayIso();
}

export function isPendingDecisionRow(row: DatabaseRowRecord): boolean {
  const st = readCellText(row, "Approval Status");
  return (
    st === "Awaiting Approval" ||
    st === "Proposal / Draft" ||
    st === "Pending Approval" ||
    st === "Under Review"
  );
}

export function isPendingReportRow(row: DatabaseRowRecord): boolean {
  const st = readCellText(row, "Review Status").toLowerCase();
  return st !== "reviewed" && st !== "approved";
}

export function isActiveProjectRow(row: DatabaseRowRecord): boolean {
  const s = readCellText(row, "Status").toLowerCase();
  return s !== "completed" && s !== "done" && s !== "cancelled";
}

export function isMediaAwaitingApprovalRow(row: DatabaseRowRecord): boolean {
  const st = readCellText(row, "Approval Status").toLowerCase();
  return st === "awaiting approval" || st === "pending approval" || st === "draft" || !st;
}

export function isPendingMediaForProRow(row: DatabaseRowRecord): boolean {
  const approval = readCellText(row, "Approval Status").toLowerCase();
  const status = readCellText(row, "Status").toLowerCase();
  if (approval === "rejected" || status === "published" || status === "posted" || status === "archived") {
    return false;
  }
  return true;
}

export function isPendingCaptureRow(row: DatabaseRowRecord): boolean {
  const proc = readCellText(row, "Processing Status").toLowerCase();
  const ver = readCellText(row, "Verification Status").toLowerCase();
  return (
    proc !== "processed" &&
    proc !== "completed" &&
    proc !== "archived" &&
    ver !== "processed"
  );
}

export function isPendingHandoverRow(row: DatabaseRowRecord): boolean {
  const st = readCellText(row, "Account and Access Transfer Status").toLowerCase();
  return st !== "completed" && st !== "verified" && st !== "done";
}

export function isOpenSupportCaseRow(row: DatabaseRowRecord): boolean {
  const st = readCellText(row, "Status").toLowerCase();
  return st !== "resolved" && st !== "closed" && st !== "completed";
}

export function isPendingTransactionRow(row: DatabaseRowRecord): boolean {
  const st = readCellText(row, "Verification Status").toLowerCase();
  return st === "awaiting verification" || st === "pending" || !st;
}

export function isTaskAssignedToOffice(
  row: DatabaseRowRecord,
  officeName: string | null | undefined
): boolean {
  if (!officeName) return false;
  const officeLower = officeName.toLowerCase();
  const dept = readCellText(row, "Department / Office").toLowerCase();
  if (!dept) return false;
  if (
    (officeLower.includes("presidency") || officeLower.includes("president")) &&
    (dept.includes("presidency") || dept.includes("president"))
  ) {
    return true;
  }
  if (
    officeLower.includes("general secretar") &&
    dept.includes("general secretar")
  ) {
    return true;
  }
  if (
    (officeLower.includes("financial") || officeLower.includes("finance") || officeLower.includes("treasurer")) &&
    (dept.includes("finance") || dept.includes("financial") || dept.includes("treasurer"))
  ) {
    return true;
  }
  if (
    (officeLower.includes("public relations") || /\bpro\b/.test(officeLower)) &&
    (dept.includes("public relations") || /\bpro\b/.test(dept))
  ) {
    return true;
  }
  const officeShort = officeLower
    .replace("office of the ", "")
    .replace(" secretary", "")
    .replace(" (pro)", "")
    .trim();
  return Boolean(officeShort && dept.includes(officeShort));
}
