import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Download, Eye, Loader2, Pencil, Plus, Search, Star, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/auth";
import { appraisalsQuery, facultyQuery, type AppraisalRow } from "@/lib/queries";
import { APPRAISAL_STATUS_VARIANT, currentAcademicYear, errorMessage, type AppraisalStatus } from "@/lib/constants";
import { overallScore, scoreBand } from "@/lib/leave";
import { downloadCSV } from "@/lib/csv";
import { EmptyState, LoadingRows, PageHeader } from "@/components/app/page";
import { UserAvatar } from "@/components/app/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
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

export const Route = createFileRoute("/_authenticated/appraisals")({
  head: () => ({
    meta: [
      { title: "Appraisals — FacultyHub" },
      { name: "description", content: "Annual faculty appraisals: scores, self-assessment and reviewer remarks." },
      { property: "og:title", content: "Appraisals — FacultyHub" },
      { property: "og:description", content: "Annual faculty appraisals: scores, self-assessment and reviewer remarks." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AppraisalsPage,
});

const STATUS_LABEL: Record<AppraisalStatus, string> = { draft: "Draft", submitted: "Submitted", reviewed: "Reviewed" };

/** Mirrors the database rules: admins/principal review anyone; an HOD reviews their department but never themselves. */
function usePermissions() {
  const { isAdmin, isHod, canViewAll, departmentId, me } = useMe();
  const isOwn = (a: { faculty_id: string }) => a.faculty_id === me?.id;
  const hodOf = (facultyId: string, dept: string | null | undefined) => isHod && !!dept && dept === departmentId && facultyId !== me?.id;
  return {
    canCreate: isAdmin || isHod,
    canCreateFor: (facultyId: string, dept: string | null | undefined) => isAdmin || hodOf(facultyId, dept),
    canReview: (a: AppraisalRow) => canViewAll || hodOf(a.faculty_id, a.faculty?.department_id),
    canDelete: isAdmin,
    isOwn,
  };
}

function AppraisalsPage() {
  const { me } = useMe();
  const perms = usePermissions();
  const qc = useQueryClient();
  const { data: appraisals = [], isLoading } = useQuery(appraisalsQuery);
  const [year, setYear] = useState("all");
  const [status, setStatus] = useState("all");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<AppraisalRow | "new" | null>(null);
  const [viewing, setViewing] = useState<AppraisalRow | null>(null);
  const [toDelete, setToDelete] = useState<AppraisalRow | null>(null);

  const years = useMemo(() => [...new Set([currentAcademicYear(), ...appraisals.map((a) => a.academic_year)])].sort().reverse(), [appraisals]);
  const rows = appraisals.filter(
    (a) =>
      (year === "all" || a.academic_year === year) &&
      (status === "all" || a.status === status) &&
      (!q.trim() || (a.faculty?.full_name ?? "").toLowerCase().includes(q.trim().toLowerCase())),
  );

  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("appraisals").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Appraisal deleted");
      qc.invalidateQueries({ queryKey: ["appraisals"] });
      setToDelete(null);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const exportCsv = () =>
    downloadCSV(
      "appraisals",
      ["Faculty", "Designation", "Academic year", "Teaching", "Research", "Service", "Overall", "Band", "Status", "Reviewer", "Remarks"],
      rows.map((a) => [
        a.faculty?.full_name,
        a.faculty?.designation,
        a.academic_year,
        a.teaching_score,
        a.research_score,
        a.service_score,
        a.overall_score,
        a.overall_score != null ? scoreBand(Number(a.overall_score)).label : "",
        STATUS_LABEL[a.status],
        a.reviewer?.full_name,
        a.remarks,
      ]),
    );

  return (
    <div>
      <PageHeader
        title="Appraisals"
        description="Teaching (50%), research (30%) and service (20%) make up the overall score."
        actions={
          <>
            <Button variant="outline" onClick={exportCsv} disabled={!rows.length}><Download /> Export CSV</Button>
            {perms.canCreate ? <Button onClick={() => setEditing("new")}><Plus /> New appraisal</Button> : null}
          </>
        }
      />

      <div className="surface-card">
        <div className="flex flex-col gap-3 border-b p-4 lg:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by faculty name" className="pl-9" />
          </div>
          <div className="grid grid-cols-2 gap-2 lg:flex">
            <Select value={year} onValueChange={setYear}>
              <SelectTrigger className="lg:w-36" aria-label="Academic year"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All years</SelectItem>
                {years.map((y) => <SelectItem key={y} value={y}>{y}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="lg:w-36" aria-label="Status"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Any status</SelectItem>
                {Object.entries(STATUS_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>

        {isLoading ? (
          <div className="p-4"><LoadingRows /></div>
        ) : rows.length === 0 ? (
          <EmptyState icon={Star} title="No appraisals found" text={perms.canCreate ? "Create an appraisal to start the review cycle." : "Your appraisal records will appear here."} />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Faculty</TableHead>
                <TableHead>Year</TableHead>
                <TableHead className="hidden md:table-cell text-right">Teaching</TableHead>
                <TableHead className="hidden md:table-cell text-right">Research</TableHead>
                <TableHead className="hidden md:table-cell text-right">Service</TableHead>
                <TableHead className="text-right">Overall</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-28"><span className="sr-only">Actions</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((a) => {
                const score = a.overall_score != null ? Number(a.overall_score) : null;
                return (
                  <TableRow key={a.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <UserAvatar name={a.faculty?.full_name} path={a.faculty?.avatar_url} />
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{a.faculty?.full_name ?? "—"}</p>
                          <p className="truncate text-xs text-muted-foreground">{a.faculty?.designation}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>{a.academic_year}</TableCell>
                    <TableCell className="hidden md:table-cell text-right tabular">{Number(a.teaching_score)}</TableCell>
                    <TableCell className="hidden md:table-cell text-right tabular">{Number(a.research_score)}</TableCell>
                    <TableCell className="hidden md:table-cell text-right tabular">{Number(a.service_score)}</TableCell>
                    <TableCell className="text-right">
                      {score != null ? (
                        <div className="flex flex-col items-end gap-1">
                          <span className="font-semibold tabular">{score}</span>
                          <Badge variant={scoreBand(score).variant}>{scoreBand(score).label}</Badge>
                        </div>
                      ) : "—"}
                    </TableCell>
                    <TableCell><Badge variant={APPRAISAL_STATUS_VARIANT[a.status]}>{STATUS_LABEL[a.status]}</Badge></TableCell>
                    <TableCell className="whitespace-nowrap text-right">
                      <Button variant="ghost" size="icon" aria-label="View appraisal" onClick={() => setViewing(a)}><Eye /></Button>
                      {perms.canReview(a) ? (
                        <Button variant="ghost" size="icon" aria-label="Edit appraisal" onClick={() => setEditing(a)}><Pencil /></Button>
                      ) : null}
                      {perms.canDelete ? (
                        <Button variant="ghost" size="icon" aria-label="Delete appraisal" onClick={() => setToDelete(a)}><Trash2 className="text-destructive" /></Button>
                      ) : null}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>

      {editing ? <AppraisalDialog appraisal={editing === "new" ? null : editing} onClose={() => setEditing(null)} /> : null}
      {viewing ? <ViewDialog appraisal={viewing} isOwn={viewing.faculty_id === me?.id} onClose={() => setViewing(null)} /> : null}

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this appraisal?</AlertDialogTitle>
            <AlertDialogDescription>
              The {toDelete?.academic_year} appraisal for {toDelete?.faculty?.full_name} will be permanently removed.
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
              {del.isPending ? <Loader2 className="animate-spin" /> : null} Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function scoreValue(f: FormData, key: string): number {
  const raw = String(f.get(key) ?? "").trim();
  const n = Number(raw);
  if (raw === "" || !Number.isFinite(n) || n < 0 || n > 100) throw new Error("Scores must be between 0 and 100");
  return n;
}

function AppraisalDialog({ appraisal, onClose }: { appraisal: AppraisalRow | null; onClose: () => void }) {
  const { me } = useMe();
  const perms = usePermissions();
  const qc = useQueryClient();
  const { data: faculty = [] } = useQuery({ ...facultyQuery, enabled: !appraisal });
  const candidates = faculty.filter((f) => f.approved && perms.canCreateFor(f.id, f.department_id));
  const [facultyId, setFacultyId] = useState(appraisal?.faculty_id ?? "");
  const [status, setStatus] = useState<AppraisalStatus>(appraisal?.status ?? "draft");
  const [scores, setScores] = useState({
    teaching: Number(appraisal?.teaching_score ?? 0),
    research: Number(appraisal?.research_score ?? 0),
    service: Number(appraisal?.service_score ?? 0),
  });
  const preview = overallScore(scores.teaching, scores.research, scores.service);

  const save = useMutation({
    mutationFn: async (f: FormData) => {
      const teaching = scoreValue(f, "teaching");
      const research = scoreValue(f, "research");
      const service = scoreValue(f, "service");
      const remarks = String(f.get("remarks") ?? "").trim() || null;
      const fields = {
        teaching_score: teaching,
        research_score: research,
        service_score: service,
        overall_score: overallScore(teaching, research, service),
        remarks,
        status,
        reviewer_id: status === "reviewed" ? me?.id ?? null : appraisal?.reviewer_id ?? null,
      };
      if (appraisal) {
        const { error } = await supabase.from("appraisals").update(fields).eq("id", appraisal.id);
        if (error) throw error;
      } else {
        if (!facultyId) throw new Error("Choose a faculty member");
        const academic_year = String(f.get("academic_year") ?? "").trim();
        if (!/^\d{4}-\d{2}$/.test(academic_year)) throw new Error("Academic year must look like 2026-27");
        const { error } = await supabase.from("appraisals").insert({ ...fields, faculty_id: facultyId, academic_year });
        if (error) {
          if (error.code === "23505") throw new Error("An appraisal for this person and year already exists");
          throw error;
        }
      }
    },
    onSuccess: () => {
      toast.success(appraisal ? "Appraisal updated" : "Appraisal created");
      qc.invalidateQueries({ queryKey: ["appraisals"] });
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const scoreInput = (key: "teaching" | "research" | "service", label: string) => (
    <div className="space-y-2">
      <Label htmlFor={key}>{label}</Label>
      <Input
        id={key}
        name={key}
        type="number"
        min={0}
        max={100}
        step="0.5"
        required
        value={scores[key]}
        onChange={(e) => setScores((s) => ({ ...s, [key]: Number(e.target.value) }))}
      />
    </div>
  );

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{appraisal ? `Appraisal · ${appraisal.faculty?.full_name} · ${appraisal.academic_year}` : "New appraisal"}</DialogTitle>
          <DialogDescription>Scores are out of 100. Marking it reviewed records you as the reviewer and notifies the faculty member.</DialogDescription>
        </DialogHeader>
        <form className="grid gap-4 sm:grid-cols-3" onSubmit={(e) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)); }}>
          {!appraisal ? (
            <>
              <div className="space-y-2 sm:col-span-2">
                <Label>Faculty member</Label>
                <Select value={facultyId} onValueChange={setFacultyId}>
                  <SelectTrigger><SelectValue placeholder={candidates.length ? "Choose a person" : "No one you can appraise"} /></SelectTrigger>
                  <SelectContent>
                    {candidates.map((f) => <SelectItem key={f.id} value={f.id}>{f.full_name} {f.department ? `· ${f.department.code}` : ""}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="academic_year">Academic year</Label>
                <Input id="academic_year" name="academic_year" defaultValue={currentAcademicYear()} required pattern="\d{4}-\d{2}" />
              </div>
            </>
          ) : null}
          {scoreInput("teaching", "Teaching (50%)")}
          {scoreInput("research", "Research (30%)")}
          {scoreInput("service", "Service (20%)")}
          <div className="rounded-lg bg-muted px-4 py-3 text-sm sm:col-span-3">
            Overall score: <span className="font-semibold tabular">{preview}</span> · {scoreBand(preview).label}
          </div>
          {appraisal?.self_assessment ? (
            <div className="space-y-1 sm:col-span-3">
              <Label>Self-assessment</Label>
              <p className="whitespace-pre-wrap rounded-lg border p-3 text-sm text-muted-foreground">{appraisal.self_assessment}</p>
            </div>
          ) : null}
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="remarks">Reviewer remarks</Label>
            <Textarea id="remarks" name="remarks" defaultValue={appraisal?.remarks ?? ""} maxLength={2000} rows={3} />
          </div>
          <div className="space-y-2">
            <Label>Status</Label>
            <Select value={status} onValueChange={(v) => setStatus(v as AppraisalStatus)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(STATUS_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <DialogFooter className="sm:col-span-3">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={save.isPending}>{save.isPending ? <Loader2 className="animate-spin" /> : null} Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ViewDialog({ appraisal: a, isOwn, onClose }: { appraisal: AppraisalRow; isOwn: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const [text, setText] = useState(a.self_assessment ?? "");
  const canSelfAssess = isOwn && a.status !== "reviewed";
  const score = a.overall_score != null ? Number(a.overall_score) : null;

  const submit = useMutation({
    mutationFn: async () => {
      if (text.trim().length < 10) throw new Error("Write at least a couple of sentences");
      const { error } = await supabase.rpc("submit_self_assessment", { _id: a.id, _text: text.trim() });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Self-assessment submitted");
      qc.invalidateQueries({ queryKey: ["appraisals"] });
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{a.faculty?.full_name} · {a.academic_year}</DialogTitle>
          <DialogDescription>
            <Badge variant={APPRAISAL_STATUS_VARIANT[a.status]}>{STATUS_LABEL[a.status]}</Badge>
            {a.reviewer?.full_name ? ` Reviewed by ${a.reviewer.full_name}` : ""}
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-4 gap-2 text-center">
          {[
            ["Teaching", a.teaching_score],
            ["Research", a.research_score],
            ["Service", a.service_score],
            ["Overall", score ?? "—"],
          ].map(([l, v]) => (
            <div key={String(l)} className="rounded-lg border p-3">
              <p className="text-xs text-muted-foreground">{l}</p>
              <p className="text-lg font-semibold tabular">{String(v)}</p>
            </div>
          ))}
        </div>
        {score != null ? <p className="text-sm">Band: <Badge variant={scoreBand(score).variant}>{scoreBand(score).label}</Badge></p> : null}
        <div className="space-y-1">
          <Label>Reviewer remarks</Label>
          <p className="whitespace-pre-wrap rounded-lg border p-3 text-sm text-muted-foreground">{a.remarks || "No remarks yet."}</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="self_assessment">Self-assessment</Label>
          {canSelfAssess ? (
            <Textarea id="self_assessment" value={text} onChange={(e) => setText(e.target.value)} rows={5} maxLength={4000} placeholder="Summarise your teaching, research and service for the year." />
          ) : (
            <p className="whitespace-pre-wrap rounded-lg border p-3 text-sm text-muted-foreground">{a.self_assessment || "Not submitted."}</p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Close</Button>
          {canSelfAssess ? (
            <Button onClick={() => submit.mutate()} disabled={submit.isPending}>
              {submit.isPending ? <Loader2 className="animate-spin" /> : null} Submit self-assessment
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
