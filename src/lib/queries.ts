import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

// Compatibility read layer: adapt the live Supabase schema to the legacy UI row shapes.
// The database is the source of truth; missing legacy fields are deliberately normalized.
const db = supabase as any;

export const departmentsQuery = queryOptions({
  queryKey: ["departments"],
  queryFn: async () => {
    const { data, error } = await db.from("departments").select("*").order("name");
    if (error) throw error;
    const { data: heads, error: headError } = await db.from("profiles").select("id,full_name,department_id").eq("role", "hod");
    if (headError) throw headError;
    return (data ?? []).map((d: any) => {
      const head = (heads ?? []).find((h: any) => h.department_id === d.id);
      return { ...d, hod_id: head?.id ?? null, hod: head ? { ...head, avatar_url: null } : null };
    });
  },
});

export const facultyQuery = queryOptions({
  queryKey: ["faculty"],
  queryFn: async () => {
    const { data, error } = await db.from("profiles")
      .select("*, department:departments(id,name,code), employment:faculty(id,employee_code,designation,specialization,qualification,date_of_joining)")
      .order("full_name");
    if (error) throw error;
    return (data ?? []).map((p: any) => {
      const emp = p.employment ?? {};
      const role = p.role ?? "faculty";
      return {
        ...p,
        ...emp,
        id: p.id,
        employment_record_id: emp.id ?? null,
        employment: undefined,
        employee_code: emp.employee_code ?? null,
        designation: emp.designation ?? null,
        specialization: emp.specialization ?? null,
        qualification: emp.qualification ?? null,
        joining_date: emp.date_of_joining ?? null,
        date_of_joining: emp.date_of_joining ?? null,
        avatar_url: null,
        approved: p.is_active === true,
        status: p.is_active === true ? "active" : "inactive",
        user_roles: [{ role }],
      };
    });
  },
});
export type FacultyRow = Awaited<ReturnType<NonNullable<typeof facultyQuery.queryFn>>>[number];

export const coursesQuery = queryOptions({
  queryKey: ["courses"],
  queryFn: async () => {
    const { data, error } = await db.from("courses")
      .select("*, department:departments(id,name,code)")
      .order("course_code");
    if (error) throw error;
    return (data ?? []).map((c: any) => ({ ...c, code: c.course_code, name: c.course_name, course_type: "Course", hours_per_week: 0 }));
  },
});

export const allocationsQuery = queryOptions({
  queryKey: ["allocations"],
  queryFn: async () => {
    const { data, error } = await db.from("workload_assignments")
      .select("*, course:courses(id,course_code,course_name,department_id,credits), faculty:profiles!workload_assignments_faculty_profile_id_fkey(id,full_name,department_id)")
      .order("academic_year", { ascending: false });
    if (error) throw error;
    return (data ?? []).map((a: any) => ({
      ...a,
      faculty_id: a.faculty_profile_id,
      section: a.assignment_type ?? "",
      hours_per_week: Number(a.weekly_hours ?? 0),
      course: a.course ? { ...a.course, code: a.course.course_code, name: a.course.course_name } : null,
      faculty: a.faculty ? { ...a.faculty, avatar_url: null } : null,
    }));
  },
});
export type AllocationRow = Awaited<ReturnType<NonNullable<typeof allocationsQuery.queryFn>>>[number];

export const slotsQuery = queryOptions({
  queryKey: ["timetable"],
  queryFn: async () => {
    const { data, error } = await db.from("timetable_entries")
      .select("*, course:courses(id,course_code,course_name,department_id), faculty:profiles!timetable_entries_faculty_profile_id_fkey(id,full_name)")
      .order("day_of_week").order("start_time");
    if (error) throw error;
    return (data ?? []).map((s: any) => ({
      ...s,
      allocation: {
        id: s.id,
        section: "",
        academic_year: s.academic_year,
        faculty_id: s.faculty_profile_id,
        course: s.course ? { ...s.course, code: s.course.course_code, name: s.course.course_name } : null,
        faculty: s.faculty,
      },
    }));
  },
});
export type SlotRow = Awaited<ReturnType<NonNullable<typeof slotsQuery.queryFn>>>[number];

