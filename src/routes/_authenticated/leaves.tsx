import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "sonner";
import { CalendarDays, Loader2, Paperclip, Plus, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/auth";
import { leaveBalancesQuery, leaveRequestsQuery } from "@/lib/queries";
import { LEAVE_LABEL, LEAVE_STATUS_VARIANT, LEAVE_TYPES, errorMessage, type LeaveType } from "@/lib/constants";
import { availableDays, leaveDays } from "@/lib/leave";
import { openAttachment } from "@/lib/files";
import { EmptyState, LoadingRows, PageHeader, Panel } from "@/components/app/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export const Route = createFileRoute("/_authenticated/leaves")({
  head: () => ({
    meta: [
      { title: "My leave — FacultyHub" },
      { name: "description", content: "Apply for leave, see your balances and track every request." },
      { property: "og:title", content: "My leave — FacultyHub" },
      { property: "og:description", content: "Apply for leave, see your balances and track every request." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LeavesPage,
});

function LeavesPage() {
  const { me } = useMe();
  const qc = useQueryClient();
  const year = new Date().getFullYear();
  const { data: all = [], isLoading } = useQuery(leaveRequestsQuery);
  const { data: allBalances = [] } = useQuery(leaveBalancesQuery);
  const [open, setOpen] = useState(false);

  const mine = all.filter((l) => l.user_id === me?.id);
  const balances = allBalances.filter((b) => b.user_id === me?.id && b.year === year);
  const pendingByType = useMemo(() => {
    const m: Record<string, number> = {};
    mine.filter((l) => l.status === "pending").forEach((l) => (m[l.leave_type] = (m[l.leave_type] ?? 0) + Number(l.days)));
    return m;
  }, [mine]);

  const cancel = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("cancel_leave", { _id: id });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Request cancelled");
      qc.invalidateQueries({ queryKey: ["leave-requests"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="My leave"
        description={`Balances for ${year}. Requests go to your Head of Department for approval.`}
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus /> Apply for leave
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {LEAVE_TYPES.map((t) => {
          const b = balances.find((x) => x.leave_type === t);
          const allotted = Number(b?.allotted ?? 0);
          const used = Number(b?.used ?? 0);
          const pending = pendingByType[t] ?? 0;
          const avail = b ? availableDays({ allotted, used }, pending) : 0;
          return (
            <div key={t} className="surface-card p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{LEAVE_LABEL[t]} leave</p>
              <p className="mt-2 font-display text-3xl font-semibold tabular">
                {avail}
                <span className="ml-1 text-base font-medium text-muted-foreground">/ {allotted}</span>
              </p>
              <Progress value={allotted ? ((used + pending) / allotted) * 100 : 0} className="mt-3 h-2" />
              <p className="mt-2 text-xs text-muted-foreground">
                {used} used{pending ? ` · ${pending} pending` : ""}
              </p>
            </div>
          );
        })}
      </div>

      <Panel title="My requests" description="Pending requests can be cancelled.">
        {isLoading ? (
          <LoadingRows />
        ) : mine.length === 0 ? (
          <EmptyState icon={CalendarDays} title="No leave requests yet" text="Apply for leave and it will appear here." />
        ) : (
          <div className="-mx-5 -mb-5">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">Type</TableHead>
                  <TableHead>Dates</TableHead>
                  <TableHead className="hidden md:table-cell">Reason</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="hidden lg:table-cell">Reviewer note</TableHead>
                  <TableHead className="w-24 pr-5" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {mine.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell className="pl-5 font-medium">{LEAVE_LABEL[l.leave_type]}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      {format(new Date(l.start_date), "d MMM")} – {format(new Date(l.end_date), "d MMM yyyy")}
                      <p className="text-xs text-muted-foreground">{l.days} day(s)</p>
                    </TableCell>
                    <TableCell className="hidden max-w-64 truncate md:table-cell text-muted-foreground">{l.reason}</TableCell>
                    <TableCell>
                      <Badge variant={LEAVE_STATUS_VARIANT[l.status]} className="capitalize">{l.status}</Badge>
                    </TableCell>
                    <TableCell className="hidden max-w-56 truncate lg:table-cell text-sm text-muted-foreground">
                      {l.reviewer_comment || (l.reviewer ? `By ${l.reviewer.full_name}` : "—")}
                    </TableCell>
                    <TableCell className="pr-5">
                      <div className="flex justify-end gap-1">
                        {l.attachment_path ? (
                          <Button variant="ghost" size="icon" aria-label="Open attachment" onClick={() => openAttachment(l.attachment_path!)}>
                            <Paperclip />
                          </Button>
                        ) : null}
                        {l.status === "pending" ? (
                          <Button variant="ghost" size="icon" aria-label="Cancel request" onClick={() => cancel.mutate(l.id)}>
                            <X className="text-destructive" />
                          </Button>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Panel>

      {open ? <ApplyDialog onClose={() => setOpen(false)} /> : null}
    </div>
  );
}

function ApplyDialog({ onClose }: { onClose: () => void }) {
  const { me } = useMe();
  const qc = useQueryClient();
  const [type, setType] = useState<LeaveType>("casual");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const days = leaveDays(start, end);

  const apply = useMutation({
    mutationFn: async (reason: string) => {
      if (!me) throw new Error("Not signed in");
      if (!days) throw new Error("Choose a valid date range");
      let attachment: string | null = null;
      if (file) {
        if (file.size > 10 * 1024 * 1024) throw new Error("Attachment must be under 10 MB");
        const path = `${me.id}/${Date.now()}-${file.name.replace(/[^\w.-]+/g, "_")}`;
        const { error } = await supabase.storage.from("documents").upload(path, file);
        if (error) throw error;
        attachment = path;
      }
      const { error } = await supabase.rpc("apply_leave", {
        _type: type,
        _start: start,
        _end: end,
        _reason: reason,
        ...(attachment ? { _attachment: attachment } : {}),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Leave request submitted");
      qc.invalidateQueries({ queryKey: ["leave-requests"] });
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Apply for leave</DialogTitle>
          <DialogDescription>Your balance and overlapping dates are checked when you submit.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            apply.mutate(String(new FormData(e.currentTarget).get("reason") ?? ""));
          }}
        >
          <div className="space-y-2">
            <Label>Leave type</Label>
            <Select value={type} onValueChange={(v) => setType(v as LeaveType)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{LEAVE_TYPES.map((t) => <SelectItem key={t} value={t}>{LEAVE_LABEL[t]}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="start">From</Label>
              <Input id="start" type="date" required value={start} onChange={(e) => setStart(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="end">To</Label>
              <Input id="end" type="date" required min={start} value={end} onChange={(e) => setEnd(e.target.value)} />
            </div>
          </div>
          {days ? <p className="text-sm font-medium text-primary">{days} day(s)</p> : null}
          <div className="space-y-2">
            <Label htmlFor="reason">Reason</Label>
            <Textarea id="reason" name="reason" required minLength={3} maxLength={1000} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="file">Supporting document (optional)</Label>
            <Input id="file" type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={apply.isPending}>
              {apply.isPending ? <Loader2 className="animate-spin" /> : null} Submit request
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
