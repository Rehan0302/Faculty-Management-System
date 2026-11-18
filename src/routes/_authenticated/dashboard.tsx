import { useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { format, startOfMonth, subMonths } from "date-fns";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, XAxis, YAxis } from "recharts";
import { BookOpen, Building2, CalendarClock, CalendarDays, Clock, Hourglass, Star, Users } from "lucide-react";
import { useMe, primaryRole } from "@/lib/auth";
import {
  allocationsQuery,
  appraisalsQuery,
  coursesQuery,
  departmentsQuery,
  facultyQuery,
  leaveBalancesQuery,
  leaveRequestsQuery,
  slotsQuery,
} from "@/lib/queries";
import { DAYS, LEAVE_LABEL, LEAVE_STATUS_VARIANT, LEAVE_TYPES, ROLE_LABEL } from "@/lib/constants";
import { EmptyState, Panel, StatCard } from "@/components/app/page";
import { UserAvatar } from "@/components/app/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — FacultyHub" },
      { name: "description", content: "Key figures for faculty, leave, workload and appraisals." },
      { property: "og:title", content: "Dashboard — FacultyHub" },
      { property: "og:description", content: "Key figures for faculty, leave, workload and appraisals." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Dashboard,
});

const trendConfig = {
  approved: { label: "Approved", color: "var(--chart-3)" },
  pending: { label: "Pending", color: "var(--chart-4)" },
  rejected: { label: "Rejected", color: "var(--destructive)" },
} satisfies ChartConfig;
const deptConfig = { count: { label: "Faculty", color: "var(--chart-1)" } } satisfies ChartConfig;
const typeConfig = {
  casual: { label: "Casual", color: "var(--chart-1)" },
  sick: { label: "Sick", color: "var(--chart-2)" },
  earned: { label: "Earned", color: "var(--chart-3)" },
  duty: { label: "On duty", color: "var(--chart-4)" },
} satisfies ChartConfig;

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function Dashboard() {
  const { me, roles, canViewAll, isHod, departmentId } = useMe();
  const faculty = useQuery(facultyQuery).data ?? [];
  const departments = useQuery(departmentsQuery).data ?? [];
  const leaves = useQuery(leaveRequestsQuery).data ?? [];
  const balances = useQuery(leaveBalancesQuery).data ?? [];
  const allocations = useQuery(allocationsQuery).data ?? [];
  const courses = useQuery(coursesQuery).data ?? [];
  const appraisals = useQuery(appraisalsQuery).data ?? [];
  const slots = useQuery(slotsQuery).data ?? [];
  const uid = me?.id;
  const year = new Date().getFullYear();

  const stats = useMemo(() => {
    const active = faculty.filter((f) => f.status === "active").length;
    const pendingVisible = leaves.filter((l) => l.status === "pending" && l.user_id !== uid).length;
    const avg = appraisals.length ? appraisals.reduce((s, a) => s + Number(a.overall_score ?? 0), 0) / appraisals.length : 0;
    const myAlloc = allocations.filter((a) => a.faculty_id === uid);
    const myHours = myAlloc.reduce((s, a) => s + a.hours_per_week, 0);
    const myBal = balances.filter((b) => b.user_id === uid && b.year === year);
    const myPending = leaves.filter((l) => l.user_id === uid && l.status === "pending");
    const available = myBal.reduce((s, b) => s + Number(b.allotted) - Number(b.used), 0) - myPending.reduce((s, l) => s + Number(l.days), 0);
    const deptFaculty = faculty.filter((f) => f.department_id === departmentId).length;
    const deptCourses = courses.filter((c) => c.department_id === departmentId).length;
    const deptHours = allocations.filter((a) => a.course?.department_id === departmentId).reduce((s, a) => s + a.hours_per_week, 0);
    return { active, pendingVisible, avg, myAlloc, myHours, available, myPending: myPending.length, deptFaculty, deptCourses, deptHours };
  }, [faculty, leaves, appraisals, allocations, balances, courses, uid, year, departmentId]);

  const byDept = useMemo(
    () =>
      departments.map((d) => ({ name: d.code, count: faculty.filter((f) => f.department_id === d.id).length })),
    [departments, faculty],
  );

  const trend = useMemo(() => {
    const months = Array.from({ length: 6 }, (_, i) => startOfMonth(subMonths(new Date(), 5 - i)));
    return months.map((m) => {
      const key = format(m, "yyyy-MM");
      const inMonth = leaves.filter((l) => l.start_date.startsWith(key));
      return {
        month: format(m, "MMM"),
        approved: inMonth.filter((l) => l.status === "approved").length,
        pending: inMonth.filter((l) => l.status === "pending").length,
        rejected: inMonth.filter((l) => l.status === "rejected").length,
      };
    });
  }, [leaves]);

  const byType = useMemo(
    () =>
      LEAVE_TYPES.map((t) => ({
        type: t,
        days: leaves.filter((l) => l.leave_type === t && l.status === "approved").reduce((s, l) => s + Number(l.days), 0),
        fill: `var(--color-${t})`,
      })).filter((x) => x.days > 0),
    [leaves],
  );

  const todayIdx = new Date().getDay(); // 0 = Sunday
  const today = slots.filter((s) => s.day_of_week === todayIdx && s.allocation?.faculty_id === uid);

  const role = primaryRole(roles);
  const first = (me?.profile?.full_name || "").split(" ")[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm text-muted-foreground">{format(new Date(), "EEEE, d MMMM yyyy")}</p>
          <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">
            {greeting()}
            {first ? `, ${first}` : ""}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="soft" className="px-3 py-1">{ROLE_LABEL[role]} view</Badge>
          <Button asChild>
            <Link to="/leaves">Apply for leave</Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {canViewAll ? (
          <>
            <StatCard label="Active faculty" value={stats.active} hint={`${faculty.length} people in the directory`} icon={Users} />
            <StatCard label="Departments" value={departments.length} hint={`${courses.length} courses offered`} icon={Building2} tone="info" />
            <StatCard label="Pending leave" value={stats.pendingVisible} hint="Awaiting a decision" icon={Hourglass} tone="warning" />
            <StatCard label="Avg. appraisal" value={stats.avg ? stats.avg.toFixed(1) : "—"} hint={`${appraisals.length} appraisal records`} icon={Star} tone="success" />
          </>
        ) : isHod ? (
          <>
            <StatCard label="Department faculty" value={stats.deptFaculty} icon={Users} />
            <StatCard label="Pending approvals" value={stats.pendingVisible} hint="From your department" icon={Hourglass} tone="warning" />
            <StatCard label="Department courses" value={stats.deptCourses} icon={BookOpen} tone="info" />
            <StatCard label="Weekly teaching hours" value={stats.deptHours} hint="Allocated across department" icon={Clock} tone="success" />
          </>
        ) : (
          <>
            <StatCard label="Leave available" value={Math.max(0, stats.available)} hint={`Days left in ${year}`} icon={CalendarDays} tone="success" />
            <StatCard label="Pending requests" value={stats.myPending} icon={Hourglass} tone="warning" />
            <StatCard label="My courses" value={stats.myAlloc.length} icon={BookOpen} />
            <StatCard label="Weekly hours" value={stats.myHours} hint="Allocated teaching load" icon={Clock} tone="info" />
          </>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Panel title="Leave requests" description="Last six months, by outcome" className="lg:col-span-3">
          <ChartContainer config={trendConfig} className="h-64 w-full">
            <AreaChart data={trend} margin={{ left: -20, right: 8 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis dataKey="month" tickLine={false} axisLine={false} />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <ChartLegend content={<ChartLegendContent />} />
              {(["approved", "pending", "rejected"] as const).map((k) => (
                <Area key={k} dataKey={k} type="monotone" stackId="1" stroke={`var(--color-${k})`} fill={`var(--color-${k})`} fillOpacity={0.25} />
              ))}
            </AreaChart>
          </ChartContainer>
        </Panel>
        <Panel title="Faculty by department" className="lg:col-span-2">
          <ChartContainer config={deptConfig} className="h-64 w-full">
            <BarChart data={byDept} margin={{ left: -20, right: 8 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis dataKey="name" tickLine={false} axisLine={false} />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar dataKey="count" fill="var(--color-count)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ChartContainer>
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title="Approved leave by type" description="Days taken">
          {byType.length === 0 ? (
            <EmptyState icon={CalendarDays} title="No approved leave yet" />
          ) : (
            <ChartContainer config={typeConfig} className="mx-auto h-56 w-full">
              <PieChart>
                <ChartTooltip content={<ChartTooltipContent nameKey="type" />} />
                <Pie data={byType} dataKey="days" nameKey="type" innerRadius={50} outerRadius={80} paddingAngle={3}>
                  {byType.map((d) => (
                    <Cell key={d.type} fill={d.fill} />
                  ))}
                </Pie>
                <ChartLegend content={<ChartLegendContent nameKey="type" />} />
              </PieChart>
            </ChartContainer>
          )}
        </Panel>

        <Panel title="Today's classes" description={todayIdx === 0 ? "Sunday — no classes" : DAYS[todayIdx - 1]}>
          {today.length === 0 ? (
            <EmptyState icon={CalendarClock} title="No classes today" text="Your weekly timetable appears here." />
          ) : (
            <ul className="space-y-2">
              {today.map((s) => (
                <li key={s.id} className="flex items-center justify-between rounded-lg border px-3 py-2.5">
                  <div>
                    <p className="text-sm font-semibold">{s.allocation?.course?.code} · {s.allocation?.course?.name}</p>
                    <p className="text-xs text-muted-foreground">Section {s.allocation?.section}{s.room ? ` · ${s.room}` : ""}</p>
                  </div>
                  <span className="text-xs font-semibold tabular text-primary">{s.start_time.slice(0, 5)}–{s.end_time.slice(0, 5)}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel
          title="Recent leave activity"
          actions={
            <Button asChild variant="ghost" size="sm">
              <Link to={canViewAll || isHod ? "/approvals" : "/leaves"}>View all</Link>
            </Button>
          }
        >
          {leaves.length === 0 ? (
            <EmptyState icon={CalendarDays} title="No leave requests yet" />
          ) : (
            <ul className="space-y-3">
              {leaves.slice(0, 5).map((l) => (
                <li key={l.id} className="flex items-center gap-3">
                  <UserAvatar name={l.applicant?.full_name} path={l.applicant?.avatar_url} className="h-8 w-8" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{l.applicant?.full_name}</p>
                    <p className="text-xs text-muted-foreground">
                      {LEAVE_LABEL[l.leave_type]} · {l.days} day(s) · {format(new Date(l.start_date), "d MMM")}
                    </p>
                  </div>
                  <Badge variant={LEAVE_STATUS_VARIANT[l.status]} className="capitalize">{l.status}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
