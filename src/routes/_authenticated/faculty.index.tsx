import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Check, Download, Loader2, Plus, Search, Trash2, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/auth";
import { departmentsQuery, facultyQuery } from "@/lib/queries";
import { createFacultyAccount, deleteFacultyAccount } from "@/lib/admin.functions";
import { DESIGNATIONS, FACULTY_STATUS_LABEL, ROLE_LABEL, ROLES, errorMessage, type AppRole } from "@/lib/constants";
import { downloadCSV } from "@/lib/csv";
import { EmptyState, LoadingRows, PageHeader } from "@/components/app/page";
import { UserAvatar } from "@/components/app/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

export const Route = createFileRoute("/_authenticated/faculty/")({
  head: () => ({
    meta: [
      { title: "Faculty directory — FacultyHub" },
      { name: "description", content: "Browse, add and manage faculty profiles across departments." },
      { property: "og:title", content: "Faculty directory — FacultyHub" },
      { property: "og:description", content: "Browse, add and manage faculty profiles across departments." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FacultyPage,
});

const STATUS_VARIANT = { active: "success", on_leave: "warning", inactive: "muted" } as const;

function FacultyPage() {
  const { isAdmin, me } = useMe();
  const qc = useQueryClient();
  const { data: faculty = [], isLoading } = useQuery(facultyQuery);
  const { data: departments = [] } = useQuery(departmentsQuery);
  const [q, setQ] = useState("");
  const [dept, setDept] = useState("all");
  const [status, setStatus] = useState("all");
  const [role, setRole] = useState("all");
  const [open, setOpen] = useState(false);
  const [toDelete, setToDelete] = useState<{ id: string; name: string } | null>(null);
  const deleteFn = useServerFn(deleteFacultyAccount);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return faculty.filter(
      (f) =>
        (!s || [f.full_name, f.email, f.employee_code, f.specialization].some((v) => v?.toLowerCase().includes(s))) &&
        (dept === "all" || f.department_id === dept) &&
        (status === "all" || (status === "pending" ? !f.approved : f.approved && f.status === status)) &&
        (role === "all" || f.user_roles.some((r) => r.role === role)),
    );
  }, [faculty, q, dept, status, role]);

  const pendingCount = faculty.filter((f) => !f.approved).length;
  const approve = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).from("profiles").update({ is_active: true }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Account approved. Assign their department and role from their profile.");
      qc.invalidateQueries({ queryKey: ["faculty"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const del = useMutation({
    mutationFn: (id: string) => deleteFn({ data: { id } }),
    onSuccess: () => {
      toast.success("Account removed");
      qc.invalidateQueries({ queryKey: ["faculty"] });
      setToDelete(null);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const exportCsv = () =>
    downloadCSV(
      "faculty-directory",
      ["Name", "Email", "Employee code", "Designation", "Department", "Roles", "Status", "Phone", "Joined"],
      rows.map((f) => [
        f.full_name,
        f.email,
        f.employee_code,
        f.designation,
        f.department?.name,
        f.user_roles.map((r) => ROLE_LABEL[r.role]).join("; "),
        FACULTY_STATUS_LABEL[f.status],
        f.phone,
        f.joining_date,
      ]),
    );

  return (
    <div>
      <PageHeader
        title="Faculty"
        description={`${faculty.length} people across ${departments.length} departments`}
        actions={
          <>
            <Button variant="outline" onClick={exportCsv}>
              <Download /> Export CSV
            </Button>
            {isAdmin ? (
              <Button onClick={() => setOpen(true)}>
                <Plus /> Add faculty
              </Button>
            ) : null}
          </>
        }
      />

      {isAdmin && pendingCount > 0 && status !== "pending" ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-warning/40 bg-warning-soft px-4 py-3 text-sm">
          <span>{pendingCount} new registration{pendingCount === 1 ? "" : "s"} awaiting your approval.</span>
          <Button size="sm" variant="outline" onClick={() => setStatus("pending")}>Review</Button>
        </div>
      ) : null}

      <div className="surface-card">
        <div className="flex flex-col gap-3 border-b p-4 lg:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email, code or specialisation" className="pl-9" />
          </div>
          <div className="grid grid-cols-3 gap-2 lg:flex">
            <Select value={dept} onValueChange={setDept}>
              <SelectTrigger className="lg:w-44"><SelectValue placeholder="Department" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All departments</SelectItem>
                {departments.map((d) => <SelectItem key={d.id} value={d.id}>{d.code}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={role} onValueChange={setRole}>
              <SelectTrigger className="lg:w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All roles</SelectItem>
                {ROLES.map((r) => <SelectItem key={r} value={r}>{ROLE_LABEL[r]}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="lg:w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Any status</SelectItem>
                <SelectItem value="pending">Pending approval</SelectItem>
                {Object.entries(FACULTY_STATUS_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>

        {isLoading ? (
          <div className="p-4"><LoadingRows /></div>
        ) : rows.length === 0 ? (
          <EmptyState icon={Users} title="No faculty found" text="Try a different search or filter." />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead className="hidden md:table-cell">Department</TableHead>
                <TableHead className="hidden lg:table-cell">Designation</TableHead>
                <TableHead>Roles</TableHead>
                <TableHead className="hidden sm:table-cell">Status</TableHead>
                {isAdmin ? <TableHead className="w-12"><span className="sr-only">Actions</span></TableHead> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((f) => (
                <TableRow key={f.id}>
                  <TableCell>
                    <Link to="/faculty/$id" params={{ id: f.id }} className="flex items-center gap-3">
                      <UserAvatar name={f.full_name} path={f.avatar_url} />
                      <div className="min-w-0">
                        <p className="truncate font-semibold hover:text-primary">{f.full_name || "Unnamed"}</p>
                        <p className="truncate text-xs text-muted-foreground">{f.email}</p>
                      </div>
                    </Link>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">{f.department?.code ?? <span className="text-muted-foreground">—</span>}</TableCell>
                  <TableCell className="hidden lg:table-cell text-muted-foreground">{f.designation ?? "—"}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {f.user_roles.map((r) => (
                        <Badge key={r.role} variant={r.role === "faculty" ? "muted" : "soft"}>{ROLE_LABEL[r.role]}</Badge>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    {f.approved ? (
                      <Badge variant={STATUS_VARIANT[f.status]}>{FACULTY_STATUS_LABEL[f.status]}</Badge>
                    ) : (
                      <Badge variant="warning">Pending approval</Badge>
                    )}
                  </TableCell>
                  {isAdmin ? (
                    <TableCell className="whitespace-nowrap text-right">
                      {!f.approved ? (
                        <Button size="sm" variant="outline" disabled={approve.isPending} onClick={() => approve.mutate(f.id)}>
                          <Check /> Approve
                        </Button>
                      ) : null}
                      {f.id !== me?.id ? (
                        <Button variant="ghost" size="icon" aria-label="Delete" onClick={() => setToDelete({ id: f.id, name: f.full_name })}>
                          <Trash2 className="text-destructive" />
                        </Button>
                      ) : null}
                    </TableCell>
                  ) : null}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {isAdmin ? <AddFacultyDialog open={open} onOpenChange={setOpen} departments={departments} /> : null}

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {toDelete?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes their account, leave history, allocations and appraisals. This cannot be undone.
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

function AddFacultyDialog({
  open,
  onOpenChange,
  departments,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  departments: { id: string; name: string; code: string }[];
}) {
  const qc = useQueryClient();
  const createFn = useServerFn(createFacultyAccount);
  const [role, setRole] = useState<AppRole>("faculty");
  const [dept, setDept] = useState<string>("none");
  const [designation, setDesignation] = useState("Assistant Professor");

  const create = useMutation({
    mutationFn: (f: FormData) =>
      createFn({
        data: {
          full_name: String(f.get("full_name") ?? ""),
          email: String(f.get("email") ?? ""),
          password: String(f.get("password") ?? ""),
          role,
          department_id: dept === "none" ? null : dept,
          designation,
          employee_code: String(f.get("employee_code") ?? "") || null,
          phone: String(f.get("phone") ?? "") || null,
          joining_date: String(f.get("joining_date") ?? "") || null,
        },
      }),
    onSuccess: () => {
      toast.success("Faculty account created");
      qc.invalidateQueries({ queryKey: ["faculty"] });
      onOpenChange(false);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Add faculty member</DialogTitle>
          <DialogDescription>Creates a sign-in account. Share the temporary password securely; they can change it in Settings.</DialogDescription>
        </DialogHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            create.mutate(new FormData(e.currentTarget));
          }}
          className="grid gap-4 sm:grid-cols-2"
        >
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="full_name">Full name</Label>
            <Input id="full_name" name="full_name" required minLength={2} maxLength={120} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" required maxLength={255} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Temporary password</Label>
            <Input id="password" name="password" type="password" required minLength={8} maxLength={72} autoComplete="new-password" />
          </div>
          <div className="space-y-2">
            <Label>Role</Label>
            <Select value={role} onValueChange={(v) => setRole(v as AppRole)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{ROLES.map((r) => <SelectItem key={r} value={r}>{ROLE_LABEL[r]}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Department</Label>
            <Select value={dept} onValueChange={setDept}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No department</SelectItem>
                {departments.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Designation</Label>
            <Select value={designation} onValueChange={setDesignation}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{DESIGNATIONS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="employee_code">Employee code</Label>
            <Input id="employee_code" name="employee_code" maxLength={40} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="phone">Phone</Label>
            <Input id="phone" name="phone" maxLength={30} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="joining_date">Joining date</Label>
            <Input id="joining_date" name="joining_date" type="date" />
          </div>
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={create.isPending}>
              {create.isPending ? <Loader2 className="animate-spin" /> : null} Create account
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
