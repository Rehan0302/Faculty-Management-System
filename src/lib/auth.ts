import { queryOptions, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import type { AppRole } from "./constants";

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];

export type Me = {
  id: string;
  email: string;
  profile: Profile | null;
  roles: AppRole[];
};

/** Roles always come from the database (user_roles), never from client metadata. */
export const meQuery = queryOptions({
  queryKey: ["me"],
  queryFn: async (): Promise<Me | null> => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return null;
    const uid = data.user.id;
    const [profileRes, rolesRes] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", uid).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", uid),
    ]);
    return {
      id: uid,
      email: data.user.email ?? "",
      profile: profileRes.data ?? null,
      roles: (rolesRes.data ?? []).map((r) => r.role),
    };
  },
  staleTime: 60_000,
});

export function useMe() {
  const q = useQuery(meQuery);
  const me = q.data ?? null;
  const roles = me?.roles ?? [];
  const has = (r: AppRole) => roles.includes(r);
  return {
    ...q,
    me,
    roles,
    has,
    hasAny: (rs: AppRole[]) => rs.some(has),
    isAdmin: has("admin"),
    isPrincipal: has("principal"),
    isHod: has("hod"),
    canViewAll: has("admin") || has("principal"),
    departmentId: me?.profile?.department_id ?? null,
    access: accessState(me),
  };
}

/** "pending" = signed in but not yet approved by an administrator; the database enforces the same rule. */
export function accessState(me: Pick<Me, "profile"> | null): "signed_out" | "pending" | "active" {
  if (!me) return "signed_out";
  return me.profile?.approved ? "active" : "pending";
}

export function primaryRole(roles: AppRole[]): AppRole {
  for (const r of ["admin", "principal", "hod", "faculty"] as AppRole[]) if (roles.includes(r)) return r;
  return "faculty";
}
