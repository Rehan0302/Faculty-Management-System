import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/auth";
import { EmptyState, LoadingRows, PageHeader } from "@/components/app/page";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const Route = createFileRoute("/_authenticated/audit")({
  head: () => ({ meta: [{ title: "Audit log — FacultyHub" }, { name: "description", content: "Recent system activity." }] }),
  component: AuditPage,
});

function AuditPage() {
  const { isAdmin, isPrincipal } = useMe();
  const query = useQuery({
    queryKey: ["audit-log"],
    enabled: isAdmin || isPrincipal,
    queryFn: async () => {
      const { data, error } = await (supabase as any).from("audit_logs")
        .select("id,actor_profile_id,action,table_name,record_id,details,created_at")
        .order("created_at", { ascending: false }).limit(500);
      if (error) throw error;
      return data ?? [];
    },
  });
  return (
    <div className="space-y-4">
      <PageHeader title="Audit log" description="Recent system activity and recorded changes." />
      {!isAdmin && !isPrincipal ? <div className="surface-card p-4 text-sm text-muted-foreground">You do not have permission to view the audit log.</div> : null}
      {query.isLoading ? <LoadingRows /> : query.error ? <p className="rounded-lg border border-destructive/40 p-3 text-sm text-destructive">{query.error.message}</p> : (query.data ?? []).length === 0 ? <div className="surface-card"><EmptyState title="No activity recorded" text="Recorded actions will appear here." /></div> : (
        <div className="surface-card overflow-x-auto">
          <Table><TableHeader><TableRow><TableHead>Time</TableHead><TableHead>Actor</TableHead><TableHead>Action</TableHead><TableHead>Table</TableHead><TableHead>Record</TableHead><TableHead>Details</TableHead></TableRow></TableHeader>
          <TableBody>{query.data.map((row: any) => <TableRow key={row.id}>
            <TableCell className="whitespace-nowrap text-xs">{row.created_at ? new Date(row.created_at).toLocaleString() : "—"}</TableCell>
            <TableCell className="font-mono text-xs">{row.actor_profile_id ?? "System"}</TableCell>
            <TableCell><Badge variant="muted">{row.action}</Badge></TableCell><TableCell>{row.table_name}</TableCell><TableCell className="max-w-32 truncate font-mono text-xs">{row.record_id ?? "—"}</TableCell><TableCell className="max-w-72"><pre className="whitespace-pre-wrap break-words text-xs">{row.details ? JSON.stringify(row.details, null, 2) : "—"}</pre></TableCell>
          </TableRow>)}</TableBody></Table>
        </div>
      )}
    </div>
  );
}
