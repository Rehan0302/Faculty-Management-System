import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CalendarClock, Download, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/auth";
import { allocationsQuery, departmentsQuery, slotsQuery, type SlotRow } from "@/lib/queries";
import { DAYS, currentAcademicYear, errorMessage } from "@/lib/constants";
import { durationMinutes, timeLabel } from "@/lib/schedule";
import { downloadCSV } from "@/lib/csv";
import { EmptyState, LoadingRows, PageHeader } from "@/components/app/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/_authenticated/timetable")({
  head: () => ({
    meta: [
      { title: "Timetable — FacultyHub" },
      { name: "description", content: "Weekly class schedule by faculty, department and room." },
      { property: "og:title", content: "Timetable — FacultyHub" },
      { property: "og:description", content: "Weekly class schedule by faculty, department and room." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TimetablePage,
});

function TimetablePage() {
  const { isAdmin, isHod, canViewAll, departmentId, me } = useMe();
  const qc = useQueryClient();
  const { data: slots = [], isLoading } = useQuery(slotsQuery);
  const { data: departments = [] } = useQuery(departmentsQuery);
  const [year, setYear] = useState(currentAcademicYear());
  const [dept, setDept] = useState("all");
  const [scope, setScope] = useState<"all" | "mine">(isAdmin || isHod || canViewAll ? "all" : "mine");
  const [editing, setEditing] = useState<SlotRow | "new" | null>(null);
  const [toDelete, setToDelete] = useState<SlotRow | null>(null);
  const manager = isAdmin || isHod;
  const canManage = (deptId: string | null | undefined) => isAdmin || (isHod && !!deptId && deptId === departmentId);

  const years = useMemo(
    () => [...new Set([currentAcademicYear(), ...slots.map((s) => s.allocation?.academic_year).filter((y): y is string => !!y)])].sort().reverse(),
    [slots],
  );
  const rows = slots.filter(
    (s) =>
      s.allocation?.academic_year === year &&
      (dept === "all" || s.allocation?.course?.department_id === dept) &&
      (scope === "all" || s.allocation?.faculty_id === me?.id),
  );
  const weeklyHours = Math.round(rows.reduce((t, s) => t + durationMinutes(s.start_time, s.end_time), 0) / 6) / 10;

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("timetable_slots").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Class removed from the timetable");
      qc.invalidateQueries({ queryKey: ["timetable"] });
      setToDelete(null);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const exportCsv = () =>
    downloadCSV(
      `timetable-${year}`,
      ["Day", "Start", "End", "Course code", "Course", "Section", "Faculty", "Room"],
      rows.map((s) => [
        DAYS[s.day_of_week - 1],
        timeLabel(s.start_time),
        timeLabel(s.end_time),
        s.allocation?.course?.code,
        s.allocation?.course?.name,
        s.allocation?.section,
        s.allocation?.faculty?.full_name,
        s.room,
      ]),
    );

  return (
    <div>
      <PageHeader
        title="Timetable"
        description={`${rows.length} weekly classes · ${weeklyHours} teaching hours`}
        actions={
          <>
            <Select value={year} onValueChange={setYear}>
              <SelectTrigger className="w-32" aria-label="Academic year"><SelectValue /></SelectTrigger>
              <SelectContent>{years.map((y) => <SelectItem key={y} value={y}>{y}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={scope} onValueChange={(v) => setScope(v as "all" | "mine")}>
              <SelectTrigger className="w-40" aria-label="Whose classes"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All visible classes</SelectItem>
                <SelectItem value="mine">My classes</SelectItem>
              </SelectContent>
            </Select>
            {departments.length > 1 ? (
              <Select value={dept} onValueChange={setDept}>
                <SelectTrigger className="w-36" aria-label="Department"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All departments</SelectItem>
                  {departments.map((d) => <SelectItem key={d.id} value={d.id}>{d.code}</SelectItem>)}
                </SelectContent>
              </Select>
            ) : null}
            <Button variant="outline" onClick={exportCsv} disabled={!rows.length}><Download /> Export CSV</Button>
            {manager ? <Button onClick={() => setEditing("new")}><Plus /> Add class</Button> : null}
          </>
        }
      />

      {isLoading ? (
        <div className="surface-card p-4"><LoadingRows /></div>
      ) : rows.length === 0 ? (
        <div className="surface-card">
          <EmptyState
            icon={CalendarClock}
            title="No classes scheduled"
            text={manager ? "Add a class for an allocated course to build the weekly timetable." : "Classes assigned to you will appear here."}
          />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {DAYS.map((day, i) => {
            const daySlots = rows.filter((s) => s.day_of_week === i + 1);
            return (
              <section key={day} className="surface-card">
                <header className="flex items-center justify-between border-b px-4 py-3">
                  <h2 className="font-semibold">{day}</h2>
                  <Badge variant="muted">{daySlots.length}</Badge>
                </header>
                <ul className="space-y-2 p-3">
                  {daySlots.length === 0 ? <li className="px-1 py-3 text-sm text-muted-foreground">No classes</li> : null}
                  {daySlots.map((s) => (
                    <li key={s.id} className="rounded-lg border bg-card p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold tabular text-primary">
                            {timeLabel(s.start_time)}–{timeLabel(s.end_time)}
                          </p>
                          <p className="truncate font-semibold">
                            {s.allocation?.course?.code} · {s.allocation?.course?.name}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            Sec {s.allocation?.section} · {s.allocation?.faculty?.full_name ?? "—"}
                            {s.room ? ` · Room ${s.room}` : ""}
                          </p>
                        </div>
                        {canManage(s.allocation?.course?.department_id) ? (
                          <div className="flex shrink-0">
                            <Button variant="ghost" size="icon" aria-label="Edit class" onClick={() => setEditing(s)}><Pencil /></Button>
                            <Button variant="ghost" size="icon" aria-label="Delete class" onClick={() => setToDelete(s)}><Trash2 className="text-destructive" /></Button>
                          </div>
                        ) : null}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}

      {editing ? <SlotDialog slot={editing === "new" ? null : editing} year={year} canManage={canManage} onClose={() => setEditing(null)} /> : null}

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove this class?</AlertDialogTitle>
            <AlertDialogDescription>
              {toDelete?.allocation?.course?.code} on {toDelete ? DAYS[toDelete.day_of_week - 1] : ""} at {timeLabel(toDelete?.start_time)} will be removed from the timetable.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(e) => {
                e.preventDefault();
                if (toDelete) del.mutate(toDelete.id);
              }}
            >
              {del.isPending ? <Loader2 className="animate-spin" /> : null} Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function SlotDialog({
  slot,
  year,
  canManage,
  onClose,
}: {
  slot: SlotRow | null;
  year: string;
  canManage: (deptId: string | null | undefined) => boolean;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const { data: allocations = [] } = useQuery(allocationsQuery);
  const options = allocations.filter((a) => (a.academic_year === year || a.id === slot?.allocation_id) && canManage(a.course?.department_id));
  const [allocation, setAllocation] = useState(slot?.allocation_id ?? "");
  const [day, setDay] = useState(String(slot?.day_of_week ?? 1));

  const save = useMutation({
    mutationFn: async (f: FormData) => {
      if (!allocation) throw new Error("Choose a course allocation");
      const start = String(f.get("start_time") ?? "");
      const end = String(f.get("end_time") ?? "");
      if (!start || !end) throw new Error("Enter start and end times");
      if (durationMinutes(start, end) <= 0) throw new Error("End time must be after start time");
      const room = String(f.get("room") ?? "").trim() || null;
      const row = { allocation_id: allocation, day_of_week: Number(day), start_time: start, end_time: end, room };
      const { error } = slot
        ? await supabase.from("timetable_slots").update(row).eq("id", slot.id)
        : await supabase.from("timetable_slots").insert(row);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(slot ? "Class updated" : "Class added to the timetable");
      qc.invalidateQueries({ queryKey: ["timetable"] });
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{slot ? "Edit class" : "Add class"}</DialogTitle>
          <DialogDescription>Clashes for the same faculty member or room are blocked automatically.</DialogDescription>
        </DialogHeader>
        <form className="grid grid-cols-2 gap-4" onSubmit={(e) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)); }}>
          <div className="col-span-2 space-y-2">
            <Label>Course allocation ({year})</Label>
            <Select value={allocation} onValueChange={setAllocation}>
              <SelectTrigger><SelectValue placeholder={options.length ? "Choose a course" : "No allocations for this year"} /></SelectTrigger>
              <SelectContent>
                {options.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.course?.code} · Sec {a.section} · {a.faculty?.full_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Day</Label>
            <Select value={day} onValueChange={setDay}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{DAYS.map((d, i) => <SelectItem key={d} value={String(i + 1)}>{d}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="room">Room</Label>
            <Input id="room" name="room" defaultValue={slot?.room ?? ""} maxLength={40} placeholder="e.g. B-204" />
          </div>
          <div className="space-y-2">
            <Label htmlFor="start_time">Start</Label>
            <Input id="start_time" name="start_time" type="time" required defaultValue={timeLabel(slot?.start_time) || "09:00"} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="end_time">End</Label>
            <Input id="end_time" name="end_time" type="time" required defaultValue={timeLabel(slot?.end_time) || "10:00"} />
          </div>
          <DialogFooter className="col-span-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={save.isPending}>{save.isPending ? <Loader2 className="animate-spin" /> : null} Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
