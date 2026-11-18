import type { Database } from "@/integrations/supabase/types";

export type AppRole = Database["public"]["Enums"]["app_role"];
export type LeaveType = Database["public"]["Enums"]["leave_type"];
export type LeaveStatus = Database["public"]["Enums"]["leave_status"];
export type FacultyStatus = Database["public"]["Enums"]["faculty_status"];
export type AppraisalStatus = Database["public"]["Enums"]["appraisal_status"];

export const ROLES: AppRole[] = ["admin", "principal", "hod", "faculty"];
export const ROLE_LABEL: Record<AppRole, string> = {
  admin: "Administrator",
  principal: "Principal",
  hod: "HOD",
  faculty: "Faculty",
};

export const LEAVE_TYPES: LeaveType[] = ["casual", "sick", "earned", "duty"];
export const LEAVE_LABEL: Record<LeaveType, string> = {
  casual: "Casual",
  sick: "Sick",
  earned: "Earned",
  duty: "On duty",
};

export const LEAVE_STATUS_VARIANT: Record<LeaveStatus, "warning" | "success" | "danger" | "muted"> = {
  pending: "warning",
  approved: "success",
  rejected: "danger",
  cancelled: "muted",
};

export const FACULTY_STATUS_LABEL: Record<FacultyStatus, string> = {
  active: "Active",
  on_leave: "On leave",
  inactive: "Inactive",
};

export const APPRAISAL_STATUS_VARIANT: Record<AppraisalStatus, "muted" | "info" | "success"> = {
  draft: "muted",
  submitted: "info",
  reviewed: "success",
};

export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export const DESIGNATIONS = [
  "Professor",
  "Associate Professor",
  "Assistant Professor",
  "Lecturer",
  "Lab Instructor",
  "Visiting Faculty",
];

/** Weekly teaching-hour target used for workload utilisation. */
export const WORKLOAD_TARGET_HOURS = 16;

export function currentAcademicYear(d = new Date()): string {
  const y = d.getFullYear();
  // Academic year starts in July.
  return d.getMonth() >= 6 ? `${y}-${String(y + 1).slice(2)}` : `${y - 1}-${String(y).slice(2)}`;
}

export function errorMessage(e: unknown): string {
  if (e && typeof e === "object" && "message" in e) return String((e as { message: unknown }).message);
  return "Something went wrong";
}
