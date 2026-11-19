import type { ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Clock, Loader2, LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/auth";
import { Button } from "@/components/ui/button";

/** Shows a waiting screen to accounts an administrator has not approved yet. The database blocks their data access regardless. */
export function ApprovalGate({ children }: { children: ReactNode }) {
  const { access, isLoading, me, refetch } = useMe();
  const qc = useQueryClient();
  const navigate = useNavigate();

  if (isLoading) {
    return (
      <div className="grid min-h-screen place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (access !== "pending") return <>{children}</>;

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="grid min-h-screen place-items-center bg-background px-4">
      <div className="surface-card w-full max-w-md p-8 text-center">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-warning-soft text-warning-foreground">
          <Clock className="h-6 w-6" />
        </span>
        <h1 className="mt-4 text-xl font-semibold">Awaiting approval</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Your account ({me?.email}) has been created. An administrator needs to approve it before you can use FacultyHub.
        </p>
        <div className="mt-6 flex justify-center gap-2">
          <Button variant="outline" onClick={() => refetch()}>Check again</Button>
          <Button variant="ghost" onClick={signOut}><LogOut /> Sign out</Button>
        </div>
      </div>
    </div>
  );
}
