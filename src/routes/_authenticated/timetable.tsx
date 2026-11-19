import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CalendarClock } from "lucide-react";
import { slotsQuery } from "@/lib/queries";
import { DAYS } from "@/lib/constants";
import { EmptyState, LoadingRows, PageHeader } from "@/components/app/page";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const Route = createFileRoute("/_authenticated/timetable")({
  head: () => ({ meta: [{ title: "Timetable — FacultyHub" }, { name: "description", content: "Weekly class schedule." }] }),
  component: TimetablePage,
});

function TimetablePage() {
  const { data: slots = [], isLoading, error } = useQuery(slotsQuery);
  return (
    <div className="space-y-5">
      <PageHeader title="Timetable" description="Weekly class schedule across faculty and courses." />
      {error ? <p className="rounded-lg border border-destructive/40 p-3 text-sm text-destructive">{error.message}</p> : null}
      {isLoading ? <LoadingRows /> : slots.length === 0 ? (
        <div className="surface-card"><EmptyState icon={CalendarClock} title="No timetable entries" text="Class entries will appear here when they are added." /></div>
      ) : (
        <div className="space-y-5">
          {DAYS.map((day, index) => {
            const entries = slots.filter((s) => Number(s.day_of_week) === index + 1);
            return (
              <section key={day} className="surface-card overflow-hidden">
                <div className="border-b px-5 py-3 font-semibold">{day}<Badge variant="muted" className="ml-2">{entries.length} class{entries.length === 1 ? "" : "es"}</Badge></div>
                {entries.length === 0 ? <p className="px-5 py-4 text-sm text-muted-foreground">No classes scheduled.</p> : (
                  <Table>
                    <TableHeader><TableRow><TableHead>Time</TableHead><TableHead>Course</TableHead><TableHead>Faculty</TableHead><TableHead>Room</TableHead><TableHead>Semester</TableHead></TableRow></TableHeader>
                    <TableBody>{entries.map((s) => <TableRow key={s.id}>
                      <TableCell className="whitespace-nowrap tabular-nums">{String(s.start_time).slice(0,5)}–{String(s.end_time).slice(0,5)}</TableCell>
                      <TableCell><p className="font-medium">{s.allocation?.course?.name ?? "Course"}</p><p className="text-xs text-muted-foreground">{s.allocation?.course?.code ?? "—"}</p></TableCell>
                      <TableCell>{s.faculty?.full_name ?? s.allocation?.faculty?.full_name ?? "—"}</TableCell>
                      <TableCell>{s.room ?? "—"}</TableCell><TableCell>{s.semester ?? "—"}</TableCell>
                    </TableRow>)}</TableBody>
                  </Table>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
