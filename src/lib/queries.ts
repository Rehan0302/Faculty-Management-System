import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Shared reads. Every query runs as the signed-in user, so row-level security decides what comes back. */

export const departmentsQuery = queryOptions({
  queryKey: ["departments"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("departments")
      .select("*, hod:profiles!departments_hod_id_fkey(id, full_name, avatar_url)")
      .order("name");
    if (error) throw error;
    return data;
  },
});

export const facultyQuery = queryOptions({
  queryKey: ["faculty"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("profiles")
      .select("*, department:departments!profiles_department_id_fkey(id, name, code), user_roles(role)")
      .order("full_name");
    if (error) throw error;
    return data;
  },
});
export type FacultyRow = Awaited<ReturnType<NonNullable<typeof facultyQuery.queryFn>>>[number];

export const coursesQuery = queryOptions({
  queryKey: ["courses"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("courses")
      .select("*, department:departments(id, name, code)")
      .order("code");
    if (error) throw error;
    return data;
  },
});

export const allocationsQuery = queryOptions({
  queryKey: ["allocations"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("course_allocations")
      .select(
        "*, course:courses(id, code, name, department_id, credits, course_type), faculty:profiles!course_allocations_faculty_id_fkey(id, full_name, department_id, avatar_url)",
      )
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  },
});
export type AllocationRow = Awaited<ReturnType<NonNullable<typeof allocationsQuery.queryFn>>>[number];

export const slotsQuery = queryOptions({
  queryKey: ["timetable"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("timetable_slots")
      .select(
        "*, allocation:course_allocations(id, section, academic_year, faculty_id, course:courses(code, name, department_id), faculty:profiles!course_allocations_faculty_id_fkey(id, full_name))",
      )
      .order("day_of_week")
      .order("start_time");
    if (error) throw error;
    return data;
  },
});
export type SlotRow = Awaited<ReturnType<NonNullable<typeof slotsQuery.queryFn>>>[number];

export const leaveRequestsQuery = queryOptions({
  queryKey: ["leave-requests"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("leave_requests")
      .select(
        "*, applicant:profiles!leave_requests_user_id_fkey(id, full_name, avatar_url, designation), reviewer:profiles!leave_requests_reviewer_id_fkey(id, full_name), department:departments(id, name, code)",
      )
      .order("created_at", { ascending: false })
      .limit(1000);
    if (error) throw error;
    return data;
  },
});
export type LeaveRow = Awaited<ReturnType<NonNullable<typeof leaveRequestsQuery.queryFn>>>[number];

export const leaveBalancesQuery = queryOptions({
  queryKey: ["leave-balances"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("leave_balances")
      .select("*, person:profiles(id, full_name, department_id)")
      .order("year", { ascending: false });
    if (error) throw error;
    return data;
  },
});

export const appraisalsQuery = queryOptions({
  queryKey: ["appraisals"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("appraisals")
      .select(
        "*, faculty:profiles!appraisals_faculty_id_fkey(id, full_name, avatar_url, department_id, designation), reviewer:profiles!appraisals_reviewer_id_fkey(id, full_name)",
      )
      .order("academic_year", { ascending: false });
    if (error) throw error;
    return data;
  },
});
export type AppraisalRow = Awaited<ReturnType<NonNullable<typeof appraisalsQuery.queryFn>>>[number];

export const profileQuery = (id: string) =>
  queryOptions({
    queryKey: ["profile", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*, department:departments!profiles_department_id_fkey(id, name, code), user_roles(role)")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
