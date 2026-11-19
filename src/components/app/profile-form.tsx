import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/auth";
import { departmentsQuery } from "@/lib/queries";
import { DESIGNATIONS, FACULTY_STATUS_LABEL, ROLE_LABEL, ROLES, errorMessage, type AppRole, type FacultyStatus } from "@/lib/constants";
import type { Profile } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const str = (f: FormData, k: string) => {
  const v = String(f.get(k) ?? "").trim();
  return v.length ? v : null;
};

/** Personal fields are editable by the person; employment fields and role only by administrators (also enforced in the database). */
export function ProfileForm({ profile, roles }: { profile: Profile; roles: AppRole[] }) {
  const { isAdmin, me } = useMe();
  const qc = useQueryClient();
  const { data: departments = [] } = useQuery({ ...departmentsQuery, enabled: isAdmin });
  const [dept, setDept] = useState(profile.department_id ?? "none");
  const [designation, setDesignation] = useState(profile.designation ?? "Assistant Professor");
  const [status, setStatus] = useState<FacultyStatus>(profile.status);
  const primary: AppRole = (["admin", "principal", "hod", "faculty"] as AppRole[]).find((r) => roles.includes(r)) ?? "faculty";
  const [role, setRole] = useState<AppRole>(primary);
  const isSelf = me?.id === profile.id;

  const save = useMutation({
    mutationFn: async (f: FormData) => {
      const name = str(f, "full_name");
      if (!name || name.length < 2) throw new Error("Full name must be at least 2 characters");
      const phone = str(f, "phone");
      if (phone && !/^[+\d][\d\s-]{5,29}$/.test(phone)) throw new Error("Enter a valid phone number");
      const profileUpdate: Record<string, unknown> = { full_name: name, phone };
      if (isAdmin) Object.assign(profileUpdate, {
        department_id: dept === "none" ? null : dept,
        role,
        is_active: status === "active",
      });
      const { error } = await (supabase as any).from("profiles").update(profileUpdate).eq("id", profile.id);
      if (error) throw error;
      if (isAdmin) {
        const employment = {
          employee_code: str(f, "employee_code"),
          designation,
          specialization: str(f, "specialization"),
          qualification: str(f, "qualification"),
          date_of_joining: str(f, "joining_date"),
        };
        const { data: existing, error: readError } = await (supabase as any).from("faculty").select("id").eq("profile_id", profile.id).maybeSingle();
        if (readError) throw readError;
        const result = existing
          ? await (supabase as any).from("faculty").update(employment).eq("profile_id", profile.id)
          : await (supabase as any).from("faculty").insert({ ...employment, profile_id: profile.id });
        if (result.error) throw result.error;
      }
    },
    onSuccess: () => {
      toast.success("Profile saved");
      qc.invalidateQueries({ queryKey: ["faculty"] });
      qc.invalidateQueries({ queryKey: ["profile", profile.id] });
      if (isSelf) qc.invalidateQueries({ queryKey: ["me"] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate(new FormData(e.currentTarget));
      }}
      className="grid gap-4 sm:grid-cols-2"
    >
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor="full_name">Full name</Label>
        <Input id="full_name" name="full_name" defaultValue={profile.full_name} required minLength={2} maxLength={120} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="phone">Phone</Label>
        <Input id="phone" name="phone" defaultValue={profile.phone ?? ""} maxLength={30} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="qualification">Qualification</Label>
        <Input id="qualification" name="qualification" defaultValue={profile.qualification ?? ""} maxLength={120} placeholder="e.g. Ph.D. Computer Science" />
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor="specialization">Specialisation</Label>
        <Input id="specialization" name="specialization" defaultValue={profile.specialization ?? ""} maxLength={160} />
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor="bio">About</Label>
        <Textarea id="bio" name="bio" defaultValue={profile.bio ?? ""} maxLength={1000} rows={3} />
      </div>

      {isAdmin ? (
        <>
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
            <Label>Role</Label>
            <Select value={role} onValueChange={(v) => setRole(v as AppRole)} disabled={isSelf}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{ROLES.map((r) => <SelectItem key={r} value={r}>{ROLE_LABEL[r]}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Status</Label>
            <Select value={status} onValueChange={(v) => setStatus(v as FacultyStatus)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(FACULTY_STATUS_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="employee_code">Employee code</Label>
            <Input id="employee_code" name="employee_code" defaultValue={profile.employee_code ?? ""} maxLength={40} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="joining_date">Joining date</Label>
            <Input id="joining_date" name="joining_date" type="date" defaultValue={profile.joining_date ?? ""} />
          </div>
        </>
      ) : null}

      <div className="flex justify-end sm:col-span-2">
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? <Loader2 className="animate-spin" /> : null} Save changes
        </Button>
      </div>
    </form>
  );
}
