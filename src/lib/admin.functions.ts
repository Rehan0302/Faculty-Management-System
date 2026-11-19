import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const roleEnum = z.enum(["admin", "hod", "faculty", "principal"]);

const createSchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(8).max(72),
  full_name: z.string().trim().min(2).max(120),
  role: roleEnum,
  department_id: z.string().uuid().nullable(),
  designation: z.string().trim().max(80).nullable(),
  employee_code: z.string().trim().max(40).nullable(),
  phone: z.string().trim().max(30).nullable(),
  joining_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
});

/** Admin-only: create a sign-in account for a new faculty member. Passwords are hashed by the auth service. */
export const createFacultyAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: z.input<typeof createSchema>) => createSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: isAdmin, error: roleErr } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleErr || !isAdmin) throw new Error("Only administrators can manage accounts");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: data.full_name },
    });
    if (error || !created.user) throw new Error(error?.message ?? "Could not create account");
    const id = created.user.id;

    // Run follow-up writes as the admin (RLS + audit log record who did it).
    const { error: pErr } = await context.supabase
      .from("profiles")
      .update({
        full_name: data.full_name,
        department_id: data.department_id,
        designation: data.designation,
        employee_code: data.employee_code || null,
        phone: data.phone,
        joining_date: data.joining_date,
        approved: true,
      })
      .eq("id", id);
    if (pErr) throw new Error(pErr.message);

    if (data.role !== "faculty") {
      const { error: rErr } = await context.supabase.from("user_roles").insert({ user_id: id, role: data.role });
      if (rErr) throw new Error(rErr.message);
    }
    return { id };
  });

/** Admin-only: permanently remove a faculty account and its records. */
export const deleteFacultyAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: isAdmin, error: roleErr } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleErr || !isAdmin) throw new Error("Only administrators can manage accounts");
    if (data.id === context.userId) throw new Error("You cannot delete your own account");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