export const leaveRequestsQuery = queryOptions({
  queryKey: ["leave-requests"],
  queryFn: async () => {
    const { data, error } = await db.from("leave_requests")
      .select("*, leaveType:leave_types(id,name,code), applicant:profiles!leave_requests_faculty_profile_id_fkey(id,full_name,department_id,department:departments(id,name,code)), reviewer:profiles!leave_requests_approver_profile_id_fkey(id,full_name)")
      .order("created_at", { ascending: false }).limit(1000);
    if (error) throw error;
    return (data ?? []).map((l: any) => ({
      ...l,
      user_id: l.faculty_profile_id,
      leave_type: ({ CL: "casual", SL: "sick", EL: "earned" } as Record<string, string>)[l.leaveType?.code] ?? "casual",
      days: Number(l.days_requested ?? 0),
      reviewer_comment: l.approver_comment,
      attachment_path: null,
      applicant: l.applicant ? { ...l.applicant, avatar_url: null } : null,
      department: l.applicant?.department ?? null,
      reviewer: l.reviewer,
    }));
  },
});
export type LeaveRow = Awaited<ReturnType<NonNullable<typeof leaveRequestsQuery.queryFn>>>[number];

export const leaveBalancesQuery = queryOptions({
  queryKey: ["leave-balances"],
  queryFn: async () => {
    const { data, error } = await db.from("leave_balances")
      .select("*, leaveType:leave_types(id,name,code), person:profiles!leave_balances_faculty_profile_id_fkey(id,full_name,department_id)")
      .order("leave_year", { ascending: false });
    if (error) throw error;
    const { data: approved, error: leaveError } = await db.from("leave_requests")
      .select("faculty_profile_id,leave_type_id,days_requested,status");
    if (leaveError) throw leaveError;
    return (data ?? []).map((b: any) => {
      const used = (approved ?? []).filter((l: any) => l.faculty_profile_id === b.faculty_profile_id && l.leave_type_id === b.leave_type_id && l.status === "approved")
        .reduce((sum: number, l: any) => sum + Number(l.days_requested ?? 0), 0);
      const code = b.leaveType?.code;
      return {
        ...b,
        user_id: b.faculty_profile_id,
        year: b.leave_year,
        allotted: Number(b.allotted_days ?? 0),
        used,
        leave_type: ({ CL: "casual", SL: "sick", EL: "earned" } as Record<string, string>)[code] ?? "casual",
      };
    });
  },
});

export const appraisalsQuery = queryOptions({
  queryKey: ["appraisals"],
  queryFn: async () => {
    const { data, error } = await db.from("appraisals")
      .select("*, faculty:profiles!appraisals_faculty_profile_id_fkey(id,full_name,department_id), reviewer:profiles!appraisals_reviewer_profile_id_fkey(id,full_name)")
      .order("appraisal_period", { ascending: false });
    if (error) throw error;
    return (data ?? []).map((a: any) => ({ ...a, faculty_id: a.faculty_profile_id, academic_year: a.appraisal_period }));
  },
});
export type AppraisalRow = Awaited<ReturnType<NonNullable<typeof appraisalsQuery.queryFn>>>[number];

export const profileQuery = (id: string) =>
  queryOptions({
    queryKey: ["profile", id],
    queryFn: async () => {
      const { data, error } = await db.from("profiles")
        .select("*, department:departments(id,name,code), employment:faculty(id,employee_code,designation,specialization,qualification,date_of_joining)")
        .eq("id", id).maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const emp = data.employment ?? {};
      return {
        ...data,
        ...emp,
        id: data.id,
        employment_record_id: emp.id ?? null,
        employment: undefined,
        employee_code: emp.employee_code ?? null,
        designation: emp.designation ?? null,
        specialization: emp.specialization ?? null,
        qualification: emp.qualification ?? null,
        joining_date: emp.date_of_joining ?? null,
        avatar_url: null,
        approved: data.is_active === true,
        status: data.is_active === true ? "active" : "inactive",
        user_roles: [{ role: data.role ?? "faculty" }],
      };
    },
  });
