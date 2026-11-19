import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { BookOpen, Download, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/auth";
import { allocationsQuery, coursesQuery, departmentsQuery, facultyQuery } from "@/lib/queries";
import { WORKLOAD_TARGET_HOURS, currentAcademicYear, errorMessage } from "@/lib/constants";
import { downloadCSV } from "@/lib/csv";
import { EmptyState, LoadingRows, PageHeader } from "@/components/app/page";
import { UserAvatar } from "@/components/app/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export const Route = createFileRoute("/_authenticated/courses")({
  head: () => ({
    meta: [
      { title: "Courses & workload — FacultyHub" },
      { name: "description", content: "Course catalogue, teaching allocations and weekly workload per faculty member." },
      { property: "og:title", content: "Courses & workload — FacultyHub" },
      { property: "og:description", content: "Course catalogue, teaching allocations and weekly workload per faculty member." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CoursesPage,
});

type Course = Awaited<ReturnType<NonNullable<typeof coursesQuery.queryFn>>>[number];

function useCanManage() {
  const { isAdmin, isHod, departmentId } = useMe();
  return (deptId: string | null | undefined) => isAdmin || (isHod && !!deptId && deptId === departmentId);
}

function CoursesPage() {
  const { isAdmin, isHod, me } = useMe();
  const canManage = useCanManage();
  const qc = useQueryClient();
  const { data: courses = [], isLoading } = useQuery(coursesQuery);
  const { data: allocations = [] } = useQuery(allocationsQuery);
  const { data: faculty = [] } = useQuery(facultyQuery);
  const [editCourse, setEditCourse] = useState<Course | "new" | null>(null);
  const [allocOpen, setAllocOpen] = useState(false);
  const [year, setYear] = useState(currentAcademicYear());
  const manager = isAdmin || isHod;

  const years = useMemo(() => [...new Set([currentAcademicYear(), ...allocations.map((a) => a.academic_year)])].sort().reverse(), [allocations]);
  const yearAlloc = allocations.filter((a) => a.academic_year === year);

  const workload = useMemo(
    () =>
      faculty
        .map((f) => {
          const items = yearAlloc.filter((a) => a.faculty_id === f.id);
          return { f, items, hours: items.reduce((s, a) => s + a.hours_per_week, 0) };
        })
        .filter((w) => w.hours > 0 || manager)
        .sort((a, b) => b.hours - a.hours),
    [faculty, yearAlloc, manager],
  );

  const del = async (table: "courses" | "course_allocations", id: string) => {
    const { error } = await (supabase as any).from(table === "course_allocations" ? "workload_assignments" : table).delete().eq("id", id);
    if (error) return void toast.error(error.message);
    toast.success("Removed");
    qc.invalidateQueries({ queryKey: [table === "courses" ? "courses" : "allocations"] });
    qc.invalidateQueries({ queryKey: ["timetable"] });
  };

  return (
    <div>
      <PageHeader
        title="Courses & workload"
        description="Course catalogue and who teaches what, by academic year."
        actions={
          <>
            <Select value={year} onValueChange={setYear}>
              <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
              <SelectContent>{years.map((y) => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent>
            </Select>
            {manager ? (
              <>
                <Button variant="outline" onClick={() => setEditCourse("new")}><Plus /> Course</Button>
                <Button onClick={() => setAllocOpen(true)}><Plus /> Allocate</Button>
              </>
            ) : null}
          </>
        }
      />

      <Tabs defaultValue={manager ? "allocations" : "mine"}>
        <TabsList>
          {!manager ? <TabsTrigger value="mine">My courses</TabsTrigger> : null}
          <TabsTrigger value="allocations">Allocations</TabsTrigger>
          <TabsTrigger value="workload">Workload</TabsTrigger>
          <TabsTrigger value="courses">Catalogue</TabsTrigger>
        </TabsList>

        {!manager ? (
          <TabsContent value="mine" className="mt-4">
            <AllocTable rows={yearAlloc.filter((a) => a.faculty_id === me?.id)} canManage={() => false} onDelete={() => {}} />
          </TabsContent>
        ) : null}

        <TabsContent value="allocations" className="mt-4">
          <AllocTable rows={yearAlloc} canManage={canManage} onDelete={(id) => del("course_allocations", id)} />
        </TabsContent>

        <TabsContent value="workload" className="mt-4">
          <div className="surface-card">
            <div className="flex items-center justify-between border-b px-5 py-4">
              <p className="text-sm text-muted-foreground">Weekly teaching hours against a {WORKLOAD_TARGET_HOURS}-hour target.</p>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  downloadCSV(
                    `workload-${year}`,
                    ["Faculty", "Department", "Courses", "Weekly hours", "Utilisation %"],
                    workload.map((w) => [
                      w.f.full_name,
                      w.f.department?.code,
                      w.items.map((i) => `${i.course?.code}-${i.section}`).join("; "),
                      w.hours,
                      Math.round((w.hours / WORKLOAD_TARGET_HOURS) * 100),
                    ]),
                  )
                }
              >
                <Download /> CSV
              </Button>
            </div>
            {workload.length === 0 ? (
              <EmptyState icon={BookOpen} title="No allocations this year" />
            ) : (
              <ul className="divide-y">
                {workload.map((w) => {
                  const pct = Math.round((w.hours / WORKLOAD_TARGET_HOURS) * 100);
                  return (
                    <li key={w.f.id} className="flex flex-col gap-3 px-5 py-3 sm:flex-row sm:items-center">
                      <div className="flex min-w-0 items-center gap-3 sm:w-64">
                        <UserAvatar name={w.f.full_name} path={w.f.avatar_url} className="h-8 w-8" />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">{w.f.full_name}</p>
                          <p className="text-xs text-muted-foreground">{w.f.department?.code ?? "—"} · {w.items.length} course(s)</p>
                        </div>
                      </div>
                      <Progress value={Math.min(100, pct)} className="h-2 flex-1" />
                      <div className="flex items-center gap-2 sm:w-40 sm:justify-end">
                        <span className="text-sm font-semibold tabular">{w.hours} h</span>
                        <Badge variant={pct > 110 ? "danger" : pct >= 75 ? "success" : "warning"}>{pct}%</Badge>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </TabsContent>

        <TabsContent value="courses" className="mt-4">
          <div className="surface-card">
            {isLoading ? (
              <div className="p-4"><LoadingRows /></div>
            ) : courses.length === 0 ? (
              <EmptyState icon={BookOpen} title="No courses yet" />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-5">Code</TableHead>
                    <TableHead>Course</TableHead>
                    <TableHead className="hidden md:table-cell">Department</TableHead>
                    <TableHead className="hidden sm:table-cell">Sem</TableHead>
                    <TableHead className="hidden sm:table-cell">Credits</TableHead>
                    <TableHead>Hrs/wk</TableHead>
                    <TableHead className="w-24 pr-5" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {courses.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="pl-5 font-mono text-xs font-semibold">{c.code}</TableCell>
                      <TableCell>
                        <p className="font-medium">{c.name}</p>
                        <Badge variant={c.course_type === "Lab" ? "info" : "muted"} className="mt-1">{c.course_type}</Badge>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">{c.department?.code ?? "—"}</TableCell>
                      <TableCell className="hidden sm:table-cell tabular">{c.semester}</TableCell>
                      <TableCell className="hidden sm:table-cell tabular">{c.credits}</TableCell>
                      <TableCell className="tabular">{c.hours_per_week}</TableCell>
                      <TableCell className="pr-5">
                        {canManage(c.department_id) ? (
                          <div className="flex justify-end gap-1">
                            <Button variant="ghost" size="icon" aria-label="Edit" onClick={() => setEditCourse(c)}><Pencil /></Button>
                            <Button variant="ghost" size="icon" aria-label="Delete" onClick={() => confirm(`Delete ${c.code}?`) && del("courses", c.id)}>
                              <Trash2 className="text-destructive" />
                            </Button>
                          </div>
                        ) : null}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </TabsContent>
      </Tabs>

      {editCourse ? <CourseDialog course={editCourse === "new" ? null : editCourse} onClose={() => setEditCourse(null)} /> : null}
      {allocOpen ? <AllocateDialog year={year} onClose={() => setAllocOpen(false)} /> : null}
    </div>
  );
}

function AllocTable({
  rows,
  canManage,
  onDelete,
}: {
  rows: Awaited<ReturnType<NonNullable<typeof allocationsQuery.queryFn>>>;
  canManage: (dept: string | null | undefined) => boolean;
  onDelete: (id: string) => void;
}) {
  return (
    <div className="surface-card">
      {rows.length === 0 ? (
        <EmptyState icon={BookOpen} title="No allocations" text="Allocated courses for the selected year appear here." />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-5">Course</TableHead>
              <TableHead>Faculty</TableHead>
              <TableHead>Section</TableHead>
              <TableHead>Hrs/wk</TableHead>
              <TableHead className="w-12 pr-5" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((a) => (
              <TableRow key={a.id}>
                <TableCell className="pl-5">
                  <p className="font-medium">{a.course?.name}</p>
                  <p className="font-mono text-xs text-muted-foreground">{a.course?.code}</p>
                </TableCell>
                <TableCell>{a.faculty?.full_name}</TableCell>
                <TableCell>{a.section}</TableCell>
                <TableCell className="tabular">{a.hours_per_week}</TableCell>
                <TableCell className="pr-5">
                  {canManage(a.course?.department_id) ? (
                    <Button variant="ghost" size="icon" aria-label="Remove allocation" onClick={() => onDelete(a.id)}>
                      <Trash2 className="text-destructive" />
                    </Button>
                  ) : null}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}

function CourseDialog({ course, onClose }: { course: Course | null; onClose: () => void }) {
  const qc = useQueryClient();
  const { isAdmin, departmentId } = useMe();
  const { data: departments = [] } = useQuery(departmentsQuery);
  const [dept, setDept] = useState(course?.department_id ?? (isAdmin ? departments[0]?.id ?? "" : departmentId ?? ""));
  const [type, setType] = useState(course?.course_type ?? "Theory");
  const save = useMutation({
    mutationFn: async (f: FormData) => {
      const row = {
        course_code: String(f.get("code")).trim().toUpperCase(),
        course_name: String(f.get("name")).trim(),
        department_id: dept || null,
        credits: Number(f.get("credits")),
        semester: Number(f.get("semester")),
        academic_year: currentAcademicYear(),
        is_active: true,
      };
      const { error } = course
        ? await (supabase as any).from("courses").update(row).eq("id", course.id)
        : await (supabase as any).from("courses").insert(row);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Course saved");
      qc.invalidateQueries({ queryKey: ["courses"] });
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const deptOptions = isAdmin ? departments : departments.filter((d) => d.id === departmentId);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>{course ? "Edit course" : "New course"}</DialogTitle></DialogHeader>
        <form className="grid grid-cols-2 gap-4" onSubmit={(e) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)); }}>
          <div className="space-y-2"><Label htmlFor="code">Code</Label><Input id="code" name="code" defaultValue={course?.code} required maxLength={20} /></div>
          <div className="space-y-2">
            <Label>Type</Label>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{["Theory", "Lab", "Tutorial", "Project"].map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="col-span-2 space-y-2"><Label htmlFor="name">Name</Label><Input id="name" name="name" defaultValue={course?.name} required maxLength={150} /></div>
          <div className="col-span-2 space-y-2">
            <Label>Department</Label>
            <Select value={dept} onValueChange={setDept}>
              <SelectTrigger><SelectValue placeholder="Choose department" /></SelectTrigger>
              <SelectContent>{deptOptions.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-2"><Label htmlFor="semester">Semester</Label><Input id="semester" name="semester" type="number" min={1} max={10} defaultValue={course?.semester ?? 1} required /></div>
          <div className="space-y-2"><Label htmlFor="credits">Credits</Label><Input id="credits" name="credits" type="number" min={0} max={10} defaultValue={course?.credits ?? 3} required /></div>
          <div className="space-y-2"><Label htmlFor="hours">Hours / week</Label><Input id="hours" name="hours" type="number" min={0} max={40} defaultValue={course?.hours_per_week ?? 3} required /></div>
          <DialogFooter className="col-span-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={save.isPending}>{save.isPending ? <Loader2 className="animate-spin" /> : null} Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function AllocateDialog({ year, onClose }: { year: string; onClose: () => void }) {
  const qc = useQueryClient();
  const canManage = useCanManage();
  const { data: courses = [] } = useQuery(coursesQuery);
  const { data: faculty = [] } = useQuery(facultyQuery);
  const [courseId, setCourseId] = useState("");
  const [facultyId, setFacultyId] = useState("");
  const course = courses.find((c) => c.id === courseId);
  const save = useMutation({
    mutationFn: async (f: FormData) => {
      if (!courseId || !facultyId) throw new Error("Choose a course and a faculty member");
      const { error } = await (supabase as any).from("workload_assignments").insert({
        course_id: courseId,
        faculty_profile_id: facultyId,
        academic_year: String(f.get("year")).trim(),
        assignment_type: String(f.get("section")).trim().toUpperCase() || "A",
        weekly_hours: Number(f.get("hours")),
      });
      if (error) throw error.code === "23505" ? new Error("This allocation already exists") : error;
    },
    onSuccess: () => {
      toast.success("Course allocated");
      qc.invalidateQueries({ queryKey: ["allocations"] });
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Allocate a course</DialogTitle></DialogHeader>
        <form className="grid grid-cols-2 gap-4" onSubmit={(e) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)); }}>
          <div className="col-span-2 space-y-2">
            <Label>Course</Label>
            <Select value={courseId} onValueChange={setCourseId}>
              <SelectTrigger><SelectValue placeholder="Choose course" /></SelectTrigger>
              <SelectContent>
                {courses.filter((c) => canManage(c.department_id)).map((c) => (
                  <SelectItem key={c.id} value={c.id}>{c.code} · {c.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="col-span-2 space-y-2">
            <Label>Faculty</Label>
            <Select value={facultyId} onValueChange={setFacultyId}>
              <SelectTrigger><SelectValue placeholder="Choose faculty member" /></SelectTrigger>
              <SelectContent>
                {faculty.filter((f) => f.status !== "inactive").map((f) => (
                  <SelectItem key={f.id} value={f.id}>{f.full_name}{f.department ? ` (${f.department.code})` : ""}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2"><Label htmlFor="year">Academic year</Label><Input id="year" name="year" defaultValue={year} required pattern="\d{4}-\d{2}" /></div>
          <div className="space-y-2"><Label htmlFor="section">Section</Label><Input id="section" name="section" defaultValue="A" maxLength={5} /></div>
          <div className="space-y-2">
            <Label htmlFor="hours">Hours / week</Label>
            <Input key={courseId} id="hours" name="hours" type="number" min={0} max={40} defaultValue={course?.hours_per_week ?? 3} required />
          </div>
          <DialogFooter className="col-span-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={save.isPending}>{save.isPending ? <Loader2 className="animate-spin" /> : null} Allocate</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
