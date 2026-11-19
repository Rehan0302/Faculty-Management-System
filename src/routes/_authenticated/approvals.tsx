import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { toast } from "sonner";
import { Check, Inbox, Loader2, Paperclip, RefreshCw, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/auth";
import { leaveBalancesQuery, leaveRequestsQuery, type LeaveRow } from "@/lib/queries";
import { LEAVE_LABEL, LEAVE_STATUS_VARIANT, LEAVE_TYPES, errorMessage } from "@/lib/constants";
import { openAttachment } from "@/lib/files";
import { EmptyState, LoadingRows, PageHeader, RequireRole } from "@/components/app/page";
import { UserAvatar } from "@/components/app/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export const Route = createFileRoute("/_authenticated/approvals")({
  head: () => ({
    meta: [
      { title: "Leave approvals — FacultyHub" },
      { name: "description", content: "Approve or reject leave requests and review leave balances." },
      { property: "og:title", content: "Leave approvals — FacultyHub" },
      { property: "og:description", content: "Approve or reject leave requests and review leave balances." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <RequireRole roles={["hod", "admin", "principal"]}>
      <ApprovalsPage />
    </RequireRole>
  ),
});

function ApprovalsPage() {
  const { me, isAdmin } = useMe();
  const { data: all = [], isLoading } = useQuery(leaveRequestsQuery);
  const [review, setReview] = useState<{ row: LeaveRow; decision: "approved" | "rejected" } | null>(null);
  const others = all.filter((l) => l.user_id !== me?.id);
  const pending = others.filter((l) => l.status === "pending");
  const history = others.filter((l) => l.status !== "pending");

  return (
    <div>
      <PageHeader title="Leave approvals" description="Requests you're allowed to review. You can't review your own." />
      <Tabs defaultValue="pending">
        <TabsList>
          <TabsTrigger value="pending">Pending ({pending.length})</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
          <TabsTrigger value="balances">Balances</TabsTrigger>
        </TabsList>
        <TabsContent value="pending" className="mt-4">
          <div className="surface-card">
            {isLoading ? (
              <div className="p-4"><LoadingRows /></div>
            ) : pending.length === 0 ? (
              <EmptyState icon={Inbox} title="Nothing waiting for you" text="New requests from your department appear here." />
            ) : (
              <RequestsTable rows={pending} onDecide={(row, decision) => setReview({ row, decision })} />
            )}
          </div>
        </TabsContent>
        <TabsContent value="history" className="mt-4">
          <div className="surface-card">
            {history.length === 0 ? <EmptyState icon={Inbox} title="No decisions yet" /> : <RequestsTable rows={history} />}
          </div>
        </TabsContent>
        <TabsContent value="balances" className="mt-4">
          <Balances editable={isAdmin} />
        </TabsContent>
      </Tabs>
      {review ? <ReviewDialog {...review} onClose={() => setReview(null)} /> : null}
    </div>
  );
}

function RequestsTable({ rows, onDecide }: { rows: LeaveRow[]; onDecide?: (r: LeaveRow, d: "approved" | "rejected") => void }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="pl-5">Faculty</TableHead>
          <TableHead>Leave</TableHead>
          <TableHead className="hidden md:table-cell">Reason</TableHead>
          <TableHead>{onDecide ? "Submitted" : "Status"}</TableHead>
          <TableHead className="pr-5 text-right">{onDecide ? "Decision" : "Reviewer"}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((l) => (
          <TableRow key={l.id}>
            <TableCell className="pl-5">
              <div className="flex items-center gap-3">
                <UserAvatar name={l.applicant?.full_name} path={l.applicant?.avatar_url} className="h-8 w-8" />
                <div>
                  <p className="font-semibold">{l.applicant?.full_name}</p>
                  <p className="text-xs text-muted-foreground">{l.department?.code ?? "No department"}</p>
                </div>
              </div>
            </TableCell>
            <TableCell className="whitespace-nowrap">
              <p className="font-medium">{LEAVE_LABEL[l.leave_type]} · {l.days}d</p>
              <p className="text-xs text-muted-foreground">
                {format(new Date(l.start_date), "d MMM")} – {format(new Date(l.end_date), "d MMM yyyy")}
              </p>
            </TableCell>
            <TableCell className="hidden max-w-72 md:table-cell">
              <p className="line-clamp-2 text-sm text-muted-foreground">{l.reason}</p>
              {l.attachment_path ? (
                <button className="mt-1 flex items-center gap-1 text-xs font-medium text-primary hover:underline" onClick={() => openAttachment(l.attachment_path!)}>
                  <Paperclip className="h-3 w-3" /> Attachment
                </button>
              ) : null}
            </TableCell>
            <TableCell>
              {onDecide ? (
                <span className="text-sm text-muted-foreground">{format(new Date(l.created_at), "d MMM")}</span>
              ) : (
                <Badge variant={LEAVE_STATUS_VARIANT[l.status]} className="capitalize">{l.status}</Badge>
              )}
            </TableCell>
            <TableCell className="pr-5 text-right">
              {onDecide ? (
                <div className="flex justify-end gap-2">
                  <Button size="sm" variant="success" onClick={() => onDecide(l, "approved")}>
                    <Check /> Approve
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => onDecide(l, "rejected")}>
                    <X /> Reject
                  </Button>
                </div>
              ) : (
                <span className="text-sm text-muted-foreground">{l.reviewer?.full_name ?? "—"}</span>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function ReviewDialog({ row, decision, onClose }: { row: LeaveRow; decision: "approved" | "rejected"; onClose: () => void }) {
  const qc = useQueryClient();
  const [comment, setComment] = useState("");
  const m = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("review_leave", { _id: row.id, _decision: decision, _comment: comment });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success(decision === "approved" ? "Leave approved" : "Leave rejected");
      qc.invalidateQueries({ queryKey: ["leave-requests"] });
      qc.invalidateQueries({ queryKey: ["leave-balances"] });
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{decision === "approved" ? "Approve" : "Reject"} leave for {row.applicant?.full_name}?</DialogTitle>
          <DialogDescription>
            {LEAVE_LABEL[row.leave_type]} leave, {row.days} day(s). {decision === "approved" ? "Their balance will be reduced." : ""}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="comment">Comment {decision === "rejected" ? "(recommended)" : "(optional)"}</Label>
          <Textarea id="comment" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={500} />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button variant={decision === "approved" ? "success" : "destructive"} disabled={m.isPending} onClick={() => m.mutate()}>
            {m.isPending ? <Loader2 className="animate-spin" /> : null} {decision === "approved" ? "Approve" : "Reject"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Balances({ editable }: { editable: boolean }) {
  const qc = useQueryClient();
  const year = new Date().getFullYear();
  const { data: rows = [], isLoading } = useQuery(leaveBalancesQuery);
  const people = useMemo(() => {
    const map = new Map<string, { name: string; byType: Record<string, { id: string; allotted: number; used: number }> }>();
    rows.filter((r) => r.year === year).forEach((r) => {
      const e = map.get(r.user_id) ?? { name: r.person?.full_name ?? "", byType: {} };
      e.byType[r.leave_type] = { id: r.id, allotted: Number(r.allotted), used: Number(r.used) };
      map.set(r.user_id, e);
    });
    return [...map.entries()].sort((a, b) => a[1].name.localeCompare(b[1].name));
  }, [rows, year]);

  const init = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("init_leave_balances", { _year: year });
      if (error) throw error;
      return data;
    },
    onSuccess: (n) => {
      toast.success(`${n ?? 0} balance(s) created for ${year}`);
      qc.invalidateQueries({ queryKey: ["leave-balances"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const update = async (id: string, value: string) => {
    const allotted = Number(value);
    if (!Number.isFinite(allotted) || allotted < 0) return;
    const { error } = await (supabase as any).from("leave_balances").update({ allotted_days: allotted }).eq("id", id);
    if (error) toast.error(error.message);
    else {
      toast.success("Allotment updated");
      qc.invalidateQueries({ queryKey: ["leave-balances"] });
    }
  };

  return (
    <div className="surface-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-4">
        <p className="text-sm text-muted-foreground">Used / allotted days for {year}.{editable ? " Edit an allotment and press Enter." : ""}</p>
        {editable ? (
          <Button variant="outline" size="sm" onClick={() => init.mutate()} disabled={init.isPending}>
            <RefreshCw /> Set up {year} balances for everyone
          </Button>
        ) : null}
      </div>
      {isLoading ? (
        <div className="p-4"><LoadingRows /></div>
      ) : people.length === 0 ? (
        <EmptyState icon={Inbox} title="No balances to show" />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-5">Faculty</TableHead>
              {LEAVE_TYPES.map((t) => <TableHead key={t}>{LEAVE_LABEL[t]}</TableHead>)}
            </TableRow>
          </TableHeader>
          <TableBody>
            {people.map(([uid, p]) => (
              <TableRow key={uid}>
                <TableCell className="pl-5 font-medium">{p.name}</TableCell>
                {LEAVE_TYPES.map((t) => {
                  const b = p.byType[t];
                  if (!b) return <TableCell key={t}>—</TableCell>;
                  return (
                    <TableCell key={t} className="tabular">
                      {editable ? (
                        <div className="flex items-center gap-1.5">
                          <span className="text-muted-foreground">{b.used} /</span>
                          <Input
                            type="number"
                            min={0}
                            step={0.5}
                            defaultValue={b.allotted}
                            className="h-8 w-16"
                            onKeyDown={(e) => e.key === "Enter" && update(b.id, e.currentTarget.value)}
                            aria-label={`${LEAVE_LABEL[t]} allotment for ${p.name}`}
                          />
                        </div>
                      ) : (
                        `${b.used} / ${b.allotted}`
                      )}
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}
