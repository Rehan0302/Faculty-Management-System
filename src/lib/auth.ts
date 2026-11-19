import { queryOptions, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import type { AppRole } from "./constants";

export type Profile = Database["public"]["Tables"]["profiles"]["Row"] & {
  /** UI compatibility fields populated from the related faculty employment record. */
  approved?: boolean;
  status?: "active" | "inactive" | "pending";
  designation?: string | null;
  specialization?: string | null;
  qualification?: string | null;
  joining_date?: string | null;
  date_of_joining?: string | null;
  bio?: string | null;
  avatar_url?: string | null;
};

export type Me = {
  id: string;
  email: string;
  profile: Profile | null;
  roles: AppRole[];
};

/**
 * The connected Supabase schema stores a single role and account activation
 * flag directly on profiles (role, is_active), rather than using user_roles
 * and approved columns. Normalize these fields for the existing UI.
 */
export const meQuery = queryOptions({
  queryKey: ["me"],
  queryFn: async (): Promise<Me | null> => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return null;

    const uid = data.user.id;
    const { data: profileData, error: profileError } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", uid)
      .maybeSingle();

    if (profileError) throw profileError;
    if (!profileData) {
      return { id: uid, email: data.user.email ?? "", profile: null, roles: [] };
    }

    // Actual external schema: profiles.role and profiles.is_active.
    const actual = profileData as unknown as { role?: string; is_active?: boolean };
    const role = actual.role;
    const roles: AppRole[] =
      role && ["admin", "principal", "hod", "faculty"].includes(role)
        ? [role as AppRole]
        : [];

    // Keep the existing component contract while mapping is_active to approved.
    const profile = {
      ...profileData,
      approved: actual.is_active === true,
    } as Profile;

    return {
      id: uid,
      email: data.user.email ?? profileData.email ?? "",
      profile,
      roles,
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

/** Signed in but inactive accounts are pending; activation is enforced by the database. */
export function accessState(me: Pick<Me, "profile"> | null): "signed_out" | "pending" | "active" {
  if (!me) return "signed_out";
  return me.profile?.approved ? "active" : "pending";
}

export function primaryRole(roles: AppRole[]): AppRole {
  for (const r of ["admin", "principal", "hod", "faculty"] as AppRole[]) if (roles.includes(r)) return r;
  return "faculty";
}
