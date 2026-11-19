import { useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import { Bell, CheckCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMe } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export function useNotifications(limit = 50) {
  const { me } = useMe();
  return useQuery({
    queryKey: ["notifications", me?.id, limit],
    enabled: !!me,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) throw error;
      return (data ?? []).map((n: any) => ({ ...n, body: n.message, read: !!n.read_at }));
    },
  });
}

export function useNotificationsRealtime() {
  const { me } = useMe();
  const qc = useQueryClient();
  useEffect(() => {
    if (!me?.id) return;
    const channel = supabase
      .channel(`notifications-${me.id}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "notifications", filter: `recipient_profile_id=eq.${me.id}` },
        () => qc.invalidateQueries({ queryKey: ["notifications"] }),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [me?.id, qc]);
}

export async function markAllRead(userId: string) {
  await (supabase as any).from("notifications").update({ read_at: new Date().toISOString() }).eq("recipient_profile_id", userId).is("read_at", null);
}

export function NotificationBell() {
  const { me } = useMe();
  const qc = useQueryClient();
  useNotificationsRealtime();
  const { data = [] } = useNotifications(8);
  const { data: unread = 0 } = useQuery({
    queryKey: ["notifications", "unread", me?.id],
    enabled: !!me,
    queryFn: async () => {
      const { count } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .is("read_at", null);
      return count ?? 0;
    },
  });

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label="Notifications">
          <Bell className="h-5 w-5" />
          {unread > 0 ? (
            <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
              {unread > 9 ? "9+" : unread}
            </span>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <p className="text-sm font-semibold">Notifications</p>
          {unread > 0 && me ? (
            <button
              className="flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              onClick={async () => {
                await markAllRead(me.id);
                qc.invalidateQueries({ queryKey: ["notifications"] });
              }}
            >
              <CheckCheck className="h-3.5 w-3.5" /> Mark all read
            </button>
          ) : null}
        </div>
        <div className="max-h-80 overflow-y-auto">
          {data.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">You're all caught up.</p>
          ) : (
            data.map((n) => (
              <div key={n.id} className={cn("border-b px-4 py-3 last:border-0", !n.read && "bg-primary-soft/60")}>
                <p className="text-sm font-medium">{n.title}</p>
                {n.body ? <p className="mt-0.5 text-xs text-muted-foreground">{n.body}</p> : null}
                <p className="mt-1 text-[11px] text-muted-foreground">
                  {formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}
                </p>
              </div>
            ))
          )}
        </div>
        <div className="border-t p-2">
          <Button asChild variant="ghost" size="sm" className="w-full">
            <Link to="/notifications">View all</Link>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
