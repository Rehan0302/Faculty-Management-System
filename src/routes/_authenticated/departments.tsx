import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { BookOpen, Building2, Loader2, Pencil, Plus, Trash2, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/auth";
import { coursesQuery, departmentsQuery, facultyQuery } from "@/lib/queries";
import { errorMessage } from "@/lib/constants";
import { EmptyState, LoadingRows, PageHeader } from "@/components/app/page";
import { UserAvatar } from "@/components/app/user-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export const Route = createFileRoute("/_authenticated/departments")({
  head: () => ({
    meta: [
      { title: "Departments — FacultyHub" },
      { name: "description", content: "Departments, their heads, faculty strength and courses." },
      { property: "og:title", content: "Departments — FacultyHub" },
      { property: "og:description", content: "Departments, their heads, faculty strength and courses." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DepartmentsPage,
});

type Dept = { id: string; name: string; code: string; description: string | null; hod_id: string | null };

function DepartmentsPage() {
  const { isAdmin } = useMe();
  const qc = useQueryClient();
  const { data: departments = [], isLoading } = useQuery(departmentsQuery);
  const { data: faculty = [] } = useQuery(facultyQuery);
  const { data: courses = [] } = useQuery(coursesQuery);
  const [editing, setEditing] = useState<Dept | "new" | null>(null);

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("departments").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Department deleted");
      qc.invalidateQueries({ queryKey: ["departments"] });
      qc.invalidateQueries({ queryKey: ["faculty"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <div>
      <PageHeader
        title="Departments"
        description="Academic departments, their heads and teaching strength."
        actions={
          isAdmin ? (
            <Button onClick={() => setEditing("new")}>
              <Plus /> New department
            </Button>
          ) : null
        }
      />
      {isLoading ? (
        <LoadingRows />
      ) : departments.length === 0 ? (
        <div className="surface-card">
          <EmptyState icon={Building2} title="No departments yet" />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {departments.map((d) => {
            const count = faculty.filter((f) => f.department_id === d.id).length;
            const cc = courses.filter((c) => c.department_id === d.id).length;
            return (
              <div key={d.id} className="surface-card flex flex-col p-5">
                <div className="flex items-start justify-between gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-primary-soft font-display text-sm font-bold text-primary">
                    {d.code}
                  </span>
                  {isAdmin ? (
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" aria-label="Edit" onClick={() => setEditing(d)}>
                        <Pencil />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Delete"
                        onClick={() => {
                          if (confirm(`Delete ${d.name}? Faculty and courses will be left without a department.`)) remove.mutate(d.id);
                        }}
                      >
                        <Trash2 className="text-destructive" />
                      </Button>
                    </div>
                  ) : null}
                </div>
                <h3 className="mt-4 text-lg font-semibold">{d.name}</h3>
                <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{d.description || "No description"}</p>
                <div className="mt-4 flex gap-4 text-sm">
                  <span className="flex items-center gap-1.5 text-muted-foreground"><Users className="h-4 w-4" /> {count} faculty</span>
                  <span className="flex items-center gap-1.5 text-muted-foreground"><BookOpen className="h-4 w-4" /> {cc} courses</span>
                </div>
                <div className="mt-auto flex items-center gap-2.5 border-t pt-4 mt-5">
                  {d.hod ? (
                    <>
                      <UserAvatar name={d.hod.full_name} path={d.hod.avatar_url} className="h-8 w-8" />
                      <div>
                        <p className="text-sm font-semibold">{d.hod.full_name}</p>
                        <p className="text-xs text-muted-foreground">Head of Department</p>
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">No head assigned</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {editing ? (
        <DeptDialog
          dept={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          candidates={faculty.filter((f) => f.user_roles.some((r) => r.role === "hod"))}
        />
      ) : null}
    </div>
  );
}

function DeptDialog({
  dept,
  onClose,
  candidates,
}: {
  dept: Dept | null;
  onClose: () => void;
  candidates: { id: string; full_name: string; department_id: string | null }[];
}) {
  const qc = useQueryClient();
  const [hod, setHod] = useState(dept?.hod_id ?? "none");
  const save = useMutation({
    mutationFn: async (f: FormData) => {
      const row = {
        name: String(f.get("name")).trim(),
        code: String(f.get("code")).trim().toUpperCase(),
        description: String(f.get("description") ?? "").trim() || null,
      };
      if (!row.name || !row.code) throw new Error("Name and code are required");
      const db = supabase as any;
      const { data, error } = dept
        ? await db.from("departments").update(row).eq("id", dept.id).select("id").single()
        : await db.from("departments").insert(row).select("id").single();
      if (error) throw error;
      // The head of department belongs to the department they lead.
      if (hod !== "none") {
        const { error: headError } = await (supabase as any).from("profiles").update({ department_id: data.id }).eq("id", hod);
        if (headError) throw headError;
      }
    },
    onSuccess: () => {
      toast.success(dept ? "Department updated" : "Department created");
      qc.invalidateQueries({ queryKey: ["departments"] });
      qc.invalidateQueries({ queryKey: ["faculty"] });
      onClose();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{dept ? "Edit department" : "New department"}</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate(new FormData(e.currentTarget));
          }}
        >
          <div className="grid grid-cols-[1fr_120px] gap-3">
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input id="name" name="name" defaultValue={dept?.name} required maxLength={120} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="code">Code</Label>
              <Input id="code" name="code" defaultValue={dept?.code} required maxLength={12} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea id="description" name="description" defaultValue={dept?.description ?? ""} maxLength={500} />
          </div>
          <div className="space-y-2">
            <Label>Head of department</Label>
            <Select value={hod} onValueChange={setHod}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Not assigned</SelectItem>
                {candidates.map((c) => <SelectItem key={c.id} value={c.id}>{c.full_name}</SelectItem>)}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">Only people with the HOD role appear here. Assign the role on their faculty profile.</p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? <Loader2 className="animate-spin" /> : null} Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
