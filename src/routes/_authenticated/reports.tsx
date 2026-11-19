import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, FileBarChart2 } from "lucide-react";
import { useMe } from "@/lib/auth";
import { facultyQuery, leaveRequestsQuery, allocationsQuery, coursesQuery, departmentsQuery } from "@/lib/queries";
import { downloadCSV } from "@/lib/csv";
import { EmptyState, LoadingRows, PageHeader, StatCard } from "@/components/app/page";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/_authenticated/reports")({
  head: () => ({ meta: [{ title: "Reports — FacultyHub" }, { name: "description", content: "Faculty, leave, workload and course reports." }] }),
  component: ReportsPage,
});

function ReportsPage() {
  const { isAdmin, canViewAll, isHod, departmentId } = useMe();
  const faculty = useQuery(facultyQuery);
  const leaves = useQuery(leaveRequestsQuery);
  const allocations = useQuery(allocationsQuery);
  const courses = useQuery(coursesQuery);
  const departments = useQuery(departmentsQuery);
  const loading = [faculty, leaves, allocations, courses, departments].some((q) => q.isLoading);
  const f = faculty.data ?? [];
  const l = leaves.data ?? [];
  const a = allocations.data ?? [];
  const c = courses.data ?? [];
  const d = departments.data ?? [];
  const visibleFaculty = f.filter((p) => canViewAll || (isHod && p.department_id === departmentId));
  const visibleLeaves = l.filter((x) => canViewAll || (isHod && x.applicant?.department_id === departmentId));
  const visibleAllocations = a.filter((x) => canViewAll || (isHod && x.course?.department_id === departmentId));
  const visibleCourses = c.filter((x) => canViewAll || (isHod && x.department_id === departmentId));
  const byDept = useMemo(() => d.map((dep) => ({
    name: dep.name,
    code: dep.code,
    faculty: visibleFaculty.filter((p) => p.department_id === dep.id).length,
    courses: visibleCourses.filter((course) => course.department_id === dep.id).length,
    weeklyHours: visibleAllocations.filter((assignment) => assignment.course?.department_id === dep.id).reduce((sum, x) => sum + Number(x.hours_per_week || 0), 0),
  })), [d, visibleFaculty, visibleCourses, visibleAllocations]);
  const counts = {
    pending: visibleLeaves.filter((x) => x.status === "pending").length,
    approved: visibleLeaves.filter((x) => x.status === "approved").length,
    rejected: visibleLeaves.filter((x) => x.status === "rejected").length,
    activeFaculty: visibleFaculty.filter((x) => x.status === "active").length,
  };
  return (
    <div className="space-y-5">
      <PageHeader title="Reports" description="Live summaries for faculty, departments, leave and teaching workload." actions={<Button variant="outline" onClick={() => downloadCSV("facultyhub-department-report", ["Department", "Code", "Faculty", "Courses", "Weekly hours"], byDept.map((x) => [x.name,x.code,x.faculty,x.courses,x.weeklyHours]))}><Download /> Export CSV</Button>} />
      {loading ? <LoadingRows /> : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Active faculty" value={counts.activeFaculty} icon={FileBarChart2} />
            <StatCard label="Courses" value={visibleCourses.length} />
            <StatCard label="Pending leave" value={counts.pending} />
            <StatCard label="Weekly workload" value={visibleAllocations.reduce((sum,x)=>sum+Number(x.hours_per_week||0),0)} hint="Teaching hours" />
          </div>
          <div className="surface-card divide-y">
            <div className="p-5"><h2 className="font-semibold">Department summary</h2><p className="text-sm text-muted-foreground">Counts reflect the records visible to your role.</p></div>
            {byDept.length===0 ? <EmptyState icon={FileBarChart2} title="No department data" /> : byDept.map((x) => <div key={x.code} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><p className="font-semibold">{x.name} <Badge variant="muted">{x.code}</Badge></p><p className="text-xs text-muted-foreground">{x.courses} courses · {x.weeklyHours} weekly teaching hours</p></div><p className="text-sm">{x.faculty} faculty</p></div>)}
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="surface-card p-5"><p className="text-sm text-muted-foreground">Leave approved</p><p className="mt-1 text-2xl font-semibold">{counts.approved}</p></div>
            <div className="surface-card p-5"><p className="text-sm text-muted-foreground">Leave pending</p><p className="mt-1 text-2xl font-semibold">{counts.pending}</p></div>
            <div className="surface-card p-5"><p className="text-sm text-muted-foreground">Leave rejected</p><p className="mt-1 text-2xl font-semibold">{counts.rejected}</p></div>
          </div>
        </>
      )}
    </div>
  );
}
