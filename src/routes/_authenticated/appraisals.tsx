import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Star, Plus, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/auth";
import { appraisalsQuery, facultyQuery } from "@/lib/queries";
import { errorMessage } from "@/lib/constants";
import { EmptyState, LoadingRows, PageHeader } from "@/components/app/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export const Route = createFileRoute("/_authenticated/appraisals")({
  head: () => ({ meta: [{ title: "Appraisals — FacultyHub" }, { name: "description", content: "Faculty appraisal records." }] }),
  component: AppraisalsPage,
});

function AppraisalsPage() {
  const { me, isAdmin, isHod, departmentId } = useMe();
  const qc = useQueryClient();
  const { data: rows = [], isLoading } = useQuery(appraisalsQuery);
  const { data: faculty = [] } = useQuery(facultyQuery);
  const [open, setOpen] = useState(false);
  const visible = rows.filter((a) => isAdmin || (isHod && a.faculty?.department_id === departmentId) || a.faculty_profile_id === me?.id);
  return (
    <div className="space-y-5">
      <PageHeader title="Appraisals" description="Faculty performance review records." actions={(isAdmin || isHod) ? <Button onClick={() => setOpen(true)}><Plus /> New appraisal</Button> : null} />
      {isLoading ? <LoadingRows /> : visible.length === 0 ? <div className="surface-card"><EmptyState icon={Star} title="No appraisal records" text="Records will appear here when reviews are created." /></div> : (
        <div className="surface-card divide-y">{visible.map((a) => <div key={a.id} className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-semibold">{a.faculty?.full_name ?? "Faculty"} · {a.appraisal_period}</p><p className="text-sm text-muted-foreground">Reviewer: {a.reviewer?.full_name ?? "—"}</p></div><Badge variant="muted">{a.status ?? "draft"}</Badge></div>
          <p className="mt-2 text-lg font-semibold">{a.score ?? "—"} / 100</p>
          {a.strengths ? <p className="mt-2 text-sm"><span className="font-medium">Strengths:</span> {a.strengths}</p> : null}
          {a.improvement_areas ? <p className="mt-1 text-sm"><span className="font-medium">Improvement:</span> {a.improvement_areas}</p> : null}
          {a.comments ? <p className="mt-1 text-sm text-muted-foreground">{a.comments}</p> : null}
        </div>)}</div>
      )}
      {open ? <AppraisalDialog faculty={faculty.filter((f) => isAdmin || f.department_id === departmentId)} reviewerId={me?.id ?? ""} onClose={() => setOpen(false)} /> : null}
    </div>
  );
}

function AppraisalDialog({ faculty, reviewerId, onClose }: { faculty: any[]; reviewerId: string; onClose: () => void }) {
  const qc = useQueryClient();
  const [person, setPerson] = useState("");
  const save = useMutation({
    mutationFn: async (form: FormData) => {
      if (!person) throw new Error("Select faculty member");
      const score = Number(form.get("score"));
      if (!Number.isFinite(score) || score < 0 || score > 100) throw new Error("Score must be 0–100");
      const { error } = await (supabase as any).from("appraisals").insert({
        faculty_profile_id: person,
        reviewer_profile_id: reviewerId,
        appraisal_period: String(form.get("period")).trim(),
        score,
        strengths: String(form.get("strengths") ?? "").trim() || null,
        improvement_areas: String(form.get("improvements") ?? "").trim() || null,
        comments: String(form.get("comments") ?? "").trim() || null,
        status: "reviewed",
      });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Appraisal saved"); qc.invalidateQueries({ queryKey: ["appraisals"] }); onClose(); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return <Dialog open onOpenChange={(v) => !v && onClose()}><DialogContent>
    <DialogHeader><DialogTitle>New appraisal</DialogTitle></DialogHeader>
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(new FormData(e.currentTarget)); }}>
      <div className="space-y-2"><Label>Faculty</Label><Select value={person} onValueChange={setPerson}><SelectTrigger><SelectValue placeholder="Select faculty" /></SelectTrigger><SelectContent>{faculty.map((f) => <SelectItem key={f.id} value={f.id}>{f.full_name}</SelectItem>)}</SelectContent></Select></div>
      <div className="space-y-2"><Label>Review period</Label><Input name="period" placeholder="2026–27 / Semester 1" required /></div>
      <div className="space-y-2"><Label>Score (0–100)</Label><Input name="score" type="number" min={0} max={100} required /></div>
      <div className="space-y-2"><Label>Strengths</Label><Textarea name="strengths" maxLength={2000} /></div>
      <div className="space-y-2"><Label>Improvement areas</Label><Textarea name="improvements" maxLength={2000} /></div>
      <div className="space-y-2"><Label>Comments</Label><Textarea name="comments" maxLength={2000} /></div>
      <DialogFooter><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" disabled={save.isPending}>{save.isPending ? <Loader2 className="animate-spin" /> : null} Save appraisal</Button></DialogFooter>
    </form>
  </DialogContent></Dialog>;
}
